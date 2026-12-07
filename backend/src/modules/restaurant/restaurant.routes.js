import express from 'express';
import bcrypt from 'bcryptjs';
import QRCode from 'qrcode';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { recordAudit } from '../../utils/audit.js';
import {
  getBrandingEntitlements,
  getCachedRestaurantBranding,
  HEX_COLOR_REGEX,
  invalidateBrandingCache,
} from '../../config/branding.js';
import { saveBrandingAssetFromDataUrl } from '../../utils/fileStorage.js';

const router = express.Router();
router.use(authenticate, requireTenant);

// GET /api/restaurant/profile
router.get(
  '/profile',
  requirePermission('restaurant.view', 'branch.view'),
  asyncHandler(async (req, res) => {
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: req.tenant.restaurantId },
      include: {
        branding: true,
        domains: { orderBy: [{ isPrimary: 'desc' }, { id: 'asc' }] },
        branches: { orderBy: [{ isMain: 'desc' }, { id: 'asc' }] },
        subscriptions: { take: 1, orderBy: { createdAt: 'desc' }, include: { plan: true } },
        settings: true,
      },
    });
    const cached = await getCachedRestaurantBranding(req.tenant.restaurantId);
    res.json({
      success: true,
      data: {
        ...restaurant,
        brandingProfile: cached?.branding || null,
        entitlements: cached?.branding?.entitlements || getBrandingEntitlements('STARTER'),
      },
    });
  })
);

