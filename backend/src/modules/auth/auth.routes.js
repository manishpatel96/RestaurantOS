import express from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { ALL_PERMISSIONS, ROLE_TEMPLATES } from '../../config/permissions.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { generateRefreshToken, hashToken, signAccessToken } from '../../utils/tokens.js';
import { validateBody } from '../../utils/validate.js';
import { authenticate, resolvePlatformContext } from '../../middleware/auth.js';
import { getCachedRestaurantBranding } from '../../config/branding.js';
import { recordAudit } from '../../utils/audit.js';

const router = express.Router();

const registerSchema = z.object({
  fullName: z.string().min(2).max(100),
  email: z.string().email(),
  phone: z.string().optional(),
  password: z.string().min(6).max(100),
  restaurantName: z.string().min(2).max(120),
  branchName: z.string().min(2).max(120).optional(),
  address: z.string().optional(),
  planCode: z.string().optional(),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function setRefreshCookie(res, refreshToken) {
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.nodeEnv === 'production',
    maxAge: env.jwtRefreshExpiresDays * 24 * 60 * 60 * 1000,
    path: '/api/auth',
  });
}

async function buildAuthSessionPayload(userId, preferredRestaurantId = null) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      phone: true,
      fullName: true,
      isSuperAdmin: true,
      isActive: true,
      locale: true,
    },
  });

  const memberships = await prisma.restaurantMembership.findMany({
    where: { userId, isActive: true },
    include: {
      restaurant: {
        include: {
          branches: {
            where: { isActive: true },
            orderBy: [{ isMain: 'desc' }, { id: 'asc' }],
          },
        },
      },
      role: {
        include: {
          rolePermissions: { include: { permission: true } },
        },
      },
    },
  });

  const branchAssigns = await prisma.branchUserAssignment.findMany({
    where: { userId },
  });

  const tenants = await Promise.all(
    memberships.map(async (m) => {
      const isOwnerOrAdmin =
        m.role.code === 'RESTAURANT_OWNER' || m.role.code === 'RESTAURANT_ADMIN';
      const assignedIds = branchAssigns
        .filter((a) => a.restaurantId === m.restaurantId)
        .map((a) => a.branchId);
      const branches = isOwnerOrAdmin
        ? m.restaurant.branches
        : m.restaurant.branches.filter((b) => assignedIds.includes(b.id));
      const cached = await getCachedRestaurantBranding(m.restaurantId);

      return {
        restaurantId: m.restaurantId,
        name: m.restaurant.name,
        legalBusinessName: m.restaurant.legalBusinessName,
        businessType: m.restaurant.businessType,
        slug: m.restaurant.slug,
        logoUrl: cached?.branding?.restaurantLogoUrl || m.restaurant.logoUrl,
        email: m.restaurant.email,
        phone: m.restaurant.phone,
        websiteUrl: m.restaurant.websiteUrl,
        address: m.restaurant.address,
        gstNumber: m.restaurant.gstNumber,
        panNumber: m.restaurant.panNumber,
        whiteLabelEnabled: m.restaurant.whiteLabelEnabled,
        branding: cached?.branding || null,
        currency: m.restaurant.currency,
        currencySymbol: m.restaurant.currencySymbol,
        defaultLocale: m.restaurant.defaultLocale,
        status: m.restaurant.status,
        role: m.role.code,
        roleName: m.role.name,
        permissions: m.role.rolePermissions.map((rp) => rp.permission.code),
        branches,
      };
    })
  );

  const activeTenant =
    (preferredRestaurantId && tenants.find((t) => t.restaurantId === preferredRestaurantId)) ||
    tenants[0] ||
    null;

  const platformProfile = await resolvePlatformContext(user);

  const accessToken = signAccessToken({
    userId: user.id,
    isSuperAdmin: Boolean(user.isSuperAdmin || platformProfile),
    restaurantId: activeTenant?.restaurantId || null,
  });

  return {
    accessToken,
    user,
    tenants,
    activeTenant,
    platformProfile,
  };
}

