import { prisma } from '../config/prisma.js';
import { PLATFORM_PERMISSIONS } from '../config/platformPermissions.js';
import { ensurePlatformRbacSeeded } from '../config/platformBootstrap.js';
import { AppError } from '../utils/errors.js';
import { verifyAccessToken } from '../utils/tokens.js';

export async function authenticate(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7);
    let payload;
    try {
      payload = verifyAccessToken(token);
    } catch {
      throw new AppError('Invalid or expired access token', 401, 'TOKEN_EXPIRED');
    }

    const user = await prisma.user.findUnique({
      where: { id: payload.userId },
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

    if (!user || !user.isActive) {
      throw new AppError('Account is inactive or not found', 401, 'UNAUTHORIZED');
    }

    req.user = user;
    req.tokenPayload = payload;
    next();
  } catch (err) {
    next(err);
  }
}

export async function resolvePlatformContext(user) {
  await ensurePlatformRbacSeeded();

  const membership = await prisma.platformStaffMembership.findUnique({
    where: { userId: user.id },
    include: {
      role: {
        include: {
          rolePermissions: {
            include: { permission: true },
          },
        },
      },
    },
  });

  if (membership) {
    if (!membership.isActive) return null;
    if (membership.accessExpiresAt && new Date(membership.accessExpiresAt) < new Date()) {
      return null;
    }
    return {
      isSuperAdmin: Boolean(user.isSuperAdmin || membership.role.code === 'SUPER_ADMIN'),
      roleCode: membership.role.code,
      roleName: membership.role.name,
      department: membership.department || 'Platform Operations',
      mfaRequired: membership.mfaRequired,
      mfaEnabled: membership.mfaEnabled,
      permissions:
        user.isSuperAdmin || membership.role.code === 'SUPER_ADMIN'
          ? PLATFORM_PERMISSIONS.map((p) => p.code)
          : membership.role.rolePermissions.map((rp) => rp.permission.code),
    };
  }

  if (user.isSuperAdmin) {
    return {
      isSuperAdmin: true,
      roleCode: 'SUPER_ADMIN',
      roleName: 'Platform Super Admin',
      department: 'Executive Platform Control',
      mfaRequired: false,
      mfaEnabled: false,
      permissions: PLATFORM_PERMISSIONS.map((p) => p.code),
    };
  }

  return null;
}

export async function requireSuperAdmin(req, _res, next) {
  try {
    if (!req.user) throw new AppError('Authentication required', 401, 'UNAUTHORIZED');
    const platformCtx = await resolvePlatformContext(req.user);
    if (!platformCtx) {
      throw new AppError('Platform Super Admin access required', 403, 'FORBIDDEN');
    }
    req.platform = platformCtx;
    return next();
  } catch (err) {
    return next(err);
  }
}

export function requirePlatformPermission(...requiredPerms) {
  return (req, _res, next) => {
    if (!req.platform) {
      return next(new AppError('Platform context missing', 403, 'FORBIDDEN'));
    }
    if (req.platform.isSuperAdmin || req.platform.roleCode === 'SUPER_ADMIN') {
      return next();
    }
    const hasPerm = requiredPerms.some((p) => req.platform.permissions.includes(p));
    if (!hasPerm) {
      return next(
        new AppError(
          `Platform permission denied. Required: ${requiredPerms.join(' or ')}`,
          403,
          'PLATFORM_PERMISSION_DENIED'
        )
      );
    }
    return next();
  };
}