// PATCH /api/restaurant/profile
router.patch(
  '/profile',
  requirePermission('restaurant.manage'),
  validateBody(
    z.object({
      name: z.string().min(2).optional(),
      legalBusinessName: z.string().optional().nullable(),
      businessType: z.string().optional().nullable(),
      email: z.string().email().optional().nullable(),
      phone: z.string().optional().nullable(),
      websiteUrl: z.string().optional().nullable(),
      country: z.string().optional().nullable(),
      state: z.string().optional().nullable(),
      city: z.string().optional().nullable(),
      postalCode: z.string().optional().nullable(),
      address: z.string().optional().nullable(),
      gstNumber: z.string().optional().nullable(),
      panNumber: z.string().optional().nullable(),
      logoUrl: z.string().optional().nullable(),
      currency: z.string().optional(),
      currencySymbol: z.string().optional(),
      defaultLocale: z.enum(['en', 'hi']).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const updated = await prisma.restaurant.update({
      where: { id: req.tenant.restaurantId },
      data: req.body,
    });
    if (req.body.logoUrl !== undefined) {
      await prisma.restaurantBranding.upsert({
        where: { restaurantId: req.tenant.restaurantId },
        update: { logoUrl: req.body.logoUrl },
        create: { restaurantId: req.tenant.restaurantId, logoUrl: req.body.logoUrl },
      });
    }
    invalidateBrandingCache(req.tenant.restaurantId);
    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'RESTAURANT_UPDATED',
      entityType: 'Restaurant',
      entityId: updated.id,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

// =========================================================
// WHITE-LABEL BRANDING & DOMAINS (Strictly verified req.tenant)
// =========================================================
router.get(
  '/branding',
  requirePermission('restaurant.view', 'branch.view'),
  asyncHandler(async (req, res) => {
    const cached = await getCachedRestaurantBranding(req.tenant.restaurantId);
    res.json({ success: true, data: cached });
  })
);

router.post(
  '/branding/upload',
  requirePermission('restaurant.manage'),
  validateBody(
    z.object({
      kind: z.enum(['logo', 'favicon', 'cover']),
      dataUrl: z.string().min(20),
    })
  ),
  asyncHandler(async (req, res) => {
    const uploaded = await saveBrandingAssetFromDataUrl({
      scopeId: req.tenant.restaurantId,
      kind: req.body.kind,
      dataUrl: req.body.dataUrl,
    });
    res.status(201).json({ success: true, data: uploaded });
  })
);

router.patch(
  '/branding',
  requirePermission('restaurant.manage'),
  validateBody(
    z.object({
      logoUrl: z.string().optional().nullable(),
      faviconUrl: z.string().optional().nullable(),
      coverImageUrl: z.string().optional().nullable(),
      primaryColor: z.string().regex(HEX_COLOR_REGEX, 'Primary color must be a valid 6-digit hex').optional(),
      secondaryColor: z.string().regex(HEX_COLOR_REGEX, 'Secondary color must be a valid 6-digit hex').optional(),
      accentColor: z.string().regex(HEX_COLOR_REGEX, 'Accent color must be a valid 6-digit hex').optional(),
      fontFamily: z.string().min(2).max(80).optional(),
      description: z.string().max(2000).optional().nullable(),
      socialLinks: z.record(z.string().optional().nullable()).optional(),
      customDomain: z.string().max(160).optional().nullable(),
      hidePlatformBranding: z.boolean().optional(),
      customInvoiceBranding: z.boolean().optional(),
      qrShowCover: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const sub = await prisma.restaurantSubscription.findFirst({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    const entitlements = getBrandingEntitlements(sub?.plan?.code || 'STARTER');

    if (req.body.coverImageUrl && !entitlements.coverImage) {
      throw new AppError(
        `Custom cover banner requires Professional (Growth) or Enterprise plan (current: ${entitlements.tierLabel})`,
        403,
        'PLAN_UPGRADE_REQUIRED'
      );
    }
    if (req.body.customInvoiceBranding && !entitlements.customInvoiceBranding) {
      throw new AppError(
        `Custom invoice branding requires Professional (Growth) or Enterprise plan (current: ${entitlements.tierLabel})`,
        403,
        'PLAN_UPGRADE_REQUIRED'
      );
    }
    if (req.body.hidePlatformBranding && !entitlements.removePlatformBranding) {
      throw new AppError(
        `Removing RestaurantOS branding requires Professional (Growth) or Enterprise plan (current: ${entitlements.tierLabel})`,
        403,
        'PLAN_UPGRADE_REQUIRED'
      );
    }
    if (req.body.customDomain && !entitlements.customDomain) {
      throw new AppError(
        `Custom domain mapping requires Enterprise plan (current: ${entitlements.tierLabel})`,
        403,
        'PLAN_UPGRADE_REQUIRED'
      );
    }

    const branding = await prisma.restaurantBranding.upsert({
      where: { restaurantId: req.tenant.restaurantId },
      update: req.body,
      create: {
        restaurantId: req.tenant.restaurantId,
        ...req.body,
      },
    });

    if (req.body.logoUrl !== undefined) {
      await prisma.restaurant.update({
        where: { id: req.tenant.restaurantId },
        data: { logoUrl: req.body.logoUrl },
      });
    }

    invalidateBrandingCache(req.tenant.restaurantId);

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'RESTAURANT_BRANDING_UPDATED',
      entityType: 'RestaurantBranding',
      entityId: branding.id,
      ipAddress: req.ip,
    });

    const refreshed = await getCachedRestaurantBranding(req.tenant.restaurantId);
    res.json({ success: true, data: refreshed });
  })
);

router.post(
  '/domains',
  requirePermission('restaurant.manage'),
  validateBody(
    z.object({
      domain: z.string().min(4).max(160),
      isPrimary: z.boolean().default(false),
    })
  ),
  asyncHandler(async (req, res) => {
    const sub = await prisma.restaurantSubscription.findFirst({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { createdAt: 'desc' },
      include: { plan: true },
    });
    const entitlements = getBrandingEntitlements(sub?.plan?.code || 'STARTER');
    if (!entitlements.customDomain) {
      throw new AppError('Custom domains require an Enterprise subscription plan', 403, 'PLAN_UPGRADE_REQUIRED');
    }

    const cleanDomain = req.body.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const created = await prisma.restaurantDomain.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        domain: cleanDomain,
        isPrimary: Boolean(req.body.isPrimary),
        isVerified: false,
        verificationToken: `ros-verify-${Math.random().toString(36).slice(2, 10)}`,
      },
    });
    if (req.body.isPrimary) {
      await prisma.restaurantBranding.upsert({
        where: { restaurantId: req.tenant.restaurantId },
        update: { customDomain: cleanDomain },
        create: { restaurantId: req.tenant.restaurantId, customDomain: cleanDomain },
      });
    }
    invalidateBrandingCache(req.tenant.restaurantId);
    res.status(201).json({ success: true, data: created });
  })
);

router.delete(
  '/domains/:id',
  requirePermission('restaurant.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.restaurantDomain.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Domain not found', 404, 'NOT_FOUND');
    await prisma.restaurantDomain.delete({ where: { id } });
    invalidateBrandingCache(req.tenant.restaurantId);
    res.json({ success: true, message: 'Domain removed' });
  })
);

