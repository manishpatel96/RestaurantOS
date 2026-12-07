import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';

const router = express.Router();
router.use(authenticate, requireTenant, requireBranch);

// GET /api/kitchen/stations
router.get(
  '/stations',
  requirePermission('kitchen.view'),
  asyncHandler(async (req, res) => {
    const stations = await prisma.kitchenStation.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      orderBy: { id: 'asc' },
    });
    res.json({ success: true, data: stations });
  })
);

// POST /api/kitchen/stations
router.post(
  '/stations',
  requirePermission('kitchen.config'),
  validateBody(z.object({ code: z.string().min(2), name: z.string().min(2), color: z.string().default('#f97316') })),
  asyncHandler(async (req, res) => {
    const station = await prisma.kitchenStation.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        code: req.body.code.toUpperCase(),
        name: req.body.name,
        color: req.body.color,
      },
    });
    res.status(201).json({ success: true, data: station });
  })
);

// GET /api/kitchen/tickets
router.get(
  '/tickets',
  requirePermission('kitchen.view'),
  asyncHandler(async (req, res) => {
    const { stationId, includeServed } = req.query;
    const statuses = includeServed === 'true' ? ['NEW', 'PREPARING', 'READY', 'SERVED'] : ['NEW', 'PREPARING', 'READY'];

    const tickets = await prisma.kitchenTicket.findMany({
      where: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        status: { in: statuses },
        ...(stationId ? { stationId: Number(stationId) } : {}),
      },
      orderBy: { createdAt: 'asc' },
      include: {
        station: true,
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderType: true,
            status: true,
            notes: true,
            createdAt: true,
            table: { select: { id: true, tableNumber: true } },
          },
        },
        items: {
          include: {
            orderItem: {
              include: { addons: true },
            },
          },
        },
      },
    });
    res.json({ success: true, data: tickets });
  })
);

// PATCH /api/kitchen/ticket-items/:id/status
router.patch(
  '/ticket-items/:id/status',
  requirePermission('kitchen.update'),
  validateBody(z.object({ status: z.enum(['NEW', 'PREPARING', 'READY', 'SERVED']) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const ticketItem = await prisma.kitchenTicketItem.findUnique({
      where: { id },
      include: {
        ticket: {
          include: {
            order: { include: { tableSession: true } },
          },
        },
      },
    });

    if (
      !ticketItem ||
      ticketItem.ticket.restaurantId !== req.tenant.restaurantId ||
      ticketItem.ticket.branchId !== req.tenant.branchId
    ) {
      throw new AppError('Kitchen ticket item not found', 404, 'NOT_FOUND');
    }

    const nextStatus = req.body.status;

    const result = await prisma.$transaction(async (tx) => {
      await tx.kitchenTicketItem.update({
        where: { id },
        data: { status: nextStatus },
      });

      await tx.orderItem.update({
        where: { id: ticketItem.orderItemId },
        data: { status: nextStatus },
      });

      // Recompute KitchenTicket status
      const siblingTicketItems = await tx.kitchenTicketItem.findMany({
        where: { kitchenTicketId: ticketItem.kitchenTicketId },
      });
      const allServed = siblingTicketItems.every((i) => i.status === 'SERVED');
      const allReadyOrServed = siblingTicketItems.every((i) => i.status === 'READY' || i.status === 'SERVED');
      const anyPreparing = siblingTicketItems.some((i) => i.status === 'PREPARING' || i.status === 'READY' || i.status === 'SERVED');

      const ticketStatus = allServed
        ? 'SERVED'
        : allReadyOrServed
        ? 'READY'
        : anyPreparing
        ? 'PREPARING'
        : 'NEW';

      const updatedTicket = await tx.kitchenTicket.update({
        where: { id: ticketItem.kitchenTicketId },
        data: {
          status: ticketStatus,
          startedAt: ticketStatus === 'PREPARING' && !ticketItem.ticket.startedAt ? new Date() : ticketItem.ticket.startedAt,
          readyAt: ticketStatus === 'READY' ? new Date() : ticketItem.ticket.readyAt,
        },
      });

      // Recompute whole Order status across ALL stations!
      const allOrderItems = await tx.orderItem.findMany({
        where: { orderId: ticketItem.ticket.orderId, status: { not: 'CANCELLED' } },
      });
      const orderAllServed = allOrderItems.every((i) => i.status === 'SERVED');
      const orderAllReady = allOrderItems.every((i) => i.status === 'READY' || i.status === 'SERVED');
      const orderAnyPreparing = allOrderItems.some(
        (i) => i.status === 'PREPARING' || i.status === 'READY' || i.status === 'SERVED'
      );

      const orderStatus = orderAllServed
        ? 'SERVED'
        : orderAllReady
        ? 'READY'
        : orderAnyPreparing
        ? 'PREPARING'
        : 'CONFIRMED';

      const now = new Date();
      const existingOrd = ticketItem.ticket.order;
      const updatedOrder = await tx.order.update({
        where: { id: ticketItem.ticket.orderId },
        data: {
          status: orderStatus,
          ...(orderStatus === 'PREPARING' && !existingOrd.preparingAt ? { preparingAt: now } : {}),
          ...(orderStatus === 'READY' && !existingOrd.readyAt ? { readyAt: now } : {}),
          ...(orderStatus === 'SERVED' ? { servedAt: now } : {}),
        },
      });

      return { updatedTicket, updatedOrder };
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'kds:updated', result);
    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'order:updated', result.updatedOrder);
    if (ticketItem.ticket.order.tableSession?.sessionToken) {
      emitQrSessionEvent(
        ticketItem.ticket.order.tableSession.sessionToken,
        'qr:order_updated',
        result.updatedOrder
      );
    }

    res.json({ success: true, data: result });
  })
);

export default router;
