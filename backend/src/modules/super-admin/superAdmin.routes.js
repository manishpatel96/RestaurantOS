import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { ALL_PERMISSIONS, ROLE_TEMPLATES } from '../../config/permissions.js';
import { authenticate, requirePlatformPermission, requireSuperAdmin } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { HEX_COLOR_REGEX, invalidateBrandingCache } from '../../config/branding.js';
import { saveBrandingAssetFromDataUrl } from '../../utils/fileStorage.js';

const router = express.Router();
router.use(authenticate, requireSuperAdmin);

// =========================================================
// 1. OVERVIEW & ANALYTICS
// =========================================================
router.get(
  '/overview',
  requirePlatformPermission('dashboard.view', 'analytics.view'),
  asyncHandler(async (_req, res) => {
    const [
      totalRestaurants,
      activeRestaurants,
      pendingRestaurants,
      suspendedRestaurants,
      expiredRestaurants,
      totalBranches,
      totalUsers,
      totalOrders,
      subscriptions,
      recentRestaurants,
      openTicketsCount,
      invoices,
      plans,
      failedLogins24h,
    ] = await Promise.all([
      prisma.restaurant.count(),
      prisma.restaurant.count({ where: { status: 'ACTIVE' } }),
      prisma.restaurant.count({ where: { status: 'PENDING' } }),
      prisma.restaurant.count({ where: { status: 'SUSPENDED' } }),
      prisma.restaurant.count({ where: { status: 'EXPIRED' } }),
      prisma.branch.count(),
      prisma.user.count(),
      prisma.order.count(),
      prisma.restaurantSubscription.findMany({
        include: { plan: true, restaurant: { select: { id: true, name: true, status: true } } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.restaurant.findMany({
        take: 10,
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { branches: true, memberships: true, orders: true } },
          subscriptions: {
            take: 1,
            orderBy: { createdAt: 'desc' },
            include: { plan: true },
          },
        },
      }),
      prisma.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
      prisma.platformInvoice.findMany({ orderBy: { createdAt: 'desc' }, take: 50 }),
      prisma.subscriptionPlan.findMany({
        include: { _count: { select: { subscriptions: true } } },
        orderBy: { price: 'asc' },
      }),
      prisma.auditLog.count({
        where: {
          action: 'LOGIN_FAILED',
          createdAt: { gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        },
      }),
    ]);

    const platformRevenue = subscriptions.reduce((sum, s) => sum + Number(s.amountPaid || 0), 0);
    const activeMrr = subscriptions
      .filter((s) => s.status === 'ACTIVE')
      .reduce((sum, s) => sum + Number(s.plan?.price || 0), 0);
    const trialCount = subscriptions.filter((s) => s.status === 'TRIAL').length;
    const paidInvoices = invoices.filter((i) => i.status === 'PAID').length;
    const refundedInvoices = invoices.filter((i) => i.status === 'REFUNDED').length;

    const upcomingRenewals = subscriptions
      .filter((s) => ['ACTIVE', 'TRIAL'].includes(s.status) && s.endsAt)
      .slice(0, 6);

    const planDistribution = plans.map((p) => ({
      name: p.name,
      code: p.code,
      subscribers: p._count?.subscriptions || 0,
      price: Number(p.price || 0),
    }));

    res.json({
      success: true,
      data: {
        stats: {
          totalRestaurants,
          activeRestaurants,
          pendingRestaurants,
          suspendedRestaurants,
          expiredRestaurants,
          totalBranches,
          totalUsers,
          totalOrders,
          platformRevenue,
          activeMrr,
          arr: Number((activeMrr * 12).toFixed(2)),
          trialCount,
          openTicketsCount,
          paidInvoices,
          refundedInvoices,
          failedLogins24h,
        },
        recentRestaurants,
        upcomingRenewals,
        planDistribution,
      },
    });
  })
);

// =========================================================
// 2. BUSINESS / TENANT MANAGEMENT & SUPPORT IMPERSONATION
// =========================================================
router.get(
  '/restaurants',
  requirePlatformPermission('tenants.view'),
  asyncHandler(async (req, res) => {
    const { status, search } = req.query;
    const where = {
      ...(status && status !== 'ALL' ? { status: String(status) } : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: String(search) } },
              { email: { contains: String(search) } },
              { slug: { contains: String(search) } },
            ],
          }
        : {}),
    };

    const restaurants = await prisma.restaurant.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        branding: true,
        domains: true,
        branches: { select: { id: true, code: true, name: true, address: true, phone: true, isMain: true, isActive: true } },
        _count: { select: { branches: true, memberships: true, orders: true, supportTickets: true } },
        subscriptions: {
          take: 1,
          orderBy: { createdAt: 'desc' },
          include: { plan: true },
        },
        memberships: {
          take: 3,
          include: {
            user: { select: { id: true, fullName: true, email: true, phone: true } },
            role: { select: { code: true, name: true } },
          },
        },
      },
    });
    res.json({ success: true, data: restaurants });
  })
);

router.post(
  '/branding/upload',
  requirePlatformPermission('tenants.create', 'tenants.update'),
  validateBody(
    z.object({
      scopeId: z.string().optional(),
      kind: z.enum(['logo', 'favicon', 'cover']),
      dataUrl: z.string().min(20),
    })
  ),
  asyncHandler(async (req, res) => {
    const uploaded = await saveBrandingAssetFromDataUrl({
      scopeId: req.body.scopeId || 'onboarding',
      kind: req.body.kind,
      dataUrl: req.body.dataUrl,
    });
    res.status(201).json({ success: true, data: uploaded });
  })
);