// GET /api/restaurant/branches
router.get(
  '/branches',
  requirePermission('branch.view', 'restaurant.view'),
  asyncHandler(async (req, res) => {
    const where = { restaurantId: req.tenant.restaurantId };
    if (req.tenant.assignedBranchIds) {
      where.id = { in: req.tenant.assignedBranchIds };
    }
    const branches = await prisma.branch.findMany({
      where,
      orderBy: [{ isMain: 'desc' }, { id: 'asc' }],
    });
    res.json({ success: true, data: branches });
  })
);

// POST /api/restaurant/branches
router.post(
  '/branches',
  requirePermission('branch.manage'),
  validateBody(
    z.object({
      code: z.string().min(2).max(20),
      name: z.string().min(2).max(120),
      address: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().email().optional(),
      openTime: z.string().default('09:00'),
      closeTime: z.string().default('23:00'),
    })
  ),
  asyncHandler(async (req, res) => {
    const branch = await prisma.$transaction(async (tx) => {
      const created = await tx.branch.create({
        data: {
          ...req.body,
          code: req.body.code.toUpperCase(),
          restaurantId: req.tenant.restaurantId,
        },
      });
      await tx.kitchenStation.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: created.id,
          code: 'MAIN',
          name: 'Main Kitchen',
          color: '#f97316',
        },
      });
      await tx.floor.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: created.id,
          name: 'Main Hall',
          sortOrder: 1,
        },
      });
      return created;
    });

    res.status(201).json({ success: true, data: branch });
  })
);

// PATCH /api/restaurant/branches/:id
router.patch(
  '/branches/:id',
  requirePermission('branch.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.branch.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Branch not found', 404, 'NOT_FOUND');

    const updated = await prisma.branch.update({
      where: { id },
      data: {
        name: req.body.name ?? existing.name,
        address: req.body.address ?? existing.address,
        phone: req.body.phone ?? existing.phone,
        email: req.body.email ?? existing.email,
        logoUrl: req.body.logoUrl !== undefined ? req.body.logoUrl : existing.logoUrl,
        gstNumber: req.body.gstNumber !== undefined ? req.body.gstNumber : existing.gstNumber,
        openTime: req.body.openTime ?? existing.openTime,
        closeTime: req.body.closeTime ?? existing.closeTime,
        isActive: req.body.isActive ?? existing.isActive,
      },
    });
    invalidateBrandingCache(req.tenant.restaurantId);
    res.json({ success: true, data: updated });
  })
);

// GET /api/restaurant/roles
router.get(
  '/roles',
  requirePermission('staff.view'),
  asyncHandler(async (req, res) => {
    const [roles, allPermissions] = await Promise.all([
      prisma.role.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { memberships: true } },
        },
      }),
      prisma.permission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
    ]);
    res.json({ success: true, data: { roles, allPermissions } });
  })
);

// GET /api/restaurant/staff
router.get(
  '/staff',
  requirePermission('staff.view'),
  asyncHandler(async (req, res) => {
    const memberships = await prisma.restaurantMembership.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      include: {
        user: {
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            isActive: true,
            branchAssigns: {
              where: { restaurantId: req.tenant.restaurantId },
              include: { branch: { select: { id: true, name: true, code: true } } },
            },
          },
        },
        role: true,
      },
      orderBy: { joinedAt: 'asc' },
    });
    res.json({ success: true, data: memberships });
  })
);