// POST /api/auth/register -> SaaS Restaurant Registration
router.post(
  '/register',
  validateBody(registerSchema),
  asyncHandler(async (req, res) => {
    const { fullName, email, phone, password, restaurantName, branchName, address, planCode } = req.body;

    const existing = await prisma.user.findUnique({ where: { email: email.toLowerCase() } });
    if (existing) {
      throw new AppError('An account with this email already exists', 409, 'EMAIL_EXISTS');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const baseSlug = restaurantName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const slug = `${baseSlug || 'restaurant'}-${Date.now().toString(36)}`;

    const result = await prisma.$transaction(async (tx) => {
      // Ensure permissions exist
      for (const perm of ALL_PERMISSIONS) {
        await tx.permission.upsert({
          where: { code: perm.code },
          update: {},
          create: perm,
        });
      }

      const allPerms = await tx.permission.findMany();
      const permByCode = new Map(allPerms.map((p) => [p.code, p.id]));

      const user = await tx.user.create({
        data: {
          fullName,
          email: email.toLowerCase(),
          phone,
          passwordHash,
        },
      });

      const restaurant = await tx.restaurant.create({
        data: {
          name: restaurantName,
          slug,
          email: email.toLowerCase(),
          phone,
          address,
          status: 'ACTIVE',
          whiteLabelEnabled: true,
        },
      });

      await tx.restaurantBranding.create({
        data: {
          restaurantId: restaurant.id,
          primaryColor: '#F97316',
          secondaryColor: '#171923',
          accentColor: '#F59E0B',
          fontFamily: 'Plus Jakarta Sans',
        },
      });

      const branch = await tx.branch.create({
        data: {
          restaurantId: restaurant.id,
          code: 'MAIN',
          name: branchName || `${restaurantName} - Main Branch`,
          address,
          phone,
          email: email.toLowerCase(),
          isMain: true,
        },
      });

      // Create default tenant roles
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
        if (tpl.code === 'RESTAURANT_OWNER') {
          ownerRole = role;
        }
      }

      await tx.restaurantMembership.create({
        data: {
          restaurantId: restaurant.id,
          userId: user.id,
          roleId: ownerRole.id,
        },
      });

      await tx.branchUserAssignment.create({
        data: {
          restaurantId: restaurant.id,
          branchId: branch.id,
          userId: user.id,
          isDefault: true,
        },
      });

      // Default Kitchen Station & Tax & Units & Floor
      await tx.kitchenStation.createMany({
        data: [
          { restaurantId: restaurant.id, branchId: branch.id, code: 'MAIN', name: 'Main Kitchen', color: '#f97316' },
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
          { restaurantId: restaurant.id, code: 'g', name: 'Gram' },
          { restaurantId: restaurant.id, code: 'l', name: 'Litre' },
          { restaurantId: restaurant.id, code: 'pcs', name: 'Pieces' },
        ],
      });

      await tx.floor.create({
        data: { restaurantId: restaurant.id, branchId: branch.id, name: 'Main Dining', sortOrder: 1 },
      });

      // Attach trial subscription plan if plans exist
      const plan =
        (planCode && (await tx.subscriptionPlan.findUnique({ where: { code: planCode } }))) ||
        (await tx.subscriptionPlan.findFirst({ where: { isActive: true }, orderBy: { price: 'asc' } }));

      if (plan) {
        const endsAt = new Date();
        endsAt.setDate(endsAt.getDate() + 14);
        await tx.restaurantSubscription.create({
          data: {
            restaurantId: restaurant.id,
            planId: plan.id,
            status: 'TRIAL',
            endsAt,
            amountPaid: 0,
          },
        });
      }

      return { user, restaurant, branch };
    });

    const rawRefresh = generateRefreshToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.jwtRefreshExpiresDays);

    await prisma.refreshToken.create({
      data: {
        userId: result.user.id,
        tokenHash: hashToken(rawRefresh),
        expiresAt,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    setRefreshCookie(res, rawRefresh);

    await recordAudit({
      restaurantId: result.restaurant.id,
      userId: result.user.id,
      action: 'RESTAURANT_REGISTERED',
      entityType: 'Restaurant',
      entityId: result.restaurant.id,
      ipAddress: req.ip,
    });

    const sessionPayload = await buildAuthSessionPayload(result.user.id, result.restaurant.id);
    res.status(201).json({ success: true, data: sessionPayload });
  })
);

// POST /api/auth/login
router.post(
  '/login',
  validateBody(loginSchema),
  asyncHandler(async (req, res) => {
    const { email, password } = req.body;
    const user = await prisma.user.findUnique({
      where: { email: email.toLowerCase() },
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      await recordAudit({
        restaurantId: null,
        userId: user?.id || null,
        action: 'LOGIN_FAILED',
        entityType: 'User',
        entityId: user?.id ? String(user.id) : email.toLowerCase(),
        details: { email: email.toLowerCase() },
        ipAddress: req.ip,
      });
      throw new AppError('Invalid email or password', 401, 'INVALID_CREDENTIALS');
    }

    if (!user.isActive) {
      throw new AppError('User account is disabled', 403, 'ACCOUNT_DISABLED');
    }

    await prisma.platformStaffMembership
      .updateMany({
        where: { userId: user.id },
        data: { lastLoginAt: new Date() },
      })
      .catch(() => {});

    const rawRefresh = generateRefreshToken();
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + env.jwtRefreshExpiresDays);

    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: hashToken(rawRefresh),
        expiresAt,
        userAgent: req.headers['user-agent'],
        ipAddress: req.ip,
      },
    });

    setRefreshCookie(res, rawRefresh);
    const sessionPayload = await buildAuthSessionPayload(user.id);

    await recordAudit({
      restaurantId: sessionPayload.activeTenant?.restaurantId || null,
      userId: user.id,
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ success: true, data: sessionPayload });
  })
);

