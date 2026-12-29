import express from 'express';
import crypto from 'crypto';
import QRCode from 'qrcode';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { resolveEffectiveQrBranding } from '../../config/branding.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';
import { placeOrderTransactional } from '../orders/order.service.js';

const router = express.Router();
const qrMenuCache = new Map();
const QR_MENU_CACHE_TTL_MS = 15000;

function invalidateQrMenuCache(token) {
  qrMenuCache.delete(token);
}

function isWithinWindow(isScheduled, from, to, timezone = 'Asia/Kolkata') {
  if (!isScheduled || !from || !to) return true;
  const nowStr = new Date().toLocaleTimeString('en-GB', {
    timeZone: timezone || 'Asia/Kolkata',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  if (from <= to) return nowStr >= from && nowStr <= to;
  return nowStr >= from || nowStr <= to;
}

async function resolveQrContext(token) {
  const qr = await prisma.tableQrCode.findUnique({
    where: { token },
    include: {
      restaurant: true,
      table: {
        include: { branch: true, floor: true },
      },
    },
  });

  if (!qr || !qr.isActive) {
    throw new AppError('Invalid or expired QR code', 404, 'QR_INVALID');
  }

  if (qr.restaurant.status !== 'ACTIVE') {
    throw new AppError('This restaurant is currently unavailable', 403, 'RESTAURANT_INACTIVE');
  }

  return qr;
}

// GET /api/public/qr/:token -> Customer digital menu & active session
router.get(
  '/:token',
  asyncHandler(async (req, res) => {
    const cached = qrMenuCache.get(req.params.token);
    if (cached && cached.expiresAt > Date.now()) {
      res.set('Cache-Control', 'private, max-age=10');
      return res.json({ success: true, data: cached.data });
    }

    const qr = await resolveQrContext(req.params.token);

    const scanCountUpdate = prisma.tableQrCode.update({
      where: { id: qr.id },
      data: { scanCount: { increment: 1 } },
    });

    const branchId = qr.table.branchId;
    const restaurantId = qr.restaurantId;

    const sessionPromise = prisma.tableSession.findFirst({
      where: { tableId: qr.tableId, status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
      include: {
        orders: {
          where: { status: { not: 'CANCELLED' } },
          orderBy: { createdAt: 'desc' },
          include: { items: { include: { addons: true } } },
        },
        bills: {
          where: { status: { in: ['OPEN', 'PARTIAL', 'PAID'] } },
          include: { taxLines: true, discounts: true, payments: true },
        },
        serviceRequests: {
          where: { status: { in: ['PENDING', 'ACKNOWLEDGED'] } },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    const sessionScoresPromise = sessionPromise.then((session) =>
      session
        ? prisma.tableGameScore.findMany({
            where: { tableSessionId: session.id },
            orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
            take: 15,
          })
        : []
    );

    const [
      ,
      session,
      rawCategories,
      items,
      taxRates,
      wifiConfigs,
      gameSetting,
      sessionScores,
      rawCombos,
      branding,
    ] = await Promise.all([
      scanCountUpdate,
      sessionPromise,
      prisma.menuCategory.findMany({
        where: { restaurantId, isActive: true },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        select: {
          id: true,
          parentId: true,
          name: true,
          nameHi: true,
          slug: true,
          image: true,
          icon: true,
          sortOrder: true,
          isActive: true,
          isSpecial: true,
          isSeasonal: true,
          isScheduled: true,
          availableFrom: true,
          availableTo: true,
          branchCategories: {
            where: { branchId },
            select: { isAvailable: true, availableFrom: true, availableTo: true },
          },
        },
      }),
      prisma.menuItem.findMany({
        where: {
          restaurantId,
          isAvailable: true,
          category: { isActive: true },
        },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        select: {
          id: true,
          categoryId: true,
          subcategoryId: true,
          name: true,
          nameHi: true,
          description: true,
          dietaryType: true,
          spiceLevel: true,
          basePrice: true,
          imageUrl: true,
          prepTimeMins: true,
          isAvailable: true,
          isBestSeller: true,
          isPopular: true,
          isNewArrival: true,
          isRecommended: true,
          isChefSpecial: true,
          allergens: true,
          dietaryTags: true,
          isScheduled: true,
          availableFrom: true,
          availableTo: true,
          category: {
            select: { id: true, name: true, nameHi: true, icon: true },
          },
          subcategory: {
            select: { id: true, name: true, nameHi: true, icon: true },
          },
          stationRoutes: {
            where: { station: { branchId, isActive: true } },
            select: { station: { select: { id: true, name: true } } },
          },
          variants: {
            select: { id: true, name: true, price: true, isDefault: true },
          },
          addonLinks: {
            select: {
              addonGroup: {
                select: {
                  id: true,
                  name: true,
                  maxSelect: true,
                  options: {
                    where: { isAvailable: true },
                    select: { id: true, name: true, price: true, isAvailable: true },
                  },
                },
              },
            },
          },
          branchPrices: {
            where: { branchId },
            select: { price: true, isAvailable: true },
          },
        },
      }),
      prisma.taxRate.findMany({ where: { restaurantId, isActive: true } }),
      prisma.guestWifiConfig.findMany({ where: { restaurantId, isActive: true } }),
      prisma.tableGameSetting.findUnique({ where: { restaurantId } }),
      sessionScoresPromise,
      prisma.comboDeal.findMany({
        where: { restaurantId, isActive: true },
        orderBy: { id: 'desc' },
        include: {
          items: {
            include: {
              menuItem: {
                select: {
                  id: true,
                  name: true,
                  nameHi: true,
                  basePrice: true,
                  imageUrl: true,
                  dietaryType: true,
                  isAvailable: true,
                  variants: true,
                },
              },
            },
          },
        },
      }),
      resolveEffectiveQrBranding(restaurantId, qr.table.branch),
    ]);

    const tz = qr.table.branch.timezone || 'Asia/Kolkata';

    const categories = rawCategories
      .filter((c) => {
        const bc = c.branchCategories[0];
        return bc ? bc.isAvailable : true;
      })
      .map((c) => {
        const bc = c.branchCategories[0];
        const from = bc?.availableFrom || c.availableFrom;
        const to = bc?.availableTo || c.availableTo;
        const scheduled = Boolean(c.isScheduled || (bc?.availableFrom && bc?.availableTo));
        const { branchCategories, ...category } = c;
        return {
          ...category,
          availableFrom: from,
          availableTo: to,
          isScheduled: scheduled,
          isAvailableNow: isWithinWindow(scheduled, from, to, tz),
        };
      });

    const activeCatMap = new Map(categories.map((c) => [c.id, c]));

    const menuItems = items
      .filter((item) => {
        if (!activeCatMap.has(item.categoryId)) return false;
        if (item.subcategoryId && !activeCatMap.has(item.subcategoryId)) return false;
        const bp = item.branchPrices[0];
        return bp ? bp.isAvailable : item.isAvailable;
      })
      .map((item) => {
        const { branchPrices, ...menuItem } = item;
        const bp = branchPrices[0];
        const cat = activeCatMap.get(item.categoryId);
        const itemAvailNow = isWithinWindow(item.isScheduled, item.availableFrom, item.availableTo, tz);
        return {
          ...menuItem,
          effectivePrice: bp ? bp.price : item.basePrice,
          isAvailableNow: Boolean(cat?.isAvailableNow && itemAvailNow),
        };
      });

    const activeWifi =
      wifiConfigs.find((c) => Number(c.branchId) === Number(branchId)) ||
      wifiConfigs.find((c) => c.branchId === null) ||
      null;
    let wifiData = null;
    if (activeWifi && activeWifi.ssid) {
      const esc = (s) => String(s || '').replace(/([\\;,:"])/g, '\\$1');
      const enc = activeWifi.encryption === 'nopass' ? 'nopass' : activeWifi.encryption === 'WEP' ? 'WEP' : 'WPA';
      const wifiString = `WIFI:T:${enc};S:${esc(activeWifi.ssid)};P:${enc === 'nopass' ? '' : esc(activeWifi.password)};H:${activeWifi.isHidden ? 'true' : 'false'};;`;
      const qrDataUrl = await QRCode.toDataURL(wifiString, { width: 220, margin: 2 });
      wifiData = {
        ssid: activeWifi.ssid,
        password: activeWifi.password || '',
        encryption: activeWifi.encryption,
        isHidden: activeWifi.isHidden,
        note: activeWifi.note || '',
        wifiString,
        qrDataUrl,
      };
    }

    const dayCode = new Date()
      .toLocaleDateString('en-US', { timeZone: tz, weekday: 'short' })
      .toUpperCase();
    const combos = rawCombos.filter((c) => {
      if (Array.isArray(c.validDays) && c.validDays.length > 0 && !c.validDays.includes(dayCode)) {
        return false;
      }
      if (c.validFromTime && c.validToTime) {
        return isWithinWindow(true, c.validFromTime, c.validToTime, tz);
      }
      return true;
    });

    const responseData = {
      success: true,
      data: {
        restaurant: {
          id: qr.restaurant.id,
          name: qr.restaurant.name,
          legalBusinessName: qr.restaurant.legalBusinessName,
          businessType: qr.restaurant.businessType,
          logoUrl: branding.logoUrl || qr.restaurant.logoUrl,
          email: qr.restaurant.email,
          phone: qr.restaurant.phone,
          websiteUrl: qr.restaurant.websiteUrl,
          gstNumber: qr.table.branch.gstNumber || qr.restaurant.gstNumber,
          currency: qr.restaurant.currency,
          currencySymbol: qr.restaurant.currencySymbol,
          defaultLocale: qr.restaurant.defaultLocale,
          whiteLabelEnabled: qr.restaurant.whiteLabelEnabled,
          branding,
        },
        branch: {
          id: qr.table.branch.id,
          name: qr.table.branch.name,
          address: qr.table.branch.address,
          phone: qr.table.branch.phone,
          logoUrl: qr.table.branch.logoUrl || null,
          gstNumber: qr.table.branch.gstNumber || null,
        },
        table: {
          id: qr.table.id,
          tableNumber: qr.table.tableNumber,
          floorName: qr.table.floor.name,
          capacity: qr.table.capacity,
        },
        session,
        wifi: wifiData,
        games: {
          setting: gameSetting || {
            isEnabled: true,
            enabledGames: ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'],
            pointsPerWin: 25,
            maxPointsPerSession: 100,
            rewardCouponCode: '',
            welcomeMessage: 'Play while your meal is freshly prepared & earn loyalty points!',
          },
          leaderboard: sessionScores,
        },
        combos,
        categories,
        menuItems,
        taxRates,
      },
    };

    qrMenuCache.set(req.params.token, {
      expiresAt: Date.now() + QR_MENU_CACHE_TTL_MS,
      data: responseData.data,
    });
    res.set('Cache-Control', 'private, max-age=10');
    res.json(responseData);
  })
);

// POST /api/public/qr/:token/orders -> Customer places QR order
router.post(
  '/:token/orders',
  validateBody(
    z.object({
      customerName: z.string().optional(),
      customerPhone: z.string().optional(),
      notes: z.string().optional(),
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
    const qr = await resolveQrContext(req.params.token);

    const order = await placeOrderTransactional({
      restaurantId: qr.restaurantId,
      branchId: qr.table.branchId,
      orderType: 'QR_ORDER',
      tableId: qr.tableId,
      customerInfo: req.body.customerPhone
        ? { name: req.body.customerName || 'QR Guest', phone: req.body.customerPhone }
        : null,
      notes: req.body.notes || null,
      items: req.body.items,
    });

    invalidateQrMenuCache(req.params.token);
    res.status(201).json({ success: true, data: order });
  })
);

// POST /api/public/qr/:token/service-request -> Call waiter or request bill
router.post(
  '/:token/service-request',
  validateBody(
    z.object({
      requestType: z.enum(['CALL_WAITER', 'REQUEST_BILL', 'WATER_REFILL', 'CUTLERY', 'OTHER']),
      message: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const qr = await resolveQrContext(req.params.token);

    let session = await prisma.tableSession.findFirst({
      where: { tableId: qr.tableId, status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
    });
    if (!session) {
      session = await prisma.tableSession.create({
        data: {
          restaurantId: qr.restaurantId,
          branchId: qr.table.branchId,
          tableId: qr.tableId,
          sessionToken: crypto.randomBytes(16).toString('hex'),
        },
      });
    }

    if (req.body.requestType === 'REQUEST_BILL') {
      await prisma.tableSession.update({
        where: { id: session.id },
        data: { status: 'BILL_REQUESTED' },
      });
      emitBranchEvent(qr.restaurantId, qr.table.branchId, 'table:updated', {
        tableId: qr.tableId,
        status: 'BILL_REQUESTED',
      });
    }

    const recentCutoff = new Date(Date.now() - 15000);
    const existingRecent = await prisma.tableServiceRequest.findFirst({
      where: {
        tableSessionId: session.id,
        requestType: req.body.requestType,
        status: 'PENDING',
        createdAt: { gte: recentCutoff },
      },
      orderBy: { createdAt: 'desc' },
    });

    const request = existingRecent
      ? await prisma.tableServiceRequest.update({
          where: { id: existingRecent.id },
          data: { message: req.body.message || existingRecent.message },
          include: { table: { select: { id: true, tableNumber: true } } },
        })
      : await prisma.tableServiceRequest.create({
          data: {
            restaurantId: qr.restaurantId,
            branchId: qr.table.branchId,
            tableId: qr.tableId,
            tableSessionId: session.id,
            requestType: req.body.requestType,
            message: req.body.message || null,
          },
          include: { table: { select: { id: true, tableNumber: true } } },
        });

    emitBranchEvent(qr.restaurantId, qr.table.branchId, 'service:created', request);
    emitQrSessionEvent(session.sessionToken, 'qr:service_updated', request);
    invalidateQrMenuCache(req.params.token);
    res.status(existingRecent ? 200 : 201).json({ success: true, data: request });
  })
);

// POST /api/public/qr/:token/feedback -> Guest submits dining feedback
router.post(
  '/:token/feedback',
  validateBody(
    z.object({
      guestName: z.string().optional(),
      rating: z.number().int().min(1).max(5),
      comment: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const qr = await resolveQrContext(req.params.token);
    const fb = await prisma.customerFeedback.create({
      data: {
        restaurantId: qr.restaurantId,
        branchId: qr.table.branchId,
        guestName: req.body.guestName || `Table ${qr.table.tableNumber} Guest`,
        rating: req.body.rating,
        comment: req.body.comment || null,
        source: 'QR',
      },
    });
    res.status(201).json({ success: true, data: fb });
  })
);

// POST /api/public/qr/:token/games/score -> Record table game score & award loyalty points
router.post(
  '/:token/games/score',
  validateBody(
    z.object({
      playerName: z.string().min(1).max(80),
      playerPhone: z.string().max(30).optional().nullable(),
      gameType: z.enum(['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH']),
      score: z.number().int().min(0).max(5000),
      won: z.boolean().default(true),
    })
  ),
  asyncHandler(async (req, res) => {
    const qr = await resolveQrContext(req.params.token);
    const setting = await prisma.tableGameSetting.findUnique({
      where: { restaurantId: qr.restaurantId },
    });

    if (setting && !setting.isEnabled) {
      throw new AppError('Table games are disabled for this restaurant', 403, 'GAMES_DISABLED');
    }

    let session = await prisma.tableSession.findFirst({
      where: { tableId: qr.tableId, status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
    });
    if (!session) {
      session = await prisma.tableSession.create({
        data: {
          restaurantId: qr.restaurantId,
          branchId: qr.table.branchId,
          tableId: qr.tableId,
          sessionToken: crypto.randomBytes(16).toString('hex'),
        },
      });
    }

    const perWin = Number(setting?.pointsPerWin ?? 25);
    const maxCap = Number(setting?.maxPointsPerSession ?? 100);
    const priorSum = await prisma.tableGameScore.aggregate({
      where: { tableSessionId: session.id },
      _sum: { pointsAwarded: true },
    });
    const usedPoints = Number(priorSum._sum.pointsAwarded || 0);
    const remainingCap = Math.max(0, maxCap - usedPoints);
    const pointsAwarded = req.body.won ? Math.min(perWin, remainingCap) : 0;

    const entry = await prisma.tableGameScore.create({
      data: {
        restaurantId: qr.restaurantId,
        branchId: qr.table.branchId,
        tableId: qr.tableId,
        tableSessionId: session.id,
        playerName: req.body.playerName.trim(),
        playerPhone: req.body.playerPhone || null,
        gameType: req.body.gameType,
        score: req.body.score,
        pointsAwarded,
      },
    });

    if (req.body.playerPhone && pointsAwarded > 0) {
      await prisma.customer.upsert({
        where: { restaurantId_phone: { restaurantId: qr.restaurantId, phone: req.body.playerPhone.trim() } },
        update: { loyaltyPoints: { increment: pointsAwarded } },
        create: {
          restaurantId: qr.restaurantId,
          name: req.body.playerName.trim(),
          phone: req.body.playerPhone.trim(),
          loyaltyPoints: pointsAwarded,
        },
      });
    }

    const leaderboard = await prisma.tableGameScore.findMany({
      where: { tableSessionId: session.id },
      orderBy: [{ score: 'desc' }, { createdAt: 'desc' }],
      take: 15,
    });

    emitQrSessionEvent(session.sessionToken, 'qr:game_updated', { entry, leaderboard });

    res.status(201).json({
      success: true,
      data: {
        entry,
        pointsAwarded,
        rewardCouponCode: setting?.rewardCouponCode || null,
        remainingSessionPoints: Math.max(0, remainingCap - pointsAwarded),
        leaderboard,
      },
    });
  })
);

export default router;