// POST /api/restaurant/staff
router.post(
  '/staff',
  requirePermission('staff.manage'),
  validateBody(
    z.object({
      fullName: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      password: z.string().min(6),
      roleId: z.number().int().positive(),
      branchIds: z.array(z.number().int().positive()).min(1),
    })
  ),
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, roleId, branchIds } = req.body;

    const role = await prisma.role.findFirst({
      where: { id: roleId, restaurantId: req.tenant.restaurantId },
    });
    if (!role) throw new AppError('Invalid role for this restaurant', 400, 'INVALID_ROLE');

    const validBranches = await prisma.branch.findMany({
      where: { id: { in: branchIds }, restaurantId: req.tenant.restaurantId },
    });
    if (validBranches.length !== branchIds.length) {
      throw new AppError('One or more branches do not belong to this restaurant', 400, 'INVALID_BRANCH');
    }

    const passwordHash = await bcrypt.hash(password, 10);

    const created = await prisma.$transaction(async (tx) => {
      let user = await tx.user.findUnique({ where: { email: email.toLowerCase() } });
      if (!user) {
        user = await tx.user.create({
          data: { fullName, email: email.toLowerCase(), phone, passwordHash },
        });
      }

      const existingMembership = await tx.restaurantMembership.findUnique({
        where: {
          restaurantId_userId: { restaurantId: req.tenant.restaurantId, userId: user.id },
        },
      });
      if (existingMembership) {
        throw new AppError('User is already staff in this restaurant', 409, 'ALREADY_MEMBER');
      }

      const membership = await tx.restaurantMembership.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          userId: user.id,
          roleId: role.id,
        },
        include: {
          user: { select: { id: true, fullName: true, email: true, phone: true } },
          role: true,
        },
      });

      await tx.branchUserAssignment.createMany({
        data: branchIds.map((bId, idx) => ({
          restaurantId: req.tenant.restaurantId,
          branchId: bId,
          userId: user.id,
          isDefault: idx === 0,
        })),
      });

      return membership;
    });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'STAFF_ADDED',
      entityType: 'RestaurantMembership',
      entityId: created.id,
      details: { email, role: role.code },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  })
);

// GET /api/restaurant/audit-logs
router.get(
  '/audit-logs',
  requirePermission('restaurant.view', 'reports.view'),
  asyncHandler(async (req, res) => {
    const logs = await prisma.auditLog.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      take: 100,
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, fullName: true, email: true } } },
    });
    res.json({ success: true, data: logs });
  })
);

// Support Tickets for Tenant
router.get(
  '/tickets',
  asyncHandler(async (req, res) => {
    const tickets = await prisma.supportTicket.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: tickets });
  })
);

router.post(
  '/tickets',
  validateBody(
    z.object({
      subject: z.string().min(3),
      description: z.string().min(5),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).default('MEDIUM'),
    })
  ),
  asyncHandler(async (req, res) => {
    const ticket = await prisma.supportTicket.create({
      data: {
        ...req.body,
        restaurantId: req.tenant.restaurantId,
        userId: req.user.id,
      },
    });
    res.status(201).json({ success: true, data: ticket });
  })
);

// PUT /api/restaurant/roles/:id/permissions -> Update role permissions dynamically
router.put(
  '/roles/:id/permissions',
  requirePermission('staff.manage'),
  validateBody(z.object({ permissionIds: z.array(z.number().int().positive()) })),
  asyncHandler(async (req, res) => {
    const roleId = Number(req.params.id);
    const role = await prisma.role.findFirst({
      where: { id: roleId, restaurantId: req.tenant.restaurantId },
    });
    if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      await tx.rolePermission.deleteMany({ where: { roleId } });
      if (req.body.permissionIds.length) {
        await tx.rolePermission.createMany({
          data: req.body.permissionIds.map((permissionId) => ({ roleId, permissionId })),
        });
      }
    });

    const updated = await prisma.role.findUnique({
      where: { id: roleId },
      include: { rolePermissions: { include: { permission: true } } },
    });
    res.json({ success: true, data: updated });
  })
);

// Staff Shifts
router.get(
  '/shifts',
  requireBranch,
  asyncHandler(async (req, res) => {
    const shifts = await prisma.staffShift.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      take: 30,
      orderBy: { startedAt: 'desc' },
      include: { user: { select: { id: true, fullName: true, email: true } } },
    });
    res.json({ success: true, data: shifts });
  })
);

