import { prisma } from '../config/prisma.js';

export async function recordAudit({ restaurantId = null, userId = null, action, entityType, entityId = null, details = null, ipAddress = null }) {
  try {
    await prisma.auditLog.create({
      data: {
        restaurantId,
        userId,
        action,
        entityType,
        entityId: entityId != null ? String(entityId) : null,
        details: details || undefined,
        ipAddress,
      },
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
}
