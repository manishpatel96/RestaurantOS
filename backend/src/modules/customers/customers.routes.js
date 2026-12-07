import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';

const router = express.Router();
router.use(authenticate, requireTenant);

// GET /api/customers
router.get(
  '/',
  requirePermission('customer.view'),
  asyncHandler(async (req, res) => {
    const customers = await prisma.customer.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { updatedAt: 'desc' },
      include: {
        orders: {
          take: 5,
          orderBy: { createdAt: 'desc' },
          select: { id: true, orderNumber: true, subtotal: true, status: true, createdAt: true },
        },
      },
    });
    res.json({ success: true, data: customers });
  })
);

// POST /api/customers
router.post(
  '/',
  requirePermission('customer.manage'),
  validateBody(
    z.object({
      name: z.string().min(2),
      phone: z.string().min(6),
      email: z.string().email().optional().or(z.literal('')),
      notes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const customer = await prisma.customer.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        name: req.body.name,
        phone: req.body.phone,
        email: req.body.email || null,
        notes: req.body.notes || null,
      },
    });
    res.status(201).json({ success: true, data: customer });
  })
);

// Reservations (Branch-scoped)
router.get(
  '/reservations',
  requireBranch,
  requirePermission('customer.view'),
  asyncHandler(async (req, res) => {
    const reservations = await prisma.reservation.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      orderBy: { reservedFor: 'asc' },
      include: {
        table: { select: { id: true, tableNumber: true, capacity: true } },
        customer: { select: { id: true, name: true, phone: true } },
      },
    });
    res.json({ success: true, data: reservations });
  })
);

router.post(
  '/reservations',
  requireBranch,
  requirePermission('customer.manage'),
  validateBody(
    z.object({
      guestName: z.string().min(2),
      guestPhone: z.string().min(6),
      partySize: z.number().int().positive().default(2),
      reservedFor: z.string(),
      tableId: z.number().int().positive().optional().nullable(),
      notes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { guestName, guestPhone, partySize, reservedFor, tableId, notes } = req.body;

    const reservation = await prisma.$transaction(async (tx) => {
      const cust = await tx.customer.upsert({
        where: { restaurantId_phone: { restaurantId: req.tenant.restaurantId, phone: guestPhone } },
        update: { name: guestName },
        create: { restaurantId: req.tenant.restaurantId, name: guestName, phone: guestPhone },
      });

      if (tableId) {
        const tbl = await tx.diningTable.findFirst({
          where: { id: tableId, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
        });
        if (!tbl) throw new AppError('Table not found in branch', 404, 'NOT_FOUND');
      }

      return tx.reservation.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          customerId: cust.id,
          tableId: tableId || null,
          guestName,
          guestPhone,
          partySize,
          reservedFor: new Date(reservedFor),
          notes,
        },
        include: { table: true },
      });
    });

    res.status(201).json({ success: true, data: reservation });
  })
);

router.patch(
  '/reservations/:id/status',
  requireBranch,
  requirePermission('customer.manage'),
  validateBody(
    z.object({
      status: z.enum(['PENDING', 'CONFIRMED', 'SEATED', 'COMPLETED', 'CANCELLED', 'NO_SHOW']),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.reservation.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
    });
    if (!existing) throw new AppError('Reservation not found', 404, 'NOT_FOUND');

    const updated = await prisma.$transaction(async (tx) => {
      const resv = await tx.reservation.update({
        where: { id },
        data: { status: req.body.status },
      });
      if (existing.tableId) {
        if (req.body.status === 'SEATED') {
          await tx.diningTable.update({ where: { id: existing.tableId }, data: { status: 'OCCUPIED' } });
        } else if (req.body.status === 'CONFIRMED') {
          await tx.diningTable.update({ where: { id: existing.tableId }, data: { status: 'RESERVED' } });
        } else if (
          req.body.status === 'COMPLETED' ||
          req.body.status === 'CANCELLED' ||
          req.body.status === 'NO_SHOW'
        ) {
          await tx.diningTable.update({ where: { id: existing.tableId }, data: { status: 'AVAILABLE' } });
        }
      }
      return resv;
    });

    res.json({ success: true, data: updated });
  })
);

// GET /api/customers/:id/orders -> Full order history for customer
router.get(
  '/:id/orders',
  requirePermission('customer.view'),
  asyncHandler(async (req, res) => {
    const customerId = Number(req.params.id);
    const orders = await prisma.order.findMany({
      where: { restaurantId: req.tenant.restaurantId, customerId },
      orderBy: { createdAt: 'desc' },
      include: {
        items: true,
        table: { select: { tableNumber: true } },
        branch: { select: { name: true } },
      },
    });
    res.json({ success: true, data: orders });
  })
);

// Customer Feedback
router.get(
  '/feedback',
  requirePermission('customer.view'),
  asyncHandler(async (req, res) => {
    const feedbacks = await prisma.customerFeedback.findMany({
      where: {
        restaurantId: req.tenant.restaurantId,
        ...(req.tenant.branchId ? { branchId: req.tenant.branchId } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        customer: { select: { id: true, name: true, phone: true } },
        order: { select: { id: true, orderNumber: true } },
      },
    });
    res.json({ success: true, data: feedbacks });
  })
);

router.post(
  '/feedback',
  requireBranch,
  requirePermission('customer.manage'),
  validateBody(
    z.object({
      guestName: z.string().min(1).default('Guest'),
      rating: z.number().int().min(1).max(5),
      comment: z.string().optional(),
      customerId: z.number().int().positive().optional().nullable(),
      orderId: z.number().int().positive().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const fb = await prisma.customerFeedback.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        guestName: req.body.guestName,
        rating: req.body.rating,
        comment: req.body.comment || null,
        customerId: req.body.customerId || null,
        orderId: req.body.orderId || null,
        source: 'POS',
      },
    });
    res.status(201).json({ success: true, data: fb });
  })
);

export default router;