// POST /api/auth/refresh
router.post(
  '/refresh',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.refreshToken;
    if (!rawRefresh) {
      throw new AppError('Refresh token missing', 401, 'REFRESH_MISSING');
    }

    const tokenHash = hashToken(rawRefresh);
    const stored = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!stored || stored.revokedAt || stored.expiresAt < new Date() || !stored.user.isActive) {
      throw new AppError('Refresh token invalid or expired', 401, 'REFRESH_INVALID');
    }

    // Rotate refresh token
    const nextRaw = generateRefreshToken();
    const nextExpires = new Date();
    nextExpires.setDate(nextExpires.getDate() + env.jwtRefreshExpiresDays);

    await prisma.$transaction([
      prisma.refreshToken.update({
        where: { id: stored.id },
        data: { revokedAt: new Date() },
      }),
      prisma.refreshToken.create({
        data: {
          userId: stored.userId,
          tokenHash: hashToken(nextRaw),
          expiresAt: nextExpires,
          userAgent: req.headers['user-agent'],
          ipAddress: req.ip,
        },
      }),
    ]);

    setRefreshCookie(res, nextRaw);
    const requestedRestaurantId = req.headers['x-restaurant-id']
      ? Number(req.headers['x-restaurant-id'])
      : null;
    const sessionPayload = await buildAuthSessionPayload(stored.userId, requestedRestaurantId);

    res.json({ success: true, data: sessionPayload });
  })
);

// POST /api/auth/logout
router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    const rawRefresh = req.cookies?.refreshToken;
    if (rawRefresh) {
      await prisma.refreshToken.updateMany({
        where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    res.clearCookie('refreshToken', { path: '/api/auth' });
    res.json({ success: true, message: 'Logged out' });
  })
);

// GET /api/auth/me
router.get(
  '/me',
  authenticate,
  asyncHandler(async (req, res) => {
    const preferredId = req.headers['x-restaurant-id']
      ? Number(req.headers['x-restaurant-id'])
      : req.tokenPayload?.restaurantId;
    const sessionPayload = await buildAuthSessionPayload(req.user.id, preferredId);
    res.json({ success: true, data: sessionPayload });
  })
);

// POST /api/auth/switch-tenant
router.post(
  '/switch-tenant',
  authenticate,
  asyncHandler(async (req, res) => {
    const restaurantId = Number(req.body.restaurantId);
    const sessionPayload = await buildAuthSessionPayload(req.user.id, restaurantId);
    if (!sessionPayload.activeTenant || sessionPayload.activeTenant.restaurantId !== restaurantId) {
      throw new AppError('No access to selected restaurant', 403, 'TENANT_FORBIDDEN');
    }
    res.json({ success: true, data: sessionPayload });
  })
);

// PATCH /api/auth/locale
router.patch(
  '/locale',
  authenticate,
  asyncHandler(async (req, res) => {
    const locale = req.body.locale === 'hi' ? 'hi' : 'en';
    const user = await prisma.user.update({
      where: { id: req.user.id },
      data: { locale },
      select: { id: true, locale: true },
    });
    res.json({ success: true, data: user });
  })
);

export default router;
