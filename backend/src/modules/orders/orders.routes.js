import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';
import { addItemsToOrderTransactional, placeOrderTransactional } from './order.service.js';

const router = express.Router();
router.use(authenticate, requireTenant, requireBranch);

const createOrderSchema = z.object({
  orderType: z.enum(['DINE_IN', 'TAKEAWAY', 'DELIVERY', 'QR_ORDER']).default('DINE_IN'),
  tableId: z.number().int().positive().optional().nullable(),
  customerId: z.number().int().positive().optional().nullable(),
  customerInfo: z
    .object({
      name: z.string().optional(),
      phone: z.string().min(6),
      email: z.string().optional(),
    })
    .optional(),
  notes: z.string().optional().nullable(),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        variantId: z.number().int().positive().optional().nullable(),
        quantity: z.number().int().positive().default(1),
        spicePreference: z.string().max(40).optional().nullable(),
        notes: z.string().optional().nullable(),
        addonOptionIds: z.array(z.number().int().positive()).optional(),
      })
    )
    .min(1),
});

// GET /api/orders
router.get(
  '/',
  requirePermission('order.view'),
  asyncHandler(async (req, res) => {
    const { status, orderType, limit = 50 } = req.query;
    const where = {
      restaurantId: req.tenant.restaurantId,
      branchId: req.tenant.branchId,
      ...(status ? { status: String(status) } : {}),
      ...(orderType ? { orderType: String(orderType) } : {}),
    };

    const orders = await prisma.order.findMany({
      where,
      take: Number(limit),
      orderBy: { createdAt: 'desc' },
      include: {
        table: { select: { id: true, tableNumber: true } },
        customer: { select: { id: true, name: true, phone: true } },
        waiter: { select: { id: true, fullName: true } },
        items: { include: { addons: true } },
        bills: { select: { id: true, billNumber: true, status: true, grandTotal: true, paidAmount: true } },
      },
    });
    res.json({ success: true, data: orders });
  })
);

// GET /api/orders/:id
router.get(
  '/:id',
  requirePermission('order.view'),
  asyncHandler(async (req, res) => {
    const order = await prisma.order.findFirst({
      where: {
        id: Number(req.params.id),
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
      include: {
        table: true,
        customer: true,
        waiter: { select: { id: true, fullName: true } },
        items: { include: { addons: true } },
        kitchenTickets: { include: { station: true } },
        bills: { include: { items: true, taxLines: true, discounts: true, payments: true, splits: true } },
      },
    });
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');
    res.json({ success: true, data: order });
  })
);

// POST /api/orders
router.post(
  '/',
  requirePermission('order.create'),
  validateBody(createOrderSchema),
  asyncHandler(async (req, res) => {
    const order = await placeOrderTransactional({
      restaurantId: req.tenant.restaurantId,
      branchId: req.tenant.branchId,
      orderType: req.body.orderType,
      tableId: req.body.tableId || null,
      customerId: req.body.customerId || null,
      customerInfo: req.body.customerInfo || null,
      waiterId: req.tenant.role === 'WAITER' ? req.user.id : null,
      createdById: req.user.id,
      notes: req.body.notes || null,
      items: req.body.items,
    });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'ORDER_CREATED',
      entityType: 'Order',
      entityId: order.id,
      details: { orderNumber: order.orderNumber, orderType: order.orderType },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: order });
  })
);

// POST /api/orders/:id/items -> Append additional items to an existing active order
router.post(
  '/:id/items',
  requirePermission('order.create'),
  validateBody(
    z.object({
      items: z
        .array(
          z.object({
            menuItemId: z.number().int().positive(),
            variantId: z.number().int().positive().optional().nullable(),
            quantity: z.number().int().positive().default(1),
            spicePreference: z.string().max(40).optional().nullable(),
            notes: z.string().optional().nullable(),
            addonOptionIds: z.array(z.number().int().positive()).optional(),
          })
        )
        .min(1),
    })
  ),
  asyncHandler(async (req, res) => {
    const updated = await addItemsToOrderTransactional({
      restaurantId: req.tenant.restaurantId,
      branchId: req.tenant.branchId,
      orderId: Number(req.params.id),
      items: req.body.items,
    });
    res.status(201).json({ success: true, data: updated });
  })
);

// PATCH /api/orders/:id/status
router.patch(
  '/:id/status',
  requirePermission('order.create', 'kitchen.update'),
  validateBody(
    z.object({
      status: z.enum(['CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'COMPLETED']),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.order.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { tableSession: true },
    });
    if (!existing) throw new AppError('Order not found', 404, 'NOT_FOUND');

    const nextStatus = req.body.status;
    const now = new Date();
    const updated = await prisma.order.update({
      where: { id },
      data: {
        status: nextStatus,
        ...(nextStatus === 'CONFIRMED' && !existing.confirmedAt ? { confirmedAt: now } : {}),
        ...(nextStatus === 'PREPARING' && !existing.preparingAt ? { preparingAt: now } : {}),
        ...(nextStatus === 'READY' && !existing.readyAt ? { readyAt: now } : {}),
        ...(nextStatus === 'SERVED' ? { servedAt: now } : {}),
      },
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'order:updated', updated);
    if (existing.tableSession?.sessionToken) {
      emitQrSessionEvent(existing.tableSession.sessionToken, 'qr:order_updated', updated);
    }

    res.json({ success: true, data: updated });
  })
);

// POST /api/orders/:id/cancel
router.post(
  '/:id/cancel',
  requirePermission('order.cancel'),
  validateBody(z.object({ reason: z.string().min(3) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.order.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
    });
    if (!existing) throw new AppError('Order not found', 404, 'NOT_FOUND');
    if (existing.status === 'COMPLETED' || existing.status === 'CANCELLED') {
      throw new AppError(`Cannot cancel an order that is already ${existing.status}`, 400, 'INVALID_STATE');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const ord = await tx.order.update({
        where: { id },
        data: {
          status: 'CANCELLED',
          cancellationReason: req.body.reason,
          cancelledAt: new Date(),
        },
      });
      await tx.orderItem.updateMany({ where: { orderId: id }, data: { status: 'CANCELLED' } });
      await tx.kitchenTicket.updateMany({ where: { orderId: id }, data: { status: 'CANCELLED' } });
      await tx.kitchenTicketItem.updateMany({
        where: { ticket: { orderId: id } },
        data: { status: 'CANCELLED' },
      });
      return ord;
    });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'ORDER_CANCELLED',
      entityType: 'Order',
      entityId: id,
      details: { reason: req.body.reason },
      ipAddress: req.ip,
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'order:updated', updated);
    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'kds:updated', { orderId: id });
    res.json({ success: true, data: updated });
  })
);

export default router;