router.post(
  '/shifts/clock-in',
  requireBranch,
  asyncHandler(async (req, res) => {
    const open = await prisma.staffShift.findFirst({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId, userId: req.user.id, endedAt: null },
    });
    if (open) throw new AppError('You already have an active shift', 400, 'SHIFT_ACTIVE');

    const shift = await prisma.staffShift.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        userId: req.user.id,
        notes: req.body.notes || null,
      },
      include: { user: { select: { id: true, fullName: true } } },
    });
    res.status(201).json({ success: true, data: shift });
  })
);

router.post(
  '/shifts/clock-out',
  requireBranch,
  asyncHandler(async (req, res) => {
    const open = await prisma.staffShift.findFirst({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId, userId: req.user.id, endedAt: null },
    });
    if (!open) throw new AppError('No active shift to clock out from', 404, 'NO_ACTIVE_SHIFT');

    const updated = await prisma.staffShift.update({
      where: { id: open.id },
      data: { endedAt: new Date(), notes: req.body.notes ?? open.notes },
    });
    res.json({ success: true, data: updated });
  })
);

// Cash Drawer Sessions
router.get(
  '/cash-sessions',
  requireBranch,
  asyncHandler(async (req, res) => {
    const sessions = await prisma.cashSession.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      take: 25,
      orderBy: { openedAt: 'desc' },
      include: { user: { select: { id: true, fullName: true } } },
    });
    res.json({ success: true, data: sessions });
  })
);

router.post(
  '/cash-sessions/open',
  requireBranch,
  requirePermission('payment.collect', 'branch.manage'),
  validateBody(z.object({ openingCash: z.number().nonnegative() })),
  asyncHandler(async (req, res) => {
    const existingOpen = await prisma.cashSession.findFirst({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId, status: 'OPEN' },
    });
    if (existingOpen) throw new AppError('A cash session is already open for this branch', 400, 'SESSION_OPEN');

    const session = await prisma.cashSession.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        userId: req.user.id,
        openingCash: req.body.openingCash,
        status: 'OPEN',
      },
      include: { user: { select: { id: true, fullName: true } } },
    });
    res.status(201).json({ success: true, data: session });
  })
);

router.post(
  '/cash-sessions/:id/close',
  requireBranch,
  requirePermission('payment.collect', 'branch.manage'),
  validateBody(z.object({ closingCash: z.number().nonnegative() })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.cashSession.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId, status: 'OPEN' },
    });
    if (!existing) throw new AppError('Open cash session not found', 404, 'NOT_FOUND');

    const closed = await prisma.cashSession.update({
      where: { id },
      data: { closingCash: req.body.closingCash, closedAt: new Date(), status: 'CLOSED' },
    });
    res.json({ success: true, data: closed });
  })
);