export async function requireTenant(req, _res, next) {
  try {
    const headerRestaurantId = req.headers['x-restaurant-id'];
    const restaurantId = Number(headerRestaurantId || req.tokenPayload?.restaurantId);

    if (!restaurantId || Number.isNaN(restaurantId)) {
      throw new AppError('Tenant context (X-Restaurant-Id) is required', 400, 'TENANT_REQUIRED');
    }

    const restaurant = await prisma.restaurant.findUnique({
      where: { id: restaurantId },
    });

    if (!restaurant) {
      throw new AppError('Restaurant tenant not found', 404, 'TENANT_NOT_FOUND');
    }

    // Controlled Platform Support Impersonation check
    const supportSessionHeader = req.headers['x-support-session-id'];
    if (supportSessionHeader) {
      const sessionId = Number(supportSessionHeader);
      const supportSession = await prisma.platformSupportSession.findFirst({
        where: {
          id: sessionId,
          platformUserId: req.user.id,
          restaurantId,
          status: 'ACTIVE',
          expiresAt: { gt: new Date() },
        },
      });
      if (!supportSession) {
        throw new AppError('Support impersonation session invalid or expired', 403, 'SUPPORT_SESSION_INVALID');
      }
      if (supportSession.mode === 'READ_ONLY' && req.method !== 'GET') {
        throw new AppError('Support session is read-only; write actions are blocked', 403, 'SUPPORT_READ_ONLY');
      }

      const headerBranchId = req.headers['x-branch-id'];
      const activeBranch = headerBranchId
        ? await prisma.branch.findFirst({ where: { id: Number(headerBranchId), restaurantId, isActive: true } })
        : await prisma.branch.findFirst({
            where: { restaurantId, isActive: true },
            orderBy: [{ isMain: 'desc' }, { id: 'asc' }],
          });

      const readOnlyPerms = [
        'restaurant.view', 'branch.view', 'staff.view',
        'table.view', 'menu.view', 'order.view',
        'kitchen.view', 'billing.view', 'inventory.view',
        'customer.view', 'reports.view',
      ];
      req.tenant = {
        restaurantId,
        branchId: activeBranch?.id || null,
        restaurant,
        branch: activeBranch,
        role: supportSession.mode === 'FULL' ? 'RESTAURANT_ADMIN' : 'SUPPORT_VIEWER',
        roleName: `Support Session (${supportSession.mode})`,
        permissions: readOnlyPerms,
        assignedBranchIds: null,
        isSupportSession: true,
        supportSessionId: supportSession.id,
      };
      return next();
    }

    if (restaurant.status === 'SUSPENDED' || restaurant.status === 'EXPIRED') {
      throw new AppError(`Restaurant account is ${restaurant.status.toLowerCase()}`, 403, 'TENANT_INACTIVE');
    }

    // Verify membership strictly in DB (Multi-tenant boundary)
    const membership = await prisma.restaurantMembership.findUnique({
      where: {
        restaurantId_userId: {
          restaurantId,
          userId: req.user.id,
        },
      },
      include: {
        role: {
          include: {
            rolePermissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    if (!membership || !membership.isActive) {
      throw new AppError('You do not have access to this restaurant tenant', 403, 'TENANT_FORBIDDEN');
    }

    const permissions = membership.role.rolePermissions.map((rp) => rp.permission.code);
    const roleCode = membership.role.code;

    // Resolve and verify branch access within THIS restaurant
    const headerBranchId = req.headers['x-branch-id'];
    let branchId = headerBranchId ? Number(headerBranchId) : null;

    const userBranchAssignments = await prisma.branchUserAssignment.findMany({
      where: { restaurantId, userId: req.user.id },
      include: { branch: true },
    });

    const isOwnerOrAdmin = roleCode === 'RESTAURANT_OWNER' || roleCode === 'RESTAURANT_ADMIN';

    let activeBranch = null;
    if (branchId) {
      activeBranch = await prisma.branch.findFirst({
        where: { id: branchId, restaurantId, isActive: true },
      });
      if (!activeBranch) {
        throw new AppError('Branch not found in this restaurant', 404, 'BRANCH_NOT_FOUND');
      }
      if (!isOwnerOrAdmin) {
        const assigned = userBranchAssignments.some((a) => a.branchId === branchId);
        if (!assigned) {
          throw new AppError('You are not assigned to this branch', 403, 'BRANCH_FORBIDDEN');
        }
      }
    } else {
      if (userBranchAssignments.length > 0) {
        const def = userBranchAssignments.find((a) => a.isDefault) || userBranchAssignments[0];
        activeBranch = def.branch;
      } else if (isOwnerOrAdmin) {
        activeBranch = await prisma.branch.findFirst({
          where: { restaurantId, isActive: true },
          orderBy: [{ isMain: 'desc' }, { id: 'asc' }],
        });
      }
    }

    req.tenant = {
      restaurantId,
      branchId: activeBranch?.id || null,
      restaurant,
      branch: activeBranch,
      role: roleCode,
      roleName: membership.role.name,
      permissions,
      assignedBranchIds: isOwnerOrAdmin
        ? null
        : userBranchAssignments.map((a) => a.branchId),
    };

    next();
  } catch (err) {
    next(err);
  }
}

export function requirePermission(...requiredPerms) {
  return (req, _res, next) => {
    if (!req.tenant) {
      return next(new AppError('Tenant context missing', 403, 'FORBIDDEN'));
    }
    if (req.tenant.role === 'RESTAURANT_OWNER' || req.tenant.role === 'RESTAURANT_ADMIN') {
      return next();
    }
    const hasPerm = requiredPerms.some((p) => req.tenant.permissions.includes(p));
    if (!hasPerm) {
      return next(
        new AppError(
          `Permission denied. Required: ${requiredPerms.join(' or ')}`,
          403,
          'PERMISSION_DENIED'
        )
      );
    }
    return next();
  };
}

export function requireBranch(req, _res, next) {
  if (!req.tenant?.branchId) {
    return next(new AppError('Active branch selection (X-Branch-Id) is required', 400, 'BRANCH_REQUIRED'));
  }
  return next();
}
