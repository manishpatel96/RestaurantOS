import express from 'express';
import QRCode from 'qrcode';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { generateSecureQrToken } from '../../utils/tokens.js';
import { validateBody } from '../../utils/validate.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';

const router = express.Router();
router.use(authenticate, requireTenant, requireBranch);

// GET /api/tables/floors
router.get(
  '/floors',
  requirePermission('table.view'),
  asyncHandler(async (req, res) => {
    const floors = await prisma.floor.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      orderBy: { sortOrder: 'asc' },
      include: {
        tables: {
          orderBy: { tableNumber: 'asc' },
          include: {
            qrCodes: { where: { isActive: true }, take: 1 },
            sessions: {
              where: { status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
              take: 1,
              include: {
                orders: {
                  where: { status: { not: 'CANCELLED' } },
                  select: { id: true, orderNumber: true, status: true, subtotal: true },
                },
              },
            },
          },
        },
      },
    });
    res.json({ success: true, data: floors });
  })
);

// POST /api/tables/floors
router.post(
  '/floors',
  requirePermission('table.manage'),
  validateBody(z.object({ name: z.string().min(1), sortOrder: z.number().int().default(0) })),
  asyncHandler(async (req, res) => {
    const floor = await prisma.floor.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        name: req.body.name,
        sortOrder: req.body.sortOrder,
      },
    });
    res.status(201).json({ success: true, data: floor });
  })
);

// POST /api/tables
router.post(
  '/',
  requirePermission('table.manage'),
  validateBody(
    z.object({
      floorId: z.number().int().positive(),
      tableNumber: z.string().min(1),
      capacity: z.number().int().positive().default(4),
    })
  ),
  asyncHandler(async (req, res) => {
    const floor = await prisma.floor.findFirst({
      where: {
        id: req.body.floorId,
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
    });
    if (!floor) throw new AppError('Floor not found in this branch', 404, 'NOT_FOUND');

    const created = await prisma.$transaction(async (tx) => {
      const table = await tx.diningTable.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          floorId: floor.id,
          tableNumber: req.body.tableNumber,
          capacity: req.body.capacity,
        },
      });
      const qr = await tx.tableQrCode.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          tableId: table.id,
          token: generateSecureQrToken(),
        },
      });
      return { ...table, qrCodes: [qr] };
    });

    res.status(201).json({ success: true, data: created });
  })
);

// PATCH /api/tables/:id/status
router.patch(
  '/:id/status',
  requirePermission('table.manage', 'order.create'),
  validateBody(z.object({ status: z.enum(['AVAILABLE', 'OCCUPIED', 'RESERVED', 'MERGED']) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const table = await prisma.diningTable.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
    });
    if (!table) throw new AppError('Table not found', 404, 'NOT_FOUND');

    const updated = await prisma.diningTable.update({
      where: { id },
      data: { status: req.body.status, mergedIntoId: req.body.status === 'AVAILABLE' ? null : table.mergedIntoId },
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'table:updated', updated);
    res.json({ success: true, data: updated });
  })
);

// GET /api/tables/:id/qr
router.get(
  '/:id/qr',
  requirePermission('table.view'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const table = await prisma.diningTable.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { qrCodes: { where: { isActive: true }, take: 1 } },
    });
    if (!table) throw new AppError('Table not found', 404, 'NOT_FOUND');

    let qr = table.qrCodes[0];
    if (!qr) {
      qr = await prisma.tableQrCode.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          tableId: table.id,
          token: generateSecureQrToken(),
        },
      });
    }

    const qrUrl = `${env.frontendUrl}/qr/${qr.token}`;
    const dataUrl = await QRCode.toDataURL(qrUrl, { width: 320, margin: 2 });
    res.json({ success: true, data: { token: qr.token, qrUrl, dataUrl, scanCount: qr.scanCount } });
  })
);

// GET /api/tables/:id/wifi-qr -> Table-specific Guest Wi-Fi QR code (WIFI:T:WPA;S:...;P:...;;)
router.get(
  '/:id/wifi-qr',
  requirePermission('table.view'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const table = await prisma.diningTable.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { branch: { select: { id: true, name: true, code: true } }, floor: { select: { name: true } } },
    });
    if (!table) throw new AppError('Table not found', 404, 'NOT_FOUND');

    const configs = await prisma.guestWifiConfig.findMany({
      where: { restaurantId: req.tenant.restaurantId, isActive: true },
    });
    const wifi =
      configs.find((c) => Number(c.branchId) === Number(table.branchId)) ||
      configs.find((c) => c.branchId === null) ||
      null;

    if (!wifi || !wifi.ssid) {
      return res.json({ success: true, data: { table, configured: false, wifi: null } });
    }

    const esc = (s) => String(s || '').replace(/([\\;,:"])/g, '\\$1');
    const enc = wifi.encryption === 'nopass' ? 'nopass' : wifi.encryption === 'WEP' ? 'WEP' : 'WPA';
    const wifiString = `WIFI:T:${enc};S:${esc(wifi.ssid)};P:${enc === 'nopass' ? '' : esc(wifi.password)};H:${wifi.isHidden ? 'true' : 'false'};;`;
    const qrDataUrl = await QRCode.toDataURL(wifiString, { width: 300, margin: 2 });

    res.json({
      success: true,
      data: {
        table,
        configured: true,
        wifi: { ...wifi, wifiString, qrDataUrl },
      },
    });
  })
);