// =========================================================
// GUEST WI-FI MANAGEMENT
// =========================================================
function buildWifiPayloadString({ ssid, password = '', encryption = 'WPA', isHidden = false }) {
  const esc = (s) => String(s || '').replace(/([\\;,:"])/g, '\\$1');
  const enc = encryption === 'nopass' ? 'nopass' : encryption === 'WEP' ? 'WEP' : 'WPA';
  return `WIFI:T:${enc};S:${esc(ssid)};P:${enc === 'nopass' ? '' : esc(password)};H:${isHidden ? 'true' : 'false'};;`;
}

router.get(
  '/wifi',
  requirePermission('restaurant.view', 'table.view', 'branch.view'),
  asyncHandler(async (req, res) => {
    const configs = await prisma.guestWifiConfig.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      include: { branch: { select: { id: true, name: true, code: true } } },
      orderBy: { branchId: 'asc' },
    });

    const enriched = await Promise.all(
      configs.map(async (c) => {
        const wifiString = buildWifiQrDataUrlSafe(c);
        const qrDataUrl = c.ssid ? await QRCode.toDataURL(wifiString, { width: 260, margin: 2 }) : null;
        return { ...c, wifiString, qrDataUrl };
      })
    );

    const activeConfig =
      enriched.find((c) => Number(c.branchId) === Number(req.tenant.branchId) && c.isActive) ||
      enriched.find((c) => c.branchId === null && c.isActive) ||
      enriched[0] ||
      null;

    res.json({ success: true, data: { configs: enriched, activeConfig } });
  })
);

function buildWifiQrDataUrlSafe(c) {
  return buildWifiPayloadString({
    ssid: c.ssid,
    password: c.password || '',
    encryption: c.encryption || 'WPA',
    isHidden: Boolean(c.isHidden),
  });
}

router.put(
  '/wifi',
  requirePermission('restaurant.manage', 'table.manage', 'branch.manage'),
  validateBody(
    z.object({
      branchId: z.number().int().positive().nullable().optional(),
      ssid: z.string().min(1).max(64),
      password: z.string().max(64).optional().nullable(),
      encryption: z.enum(['WPA', 'WEP', 'nopass']).default('WPA'),
      isHidden: z.boolean().default(false),
      isActive: z.boolean().default(true),
      note: z.string().max(240).optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const targetBranchId = req.body.branchId || null;
    if (targetBranchId) {
      const branch = await prisma.branch.findFirst({
        where: { id: targetBranchId, restaurantId: req.tenant.restaurantId },
      });
      if (!branch) throw new AppError('Branch not found', 404, 'NOT_FOUND');
    }

    const existing = await prisma.guestWifiConfig.findFirst({
      where: { restaurantId: req.tenant.restaurantId, branchId: targetBranchId },
    });

    const saved = existing
      ? await prisma.guestWifiConfig.update({
          where: { id: existing.id },
          data: {
            ssid: req.body.ssid,
            password: req.body.password || null,
            encryption: req.body.encryption,
            isHidden: req.body.isHidden,
            isActive: req.body.isActive,
            note: req.body.note || null,
          },
        })
      : await prisma.guestWifiConfig.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            branchId: targetBranchId,
            ssid: req.body.ssid,
            password: req.body.password || null,
            encryption: req.body.encryption,
            isHidden: req.body.isHidden,
            isActive: req.body.isActive,
            note: req.body.note || null,
          },
        });

    const wifiString = buildWifiQrDataUrlSafe(saved);
    const qrDataUrl = await QRCode.toDataURL(wifiString, { width: 260, margin: 2 });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'GUEST_WIFI_UPDATED',
      entityType: 'GuestWifiConfig',
      entityId: saved.id,
      details: { ssid: saved.ssid, branchId: targetBranchId },
      ipAddress: req.ip,
    });

    res.json({ success: true, data: { ...saved, wifiString, qrDataUrl } });
  })
);

// =========================================================
// TABLE GAMES & GAMIFICATION SETTINGS
// =========================================================
router.get(
  '/games',
  requirePermission('restaurant.view', 'customer.view', 'table.view'),
  asyncHandler(async (req, res) => {
    const [setting, recentScores] = await Promise.all([
      prisma.tableGameSetting.findUnique({
        where: { restaurantId: req.tenant.restaurantId },
      }),
      prisma.tableGameScore.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        take: 25,
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.json({
      success: true,
      data: {
        setting: setting || {
          isEnabled: true,
          enabledGames: ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'],
          pointsPerWin: 25,
          maxPointsPerSession: 100,
          rewardCouponCode: '',
          welcomeMessage: 'Play while your meal is freshly prepared & earn loyalty points!',
        },
        recentScores,
      },
    });
  })
);

router.put(
  '/games',
  requirePermission('restaurant.manage', 'customer.manage'),
  validateBody(
    z.object({
      isEnabled: z.boolean().default(true),
      enabledGames: z.array(z.enum(['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'])).default(['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH']),
      pointsPerWin: z.number().int().min(1).max(500).default(25),
      maxPointsPerSession: z.number().int().min(10).max(2000).default(100),
      rewardCouponCode: z.string().max(40).optional().nullable(),
      welcomeMessage: z.string().max(240).optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const saved = await prisma.tableGameSetting.upsert({
      where: { restaurantId: req.tenant.restaurantId },
      update: req.body,
      create: { restaurantId: req.tenant.restaurantId, ...req.body },
    });
    res.json({ success: true, data: saved });
  })
);

export default router;