router.post(
  '/restaurants',
  requirePlatformPermission('tenants.create'),
  validateBody(
    z.object({
      restaurantName: z.string().min(2).max(120),
      legalBusinessName: z.string().max(160).optional().nullable(),
      businessType: z.string().max(80).optional().nullable(),
      gstNumber: z.string().max(40).optional().nullable(),
      panNumber: z.string().max(40).optional().nullable(),
      businessEmail: z.string().email().optional().nullable().or(z.literal('')),
      contactPhone: z.string().max(40).optional().nullable(),
      websiteUrl: z.string().max(255).optional().nullable(),
      country: z.string().max(80).optional().nullable(),
      state: z.string().max(80).optional().nullable(),
      city: z.string().max(80).optional().nullable(),
      postalCode: z.string().max(24).optional().nullable(),
      address: z.string().optional().nullable(),
      whiteLabelEnabled: z.boolean().default(true),
      // Brand customization
      logoUrl: z.string().optional().nullable(),
      faviconUrl: z.string().optional().nullable(),
      coverImageUrl: z.string().optional().nullable(),
      primaryColor: z.string().regex(HEX_COLOR_REGEX).default('#F97316'),
      secondaryColor: z.string().regex(HEX_COLOR_REGEX).default('#171923'),
      accentColor: z.string().regex(HEX_COLOR_REGEX).default('#F59E0B'),
      fontFamily: z.string().max(80).default('Plus Jakarta Sans'),
      description: z.string().max(2000).optional().nullable(),
      socialLinks: z.record(z.string().optional().nullable()).optional(),
      customDomain: z.string().max(160).optional().nullable(),
      hidePlatformBranding: z.boolean().default(false),
      customInvoiceBranding: z.boolean().default(true),
      // First branch
      branchName: z.string().min(2).max(120).optional(),
      branchCode: z.string().min(2).max(20).optional(),
      branchAddress: z.string().optional().nullable(),
      branchPhone: z.string().optional().nullable(),
      // Subscription
      planId: z.number().int().positive().optional(),
      trialDays: z.number().int().min(0).max(365).default(14),
      startDate: z.string().optional().nullable(),
      endsAt: z.string().optional().nullable(),
      maxBranchesOverride: z.number().int().positive().optional().nullable(),
      maxStaffOverride: z.number().int().positive().optional().nullable(),
      subscriptionStatus: z.enum(['TRIAL', 'ACTIVE']).default('TRIAL'),
      // Owner account
      ownerName: z.string().min(2).max(100),
      ownerEmail: z.string().email(),
      ownerPhone: z.string().optional().nullable(),
      ownerPassword: z.string().min(6).default('Demo@123'),
      isVerified: z.boolean().default(true),
    })
  ),
  asyncHandler(async (req, res) => {
    const {
      restaurantName,
      legalBusinessName,
      businessType,
      gstNumber,
      panNumber,
      businessEmail,
      contactPhone,
      websiteUrl,
      country,
      state,
      city,
      postalCode,
      address,
      whiteLabelEnabled,
      logoUrl,
      faviconUrl,
      coverImageUrl,
      primaryColor,
      secondaryColor,
      accentColor,
      fontFamily,
      description,
      socialLinks,
      customDomain,
      hidePlatformBranding,
      customInvoiceBranding,
      branchName,
      branchCode,
      branchAddress,
      branchPhone,
      planId,
      trialDays,
      startDate,
      endsAt,
      maxBranchesOverride,
      maxStaffOverride,
      subscriptionStatus,
      ownerName,
      ownerEmail,
      ownerPhone,
      ownerPassword,
      isVerified,
    } = req.body;
    const emailLower = ownerEmail.toLowerCase();

    const existingUser = await prisma.user.findUnique({ where: { email: emailLower } });
    if (existingUser) {
      throw new AppError('An account with this owner email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(ownerPassword, 10);
    const baseSlug = restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'restaurant'}-${Date.now().toString(36)}`;

    const created = await prisma.$transaction(async (tx) => {
      for (const perm of ALL_PERMISSIONS) {
        await tx.permission.upsert({
          where: { code: perm.code },
          update: {},
          create: perm,
        });
      }
      const allPerms = await tx.permission.findMany();
      const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

      const ownerUser = await tx.user.create({
        data: {
          fullName: ownerName,
          email: emailLower,
          phone: ownerPhone || contactPhone || null,
          passwordHash,
        },
      });

      const restaurant = await tx.restaurant.create({
        data: {
          name: restaurantName,
          legalBusinessName: legalBusinessName || null,
          businessType: businessType || null,
          slug,
          logoUrl: logoUrl || null,
          email: (businessEmail && businessEmail.trim()) || emailLower,
          phone: contactPhone || ownerPhone || null,
          websiteUrl: websiteUrl || null,
          country: country || 'India',
          state: state || null,
          city: city || null,
          postalCode: postalCode || null,
          address: address || null,
          gstNumber: gstNumber || null,
          panNumber: panNumber || null,
          status: 'ACTIVE',
          isVerified: Boolean(isVerified),
          whiteLabelEnabled: Boolean(whiteLabelEnabled),
        },
      });

      const branding = await tx.restaurantBranding.create({
        data: {
          restaurantId: restaurant.id,
          logoUrl: logoUrl || null,
          faviconUrl: faviconUrl || logoUrl || null,
          coverImageUrl: coverImageUrl || null,
          primaryColor: primaryColor || '#F97316',
          secondaryColor: secondaryColor || '#171923',
          accentColor: accentColor || '#F59E0B',
          fontFamily: fontFamily || 'Plus Jakarta Sans',
          description: description || null,
          socialLinks: socialLinks || {},
          customDomain: customDomain || null,
          hidePlatformBranding: Boolean(hidePlatformBranding),
          customInvoiceBranding: Boolean(customInvoiceBranding),
        },
      });

      if (customDomain && customDomain.trim()) {
        const cleanDomain = customDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
        await tx.restaurantDomain.create({
          data: {
            restaurantId: restaurant.id,
            domain: cleanDomain,
            isPrimary: true,
            isVerified: false,
            verificationToken: `ros-verify-${Math.random().toString(36).slice(2, 10)}`,
          },
        }).catch(() => {});
      }

      const resolvedBranchCode = (branchCode || 'MAIN')
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 20) || 'MAIN';

      const branch = await tx.branch.create({
        data: {
          restaurantId: restaurant.id,
          code: resolvedBranchCode,
          name: branchName || `${restaurantName} - Main Branch`,
          address: branchAddress || address || null,
          phone: branchPhone || contactPhone || ownerPhone || null,
          email: (businessEmail && businessEmail.trim()) || emailLower,
          gstNumber: gstNumber || null,
          isMain: true,
        },
      });

      let ownerRole = null;
      for (const tpl of ROLE_TEMPLATES) {
        const role = await tx.role.create({
          data: {
            restaurantId: restaurant.id,
            code: tpl.code,
            name: tpl.name,
            description: tpl.description,
            isSystem: true,
          },
        });
        const rpData = tpl.permissions
          .map((code) => permByCode.get(code))
          .filter(Boolean)
          .map((permissionId) => ({ roleId: role.id, permissionId }));
        if (rpData.length > 0) {
          await tx.rolePermission.createMany({ data: rpData });
        }
        if (tpl.code === 'RESTAURANT_OWNER') ownerRole = role;
      }

      await tx.restaurantMembership.create({
        data: { restaurantId: restaurant.id, userId: ownerUser.id, roleId: ownerRole.id },
      });

      await tx.branchUserAssignment.create({
        data: { restaurantId: restaurant.id, branchId: branch.id, userId: ownerUser.id, isDefault: true },
      });

      await tx.kitchenStation.createMany({
        data: [
          { restaurantId: restaurant.id, branchId: branch.id, code: 'MAIN', name: 'Main Kitchen', color: primaryColor || '#f97316' },
          { restaurantId: restaurant.id, branchId: branch.id, code: 'BEV', name: 'Beverage Bar', color: '#0ea5e9' },
        ],
      });

      await tx.taxRate.createMany({
        data: [
          { restaurantId: restaurant.id, name: 'CGST', ratePercent: 2.5 },
          { restaurantId: restaurant.id, name: 'SGST', ratePercent: 2.5 },
        ],
      });

      await tx.measurementUnit.createMany({
        data: [
          { restaurantId: restaurant.id, code: 'kg', name: 'Kilogram' },
          { restaurantId: restaurant.id, code: 'pcs', name: 'Pieces' },
        ],
      });

      await tx.floor.create({
        data: { restaurantId: restaurant.id, branchId: branch.id, name: 'Main Dining', sortOrder: 1 },
      });

      const plan =
        (planId && (await tx.subscriptionPlan.findUnique({ where: { id: planId } }))) ||
        (await tx.subscriptionPlan.findFirst({ where: { isActive: true }, orderBy: { price: 'asc' } }));

      if (plan) {
        const startedAt = startDate ? new Date(startDate) : new Date();
        const computedEnd = endsAt ? new Date(endsAt) : new Date(startedAt);
        if (!endsAt) {
          computedEnd.setDate(computedEnd.getDate() + (trialDays ?? 14));
        }
        await tx.restaurantSubscription.create({
          data: {
            restaurantId: restaurant.id,
            planId: plan.id,
            status: subscriptionStatus || 'TRIAL',
            startedAt,
            endsAt: computedEnd,
            amountPaid: subscriptionStatus === 'ACTIVE' ? plan.price : 0,
            maxBranchesOverride: maxBranchesOverride || null,
            maxStaffOverride: maxStaffOverride || null,
          },
        });
      }

      return { ...restaurant, branding };
    });

    invalidateBrandingCache(created.id);

    await recordAudit({
      restaurantId: created.id,
      userId: req.user.id,
      action: 'TENANT_CREATED_BY_PLATFORM',
      entityType: 'Restaurant',
      entityId: created.id,
      details: { restaurantName, ownerEmail: emailLower, whiteLabelEnabled, primaryColor },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/restaurants/:id',
  requirePlatformPermission('tenants.update'),
  validateBody(
    z.object({
      name: z.string().min(2).max(120).optional(),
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
      whiteLabelEnabled: z.boolean().optional(),
      isVerified: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.restaurant.update({
      where: { id },
      data: req.body,
    });
    invalidateBrandingCache(id);

    await recordAudit({
      restaurantId: id,
      userId: req.user.id,
      action: 'TENANT_UPDATED_BY_PLATFORM',
      entityType: 'Restaurant',
      entityId: id,
      details: req.body,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  })
);

router.patch(
  '/restaurants/:id/branding',
  requirePlatformPermission('tenants.update'),
  validateBody(
    z.object({
      whiteLabelEnabled: z.boolean().optional(),
      logoUrl: z.string().optional().nullable(),
      faviconUrl: z.string().optional().nullable(),
      coverImageUrl: z.string().optional().nullable(),
      primaryColor: z.string().regex(HEX_COLOR_REGEX).optional(),
      secondaryColor: z.string().regex(HEX_COLOR_REGEX).optional(),
      accentColor: z.string().regex(HEX_COLOR_REGEX).optional(),
      fontFamily: z.string().max(80).optional(),
      description: z.string().max(2000).optional().nullable(),
      socialLinks: z.record(z.string().optional().nullable()).optional(),
      customDomain: z.string().max(160).optional().nullable(),
      hidePlatformBranding: z.boolean().optional(),
      customInvoiceBranding: z.boolean().optional(),
      qrShowCover: z.boolean().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const { whiteLabelEnabled, ...brandingData } = req.body;

    if (whiteLabelEnabled !== undefined || brandingData.logoUrl !== undefined) {
      await prisma.restaurant.update({
        where: { id },
        data: {
          ...(whiteLabelEnabled !== undefined ? { whiteLabelEnabled } : {}),
          ...(brandingData.logoUrl !== undefined ? { logoUrl: brandingData.logoUrl } : {}),
        },
      });
    }

    const branding = await prisma.restaurantBranding.upsert({
      where: { restaurantId: id },
      update: brandingData,
      create: { restaurantId: id, ...brandingData },
    });

    invalidateBrandingCache(id);

    await recordAudit({
      restaurantId: id,
      userId: req.user.id,
      action: 'TENANT_BRANDING_UPDATED_BY_PLATFORM',
      entityType: 'RestaurantBranding',
      entityId: branding.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: branding });
  })
);

router.patch(
  '/restaurants/:id/status',
  requirePlatformPermission('tenants.suspend', 'tenants.update'),
  validateBody(z.object({ status: z.enum(['PENDING', 'ACTIVE', 'SUSPENDED', 'EXPIRED']) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.restaurant.update({
      where: { id },
      data: { status: req.body.status },
    });

    await recordAudit({
      restaurantId: id,
      userId: req.user.id,
      action: `RESTAURANT_STATUS_${req.body.status}`,
      entityType: 'Restaurant',
      entityId: id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/restaurants/:id',
  requirePlatformPermission('tenants.delete'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const target = await prisma.restaurant.findUnique({ where: { id } });
    if (!target) throw new AppError('Restaurant not found', 404, 'NOT_FOUND');

    await prisma.restaurant.delete({ where: { id } });
    await recordAudit({
      restaurantId: null,
      userId: req.user.id,
      action: 'TENANT_DELETED_BY_PLATFORM',
      entityType: 'Restaurant',
      entityId: String(id),
      details: { name: target.name, slug: target.slug },
      ipAddress: req.ip,
    });

    res.json({ success: true, message: `Tenant "${target.name}" deleted permanently` });
  })
);

// Support Impersonation Sessions (Audit-logged & expiring)
router.get(
  '/support-sessions',
  requirePlatformPermission('tenants.impersonate', 'audit_logs.view'),
  asyncHandler(async (_req, res) => {
    const sessions = await prisma.platformSupportSession.findMany({
      take: 40,
      orderBy: { startedAt: 'desc' },
      include: {
        platformUser: { select: { id: true, fullName: true, email: true } },
        restaurant: { select: { id: true, name: true, slug: true } },
      },
    });
    res.json({ success: true, data: sessions });
  })
);

router.post(
  '/restaurants/:id/support-sessions',
  requirePlatformPermission('tenants.impersonate'),
  validateBody(
    z.object({
      reason: z.string().min(5, 'Support reason (min 5 chars) is mandatory'),
      mode: z.enum(['READ_ONLY', 'FULL']).default('READ_ONLY'),
      durationMinutes: z.number().int().min(5).max(120).default(30),
    })
  ),
  asyncHandler(async (req, res) => {
    const restaurantId = Number(req.params.id);
    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
      include: { branches: { where: { isActive: true }, orderBy: [{ isMain: 'desc' }, { id: 'asc' }] } },
    });
    if (!restaurant) throw new AppError('Restaurant not found', 404, 'NOT_FOUND');

    if (req.body.mode === 'FULL' && !req.platform.isSuperAdmin && req.platform.roleCode !== 'PLATFORM_ADMIN') {
      throw new AppError('Full support access requires Super Admin or Platform Admin authority', 403, 'FORBIDDEN');
    }

    const expiresAt = new Date(Date.now() + req.body.durationMinutes * 60 * 1000);
    const session = await prisma.platformSupportSession.create({
      data: {
        platformUserId: req.user.id,
        restaurantId,
        reason: req.body.reason.trim(),
        mode: req.body.mode,
        status: 'ACTIVE',
        expiresAt,
        ipAddress: req.ip,
      },
    });

    await recordAudit({
      restaurantId,
      userId: req.user.id,
      action: 'PLATFORM_SUPPORT_IMPERSONATION_STARTED',
      entityType: 'PlatformSupportSession',
      entityId: session.id,
      details: { reason: req.body.reason, mode: req.body.mode, expiresAt },
      ipAddress: req.ip,
    });

    res.status(201).json({
      success: true,
      data: {
        supportSession: session,
        tenantContext: {
          restaurantId: restaurant.id,
          name: restaurant.name,
          slug: restaurant.slug,
          currency: restaurant.currency,
          currencySymbol: restaurant.currencySymbol,
          defaultLocale: restaurant.defaultLocale,
          status: restaurant.status,
          role: req.body.mode === 'FULL' ? 'RESTAURANT_ADMIN' : 'SUPPORT_VIEWER',
          roleName: `Support (${req.body.mode})`,
          permissions:
            req.body.mode === 'FULL'
              ? ALL_PERMISSIONS.map((p) => p.code)
              : [
                  'restaurant.view', 'branch.view', 'staff.view',
                  'table.view', 'menu.view', 'order.view',
                  'kitchen.view', 'billing.view', 'inventory.view',
                  'customer.view', 'reports.view',
                ],
          branches: restaurant.branches,
        },
      },
    });
  })
);

router.post(
  '/support-sessions/:id/end',
  requirePlatformPermission('tenants.impersonate', 'platform_users.deactivate'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.platformSupportSession.update({
      where: { id },
      data: { status: 'ENDED', endedAt: new Date() },
    });
    await recordAudit({
      restaurantId: updated.restaurantId,
      userId: req.user.id,
      action: 'PLATFORM_SUPPORT_IMPERSONATION_ENDED',
      entityType: 'PlatformSupportSession',
      entityId: id,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

// =========================================================
// 3. PLATFORM USERS & RBAC
// =========================================================
router.get(
  '/platform-users',
  requirePlatformPermission('platform_users.view'),
  asyncHandler(async (_req, res) => {
    const staff = await prisma.platformStaffMembership.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { id: true, email: true, fullName: true, phone: true, isSuperAdmin: true, isActive: true } },
        role: { select: { id: true, code: true, name: true } },
      },
    });
    res.json({ success: true, data: staff });
  })
);

router.post(
  '/platform-users',
  requirePlatformPermission('platform_users.create'),
  validateBody(
    z.object({
      fullName: z.string().min(2),
      email: z.string().email(),
      phone: z.string().optional(),
      password: z.string().min(6),
      roleId: z.number().int().positive(),
      department: z.string().optional(),
      mfaRequired: z.boolean().default(false),
      accessExpiresAt: z.string().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, roleId, department, mfaRequired, accessExpiresAt } = req.body;
    const emailLower = email.toLowerCase();

    const targetRole = await prisma.platformRole.findUnique({ where: { id: roleId } });
    if (!targetRole) throw new AppError('Platform role not found', 404, 'NOT_FOUND');

    if (targetRole.code === 'SUPER_ADMIN' && !req.platform.isSuperAdmin) {
      throw new AppError('Only a Platform Super Admin can assign the Super Admin role', 403, 'ESCALATION_BLOCKED');
    }

    const existing = await prisma.user.findUnique({ where: { email: emailLower } });
    if (existing) throw new AppError('User with this email already exists', 409, 'EMAIL_EXISTS');

    const passwordHash = await bcrypt.hash(password, 10);
    const created = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          fullName,
          email: emailLower,
          phone: phone || null,
          passwordHash,
          isSuperAdmin: targetRole.code === 'SUPER_ADMIN',
        },
      });
      return tx.platformStaffMembership.create({
        data: {
          userId: user.id,
          roleId: targetRole.id,
          department: department || 'Platform Operations',
          mfaRequired,
          accessExpiresAt: accessExpiresAt ? new Date(accessExpiresAt) : null,
          isActive: true,
        },
        include: {
          user: { select: { id: true, email: true, fullName: true, phone: true, isSuperAdmin: true, isActive: true } },
          role: { select: { id: true, code: true, name: true } },
        },
      });
    });

    await recordAudit({
      userId: req.user.id,
      action: 'PLATFORM_STAFF_CREATED',
      entityType: 'PlatformStaffMembership',
      entityId: created.id,
      details: { email: emailLower, roleCode: targetRole.code },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/platform-users/:id',
  requirePlatformPermission('platform_users.update', 'platform_users.deactivate'),
  validateBody(
    z.object({
      roleId: z.number().int().positive().optional(),
      department: z.string().optional(),
      mfaRequired: z.boolean().optional(),
      isActive: z.boolean().optional(),
      accessExpiresAt: z.string().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.platformStaffMembership.findUnique({
      where: { id },
      include: { role: true, user: true },
    });
    if (!existing) throw new AppError('Platform staff account not found', 404, 'NOT_FOUND');

    if (existing.userId === req.user.id && req.body.isActive === false) {
      throw new AppError('Cannot deactivate your own active Super Admin session', 400, 'SELF_DEACTIVATE');
    }

    if (req.body.roleId) {
      const nextRole = await prisma.platformRole.findUnique({ where: { id: req.body.roleId } });
      if (!nextRole) throw new AppError('Role not found', 404, 'NOT_FOUND');
      if (nextRole.code === 'SUPER_ADMIN' && !req.platform.isSuperAdmin) {
        throw new AppError('Role escalation denied', 403, 'ESCALATION_BLOCKED');
      }
    }

    const updated = await prisma.platformStaffMembership.update({
      where: { id },
      data: {
        roleId: req.body.roleId ?? existing.roleId,
        department: req.body.department !== undefined ? req.body.department : existing.department,
        mfaRequired: req.body.mfaRequired !== undefined ? req.body.mfaRequired : existing.mfaRequired,
        isActive: req.body.isActive !== undefined ? req.body.isActive : existing.isActive,
        accessExpiresAt:
          req.body.accessExpiresAt !== undefined
            ? req.body.accessExpiresAt
              ? new Date(req.body.accessExpiresAt)
              : null
            : existing.accessExpiresAt,
      },
      include: {
        user: { select: { id: true, email: true, fullName: true, phone: true, isSuperAdmin: true, isActive: true } },
        role: { select: { id: true, code: true, name: true } },
      },
    });

    if (req.body.isActive === false) {
      await prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    await recordAudit({
      userId: req.user.id,
      action: 'PLATFORM_STAFF_UPDATED',
      entityType: 'PlatformStaffMembership',
      entityId: id,
      details: req.body,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: updated });
  })
);

router.post(
  '/platform-users/:userId/revoke-sessions',
  requirePlatformPermission('platform_users.deactivate', 'audit_logs.view'),
  asyncHandler(async (req, res) => {
    const userId = Number(req.params.userId);
    const result = await prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await recordAudit({
      userId: req.user.id,
      action: 'SESSIONS_REVOKED',
      entityType: 'User',
      entityId: userId,
      details: { revokedCount: result.count },
      ipAddress: req.ip,
    });
    res.json({ success: true, message: `Revoked ${result.count} active session(s)` });
  })
);

router.get(
  '/roles',
  requirePlatformPermission('roles.view'),
  asyncHandler(async (_req, res) => {
    const [roles, permissions] = await Promise.all([
      prisma.platformRole.findMany({
        orderBy: { id: 'asc' },
        include: {
          rolePermissions: { include: { permission: true } },
          _count: { select: { staffMembers: true } },
        },
      }),
      prisma.platformPermission.findMany({ orderBy: [{ module: 'asc' }, { code: 'asc' }] }),
    ]);
    res.json({ success: true, data: { roles, permissions } });
  })
);

router.post(
  '/roles',
  requirePlatformPermission('roles.create'),
  validateBody(
    z.object({
      code: z.string().min(2).max(40),
      name: z.string().min(2).max(80),
      description: z.string().optional(),
      permissionIds: z.array(z.number().int().positive()).default([]),
    })
  ),
  asyncHandler(async (req, res) => {
    const code = req.body.code.toUpperCase().replace(/[^A-Z0-9_]/g, '_');
    const created = await prisma.platformRole.create({
      data: {
        code,
        name: req.body.name,
        description: req.body.description || null,
        isSystem: false,
        rolePermissions: req.body.permissionIds.length
          ? { create: req.body.permissionIds.map((permissionId) => ({ permissionId })) }
          : undefined,
      },
      include: { rolePermissions: { include: { permission: true } } },
    });

    await recordAudit({
      userId: req.user.id,
      action: 'PLATFORM_ROLE_CREATED',
      entityType: 'PlatformRole',
      entityId: created.id,
      details: { code, count: req.body.permissionIds.length },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/roles/:id/permissions',
  requirePlatformPermission('roles.update'),
  validateBody(z.object({ permissionIds: z.array(z.number().int().positive()) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const role = await prisma.platformRole.findUnique({ where: { id } });
    if (!role) throw new AppError('Role not found', 404, 'NOT_FOUND');
    if (role.code === 'SUPER_ADMIN' && !req.platform.isSuperAdmin) {
      throw new AppError('Cannot modify Platform Super Admin permissions', 403, 'FORBIDDEN');
    }

    await prisma.$transaction([
      prisma.platformRolePermission.deleteMany({ where: { roleId: id } }),
      ...(req.body.permissionIds.length
        ? [
            prisma.platformRolePermission.createMany({
              data: req.body.permissionIds.map((permissionId) => ({ roleId: id, permissionId })),
            }),
          ]
        : []),
    ]);

    await recordAudit({
      userId: req.user.id,
      action: 'PLATFORM_ROLE_PERMISSIONS_UPDATED',
      entityType: 'PlatformRole',
      entityId: id,
      details: { roleCode: role.code, permissionCount: req.body.permissionIds.length },
      ipAddress: req.ip,
    });

    const updated = await prisma.platformRole.findUnique({
      where: { id },
      include: { rolePermissions: { include: { permission: true } } },
    });
    res.json({ success: true, data: updated });
  })
);

// =========================================================
// 4. SUBSCRIPTIONS & FINANCIAL INVOICES
// =========================================================
router.get(
  '/plans',
  requirePlatformPermission('subscriptions.view'),
  asyncHandler(async (_req, res) => {
    const plans = await prisma.subscriptionPlan.findMany({
      orderBy: { price: 'asc' },
      include: { _count: { select: { subscriptions: true } } },
    });
    res.json({ success: true, data: plans });
  })
);

router.post(
  '/plans',
  requirePlatformPermission('subscriptions.create'),
  validateBody(
    z.object({
      code: z.string().min(2),
      name: z.string().min(2),
      description: z.string().optional(),
      price: z.number().nonnegative(),
      cycle: z.enum(['MONTHLY', 'YEARLY']).default('MONTHLY'),
      maxBranches: z.number().int().positive().default(1),
      maxStaff: z.number().int().positive().default(15),
      features: z.array(z.string()).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const plan = await prisma.subscriptionPlan.create({
      data: req.body,
    });
    await recordAudit({
      userId: req.user.id,
      action: 'SAAS_PLAN_CREATED',
      entityType: 'SubscriptionPlan',
      entityId: plan.id,
      details: { code: plan.code, price: plan.price },
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data: plan });
  })
);

router.get(
  '/subscriptions',
  requirePlatformPermission('subscriptions.view'),
  asyncHandler(async (_req, res) => {
    const subs = await prisma.restaurantSubscription.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        restaurant: { select: { id: true, name: true, slug: true, status: true } },
        plan: true,
      },
    });
    res.json({ success: true, data: subs });
  })
);

router.post(
  '/subscriptions',
  requirePlatformPermission('subscriptions.create', 'subscriptions.update'),
  validateBody(
    z.object({
      restaurantId: z.number().int().positive(),
      planId: z.number().int().positive(),
      status: z.enum(['TRIAL', 'ACTIVE', 'PAST_DUE', 'CANCELLED', 'EXPIRED']).default('ACTIVE'),
      months: z.number().int().positive().default(1),
      amountPaid: z.number().nonnegative().default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const { restaurantId, planId, status, months, amountPaid } = req.body;
    const endsAt = new Date();
    endsAt.setMonth(endsAt.getMonth() + months);

    const result = await prisma.$transaction(async (tx) => {
      const sub = await tx.restaurantSubscription.create({
        data: { restaurantId, planId, status, endsAt, amountPaid },
        include: { plan: true },
      });

      if (status === 'ACTIVE') {
        await tx.restaurant.update({ where: { id: restaurantId }, data: { status: 'ACTIVE' } });
      }

      if (amountPaid > 0) {
        const count = await tx.platformInvoice.count();
        const taxAmount = Number(((amountPaid * 18) / 118).toFixed(2));
        await tx.platformInvoice.create({
          data: {
            invoiceNumber: `PLT-${String(count + 1001).padStart(5, '0')}`,
            restaurantId,
            subscriptionId: sub.id,
            amount: Number((amountPaid - taxAmount).toFixed(2)),
            taxAmount,
            totalAmount: amountPaid,
            status: 'PAID',
            paidAt: new Date(),
            notes: `${sub.plan.name} (${months} month)`,
          },
        });
      }

      return sub;
    });

    await recordAudit({
      restaurantId,
      userId: req.user.id,
      action: 'SUBSCRIPTION_ASSIGNED',
      entityType: 'RestaurantSubscription',
      entityId: result.id,
      details: { planId, status, months, amountPaid },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: result });
  })
);

router.get(
  '/invoices',
  requirePlatformPermission('billing.view'),
  asyncHandler(async (_req, res) => {
    const invoices = await prisma.platformInvoice.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        restaurant: { select: { id: true, name: true, email: true } },
        subscription: { include: { plan: { select: { name: true, code: true } } } },
      },
    });
    res.json({ success: true, data: invoices });
  })
);

router.post(
  '/invoices',
  requirePlatformPermission('billing.manage'),
  validateBody(
    z.object({
      restaurantId: z.number().int().positive(),
      amount: z.number().positive(),
      taxRatePercent: z.number().nonnegative().default(18),
      status: z.enum(['PAID', 'PENDING', 'FAILED', 'OVERDUE']).default('PENDING'),
      notes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const count = await prisma.platformInvoice.count();
    const taxAmount = Number(((req.body.amount * req.body.taxRatePercent) / 100).toFixed(2));
    const totalAmount = Number((req.body.amount + taxAmount).toFixed(2));
    const invoice = await prisma.platformInvoice.create({
      data: {
        invoiceNumber: `PLT-${String(count + 1001).padStart(5, '0')}`,
        restaurantId: req.body.restaurantId,
        amount: req.body.amount,
        taxAmount,
        totalAmount,
        status: req.body.status,
        paidAt: req.body.status === 'PAID' ? new Date() : null,
        dueAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        notes: req.body.notes || 'Manual SaaS Invoice',
      },
      include: { restaurant: { select: { id: true, name: true } } },
    });

    await recordAudit({
      restaurantId: req.body.restaurantId,
      userId: req.user.id,
      action: 'PLATFORM_INVOICE_CREATED',
      entityType: 'PlatformInvoice',
      entityId: invoice.id,
      details: { invoiceNumber: invoice.invoiceNumber, totalAmount },
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data: invoice });
  })
);

router.post(
  '/invoices/:id/refund',
  requirePlatformPermission('billing.refund.approve'),
  validateBody(z.object({ reason: z.string().min(3) })),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const inv = await prisma.platformInvoice.findUnique({ where: { id } });
    if (!inv) throw new AppError('Invoice not found', 404, 'NOT_FOUND');
    if (inv.status !== 'PAID') throw new AppError('Only PAID invoices can be refunded', 400, 'INVALID_STATE');

    const updated = await prisma.platformInvoice.update({
      where: { id },
      data: { status: 'REFUNDED', notes: `${inv.notes || ''} | Refunded: ${req.body.reason}`.trim() },
    });

    await recordAudit({
      restaurantId: inv.restaurantId,
      userId: req.user.id,
      action: 'PLATFORM_INVOICE_REFUNDED',
      entityType: 'PlatformInvoice',
      entityId: id,
      details: { invoiceNumber: inv.invoiceNumber, reason: req.body.reason },
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

// =========================================================
// 5. SUPPORT CENTER
// =========================================================
router.get(
  '/tickets',
  requirePlatformPermission('support.view'),
  asyncHandler(async (_req, res) => {
    const tickets = await prisma.supportTicket.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        restaurant: { select: { id: true, name: true } },
        reporter: { select: { id: true, fullName: true, email: true } },
      },
    });
    res.json({ success: true, data: tickets });
  })
);

router.patch(
  '/tickets/:id',
  requirePlatformPermission('support.reply', 'support.close'),
  validateBody(
    z.object({
      status: z.enum(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED']),
      priority: z.enum(['LOW', 'MEDIUM', 'HIGH']).optional(),
      resolution: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const ticket = await prisma.supportTicket.update({
      where: { id: Number(req.params.id) },
      data: req.body,
    });
    await recordAudit({
      restaurantId: ticket.restaurantId,
      userId: req.user.id,
      action: `SUPPORT_TICKET_${req.body.status}`,
      entityType: 'SupportTicket',
      entityId: ticket.id,
      details: { resolution: req.body.resolution },
      ipAddress: req.ip,
    });
    res.json({ success: true, data: ticket });
  })
);

// =========================================================
// 6. MARKETING & ANNOUNCEMENTS
// =========================================================
router.get(
  '/announcements',
  requirePlatformPermission('marketing.view'),
  asyncHandler(async (_req, res) => {
    const items = await prisma.platformAnnouncement.findMany({
      orderBy: { createdAt: 'desc' },
      include: { createdBy: { select: { fullName: true } } },
    });
    res.json({ success: true, data: items });
  })
);

router.post(
  '/announcements',
  requirePlatformPermission('marketing.manage'),
  validateBody(
    z.object({
      title: z.string().min(3),
      message: z.string().min(5),
      targetType: z.enum(['ALL', 'TENANT']).default('ALL'),
      targetRestaurantId: z.number().int().positive().nullable().optional(),
      severity: z.enum(['INFO', 'WARNING', 'MAINTENANCE']).default('INFO'),
    })
  ),
  asyncHandler(async (req, res) => {
    const created = await prisma.platformAnnouncement.create({
      data: {
        ...req.body,
        targetRestaurantId: req.body.targetType === 'TENANT' ? req.body.targetRestaurantId || null : null,
        createdById: req.user.id,
      },
    });
    await recordAudit({
      userId: req.user.id,
      action: 'ANNOUNCEMENT_PUBLISHED',
      entityType: 'PlatformAnnouncement',
      entityId: created.id,
      details: { title: created.title, severity: created.severity },
      ipAddress: req.ip,
    });
    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/announcements/:id',
  requirePlatformPermission('marketing.manage'),
  validateBody(z.object({ isActive: z.boolean() })),
  asyncHandler(async (req, res) => {
    const updated = await prisma.platformAnnouncement.update({
      where: { id: Number(req.params.id) },
      data: { isActive: req.body.isActive },
    });
    res.json({ success: true, data: updated });
  })
);

// =========================================================
// 7. SYSTEM MONITORING, AUDIT LOGS & GLOBAL SETTINGS
// =========================================================
router.get(
  '/monitoring',
  requirePlatformPermission('system.health.view'),
  asyncHandler(async (_req, res) => {
    const dbStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    const dbLatencyMs = Date.now() - dbStart;

    const [activeSessions, failedLogins, maintenanceSetting, totalLogs] = await Promise.all([
      prisma.refreshToken.count({ where: { revokedAt: null, expiresAt: { gt: new Date() } } }),
      prisma.auditLog.count({ where: { action: 'LOGIN_FAILED' } }),
      prisma.globalSetting.findUnique({ where: { key: 'maintenance_mode' } }),
      prisma.auditLog.count(),
    ]);

    const mem = process.memoryUsage();
    res.json({
      success: true,
      data: {
        apiStatus: 'HEALTHY',
        dbStatus: 'CONNECTED',
        dbLatencyMs,
        uptimeSeconds: Math.floor(process.uptime()),
        memoryMb: Math.round(mem.rss / 1024 / 1024),
        heapUsedMb: Math.round(mem.heapUsed / 1024 / 1024),
        nodeVersion: process.version,
        activeSessions,
        failedLogins,
        totalAuditRecords: totalLogs,
        maintenanceMode: maintenanceSetting?.value === 'true',
      },
    });
  })
);

router.get(
  '/audit-logs',
  requirePlatformPermission('audit_logs.view'),
  asyncHandler(async (_req, res) => {
    const logs = await prisma.auditLog.findMany({
      take: 150,
      orderBy: { createdAt: 'desc' },
      include: {
        restaurant: { select: { id: true, name: true } },
        user: { select: { id: true, fullName: true, email: true } },
      },
    });
    res.json({ success: true, data: logs });
  })
);

router.get(
  '/sessions',
  requirePlatformPermission('audit_logs.view', 'platform_users.view'),
  asyncHandler(async (_req, res) => {
    const sessions = await prisma.refreshToken.findMany({
      where: { revokedAt: null, expiresAt: { gt: new Date() } },
      take: 50,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userId: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        expiresAt: true,
        user: { select: { id: true, fullName: true, email: true, isSuperAdmin: true } },
      },
    });
    res.json({ success: true, data: sessions });
  })
);

router.post(
  '/sessions/:id/revoke',
  requirePlatformPermission('platform_users.deactivate'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const updated = await prisma.refreshToken.update({
      where: { id },
      data: { revokedAt: new Date() },
    });
    await recordAudit({
      userId: req.user.id,
      action: 'SESSION_TOKEN_REVOKED',
      entityType: 'RefreshToken',
      entityId: id,
      ipAddress: req.ip,
    });
    res.json({ success: true, data: updated });
  })
);

router.get(
  '/settings',
  requirePlatformPermission('settings.view', 'cms.manage', 'integrations.view'),
  asyncHandler(async (_req, res) => {
    const settings = await prisma.globalSetting.findMany({ orderBy: { key: 'asc' } });
    res.json({ success: true, data: settings });
  })
);

router.put(
  '/settings',
  requirePlatformPermission('settings.update', 'cms.manage', 'integrations.manage', 'system.maintenance.manage'),
  validateBody(z.object({ key: z.string().min(1), value: z.string(), description: z.string().optional() })),
  asyncHandler(async (req, res) => {
    const setting = await prisma.globalSetting.upsert({
      where: { key: req.body.key },
      update: { value: req.body.value, description: req.body.description },
      create: req.body,
    });
    await recordAudit({
      userId: req.user.id,
      action: 'GLOBAL_SETTING_UPDATED',
      entityType: 'GlobalSetting',
      entityId: req.body.key,
      details: { key: req.body.key, value: req.body.value },
      ipAddress: req.ip,
    });
    res.json({ success: true, data: setting });
  })
);

export default router;