// POST /api/tables/:id/qr/rotate
router.post(
  '/:id/qr/rotate',
  requirePermission('table.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const table = await prisma.diningTable.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
    });
    if (!table) throw new AppError('Table not found', 404, 'NOT_FOUND');

    const qr = await prisma.$transaction(async (tx) => {
      await tx.tableQrCode.updateMany({
        where: { tableId: id, isActive: true },
        data: { isActive: false },
      });
      return tx.tableQrCode.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          tableId: id,
          token: generateSecureQrToken(),
        },
      });
    });

    const qrUrl = `${env.frontendUrl}/qr/${qr.token}`;
    const dataUrl = await QRCode.toDataURL(qrUrl, { width: 320, margin: 2 });
    res.json({ success: true, data: { token: qr.token, qrUrl, dataUrl } });
  })
);

// POST /api/tables/merge -> Merge secondaryTableId into primaryTableId
router.post(
  '/merge',
  requirePermission('table.manage'),
  validateBody(
    z.object({
      primaryTableId: z.number().int().positive(),
      secondaryTableId: z.number().int().positive(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { primaryTableId, secondaryTableId } = req.body;
    if (primaryTableId === secondaryTableId) {
      throw new AppError('Cannot merge a table with itself', 400, 'INVALID_MERGE');
    }

    const tables = await prisma.diningTable.findMany({
      where: {
        id: { in: [primaryTableId, secondaryTableId] },
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
    });
    if (tables.length !== 2) throw new AppError('Tables not found in branch', 404, 'NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      await tx.diningTable.update({
        where: { id: secondaryTableId },
        data: { status: 'MERGED', mergedIntoId: primaryTableId },
      });
      // Transfer any active orders from secondary to primary
      const primarySession = await tx.tableSession.findFirst({
        where: { tableId: primaryTableId, status: 'ACTIVE' },
      });
      await tx.order.updateMany({
        where: {
          tableId: secondaryTableId,
          status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] },
        },
        data: {
          tableId: primaryTableId,
          ...(primarySession ? { tableSessionId: primarySession.id } : {}),
        },
      });
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'table:updated', { primaryTableId, secondaryTableId });
    res.json({ success: true, message: 'Tables merged successfully' });
  })
);

// POST /api/tables/transfer -> Transfer orders from sourceTableId to targetTableId
router.post(
  '/transfer',
  requirePermission('table.manage'),
  validateBody(
    z.object({
      sourceTableId: z.number().int().positive(),
      targetTableId: z.number().int().positive(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { sourceTableId, targetTableId } = req.body;
    const tables = await prisma.diningTable.findMany({
      where: {
        id: { in: [sourceTableId, targetTableId] },
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
    });
    if (tables.length !== 2) throw new AppError('Tables not found in branch', 404, 'NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      let targetSession = await tx.tableSession.findFirst({
        where: { tableId: targetTableId, status: 'ACTIVE' },
      });
      if (!targetSession) {
        targetSession = await tx.tableSession.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            branchId: req.tenant.branchId,
            tableId: targetTableId,
            sessionToken: crypto.randomBytes(16).toString('hex'),
          },
        });
      }

      await tx.order.updateMany({
        where: {
          tableId: sourceTableId,
          status: { in: ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'] },
        },
        data: { tableId: targetTableId, tableSessionId: targetSession.id },
      });

      await tx.tableSession.updateMany({
        where: { tableId: sourceTableId, status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
        data: { status: 'CLOSED', closedAt: new Date() },
      });

      await tx.diningTable.update({ where: { id: sourceTableId }, data: { status: 'AVAILABLE' } });
      await tx.diningTable.update({ where: { id: targetTableId }, data: { status: 'OCCUPIED' } });
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'table:updated', { sourceTableId, targetTableId });
    res.json({ success: true, message: 'Table orders transferred' });
  })
);

// GET /api/tables/service-requests
router.get(
  '/service-requests',
  requirePermission('table.view'),
  asyncHandler(async (req, res) => {
    const requests = await prisma.tableServiceRequest.findMany({
      where: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        status: { in: ['PENDING', 'ACKNOWLEDGED'] },
      },
      include: { table: { select: { id: true, tableNumber: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: requests });
  })
);

// PATCH /api/tables/service-requests/:id
router.patch(
  '/service-requests/:id',
  requirePermission('table.manage', 'order.create'),
  validateBody(z.object({ status: z.enum(['ACKNOWLEDGED', 'RESOLVED']) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.tableServiceRequest.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
    });
    if (!existing) throw new AppError('Service request not found', 404, 'NOT_FOUND');

    const updated = await prisma.tableServiceRequest.update({
      where: { id },
      data: {
        status: req.body.status,
        resolvedAt: req.body.status === 'RESOLVED' ? new Date() : null,
      },
      include: { tableSession: { select: { sessionToken: true } } },
    });
    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'service:updated', updated);
    emitQrSessionEvent(updated.tableSession?.sessionToken, 'qr:service_updated', updated);
    res.json({ success: true, data: updated });
  })
);

export default router;
