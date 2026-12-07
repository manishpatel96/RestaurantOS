import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';

const router = express.Router();
router.use(authenticate, requireTenant);

// GET /api/reports/dashboard
router.get(
  '/dashboard',
  requirePermission('reports.view', 'order.view'),
  asyncHandler(async (req, res) => {
    const { restaurantId, branchId } = req.tenant;
    const branchFilter = branchId ? { branchId } : {};

    const { from, to } = req.query;
    const dateFilter = {};
    if (from) dateFilter.gte = new Date(`${from}T00:00:00.000Z`);
    if (to) dateFilter.lte = new Date(`${to}T23:59:59.999Z`);
    const createdAtWhere = Object.keys(dateFilter).length ? { createdAt: dateFilter } : {};
    const incurredAtWhere = Object.keys(dateFilter).length ? { incurredAt: dateFilter } : {};
    const paidAtWhere = Object.keys(dateFilter).length ? { paidAt: dateFilter } : {};

    const [
      orders,
      paidBills,
      tables,
      lowStockRaw,
      expenses,
      cancelledOrders,
      branches,
      payments,
      orderItems,
    ] = await Promise.all([
      prisma.order.findMany({
        where: { restaurantId, ...branchFilter, ...createdAtWhere },
        orderBy: { createdAt: 'desc' },
        take: 100,
        include: {
          table: { select: { tableNumber: true } },
          waiter: { select: { id: true, fullName: true } },
        },
      }),
      prisma.bill.findMany({
        where: { restaurantId, ...branchFilter, ...createdAtWhere, status: { in: ['PAID', 'PARTIAL'] } },
        include: { taxLines: true },
        orderBy: { createdAt: 'asc' },
      }),
      branchId
        ? prisma.diningTable.findMany({ where: { restaurantId, branchId } })
        : prisma.diningTable.findMany({ where: { restaurantId } }),
      branchId
        ? prisma.branchInventory.findMany({
            where: { restaurantId, branchId },
            include: { ingredient: { include: { unit: true } } },
          })
        : [],
      prisma.expense.findMany({
        where: { restaurantId, ...branchFilter, ...incurredAtWhere },
        orderBy: { incurredAt: 'desc' },
      }),
      prisma.order.findMany({
        where: { restaurantId, ...branchFilter, ...createdAtWhere, status: 'CANCELLED' },
        orderBy: { cancelledAt: 'desc' },
        take: 30,
      }),
      prisma.branch.findMany({
        where: { restaurantId },
        include: {
          bills: { where: { ...createdAtWhere, status: { in: ['PAID', 'PARTIAL'] } } },
          orders: { where: { ...createdAtWhere, status: { not: 'CANCELLED' } } },
        },
      }),
      prisma.payment.findMany({
        where: { restaurantId, ...branchFilter, ...paidAtWhere, status: 'COMPLETED' },
      }),
      prisma.orderItem.findMany({
        where: {
          order: { restaurantId, ...branchFilter, ...createdAtWhere, status: { not: 'CANCELLED' } },
        },
      }),
    ]);

    const inventoryValuation = lowStockRaw.reduce(
      (s, inv) => s + Number(inv.currentStock) * Number(inv.ingredient.costPerUnit),
      0
    );

    const totalSales = paidBills.reduce((s, b) => s + Number(b.paidAmount), 0);
    const totalTax = paidBills.reduce((s, b) => s + Number(b.taxTotal), 0);
    const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
    const netProfit = totalSales - totalExpenses;

    const activeOrdersCount = orders.filter((o) =>
      ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'].includes(o.status)
    ).length;

    const occupiedTables = tables.filter((t) => t.status === 'OCCUPIED').length;
    const lowStockCount = lowStockRaw.filter(
      (inv) => Number(inv.currentStock) <= Number(inv.ingredient.minStock)
    ).length;

    // Daily sales grouping
    const dailyMap = new Map();
    for (const b of paidBills) {
      const day = b.createdAt.toISOString().slice(0, 10);
      dailyMap.set(day, (dailyMap.get(day) || 0) + Number(b.paidAmount));
    }
    const salesTrend = Array.from(dailyMap.entries()).map(([date, revenue]) => ({
      date,
      revenue: Number(revenue.toFixed(2)),
    }));

    // Best-selling items
    const itemPerf = new Map();
    for (const oi of orderItems) {
      const prev = itemPerf.get(oi.itemName) || { name: oi.itemName, quantity: 0, revenue: 0 };
      prev.quantity += oi.quantity;
      prev.revenue += Number(oi.totalPrice);
      itemPerf.set(oi.itemName, prev);
    }
    const topItems = Array.from(itemPerf.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    // Payment methods breakdown
    const payMap = new Map();
    for (const p of payments) {
      payMap.set(p.method, (payMap.get(p.method) || 0) + Number(p.amount));
    }
    const paymentMethods = Array.from(payMap.entries()).map(([method, amount]) => ({
      method,
      amount: Number(amount.toFixed(2)),
    }));

    // GST breakdown
    const gstMap = new Map();
    for (const b of paidBills) {
      for (const t of b.taxLines) {
        gstMap.set(t.taxName, (gstMap.get(t.taxName) || 0) + Number(t.taxAmount));
      }
    }
    const gstSummary = Array.from(gstMap.entries()).map(([taxName, amount]) => ({
      taxName,
      amount: Number(amount.toFixed(2)),
    }));

    // Branch-wise comparison
    const branchComparison = branches.map((br) => ({
      branchId: br.id,
      branchName: br.name,
      ordersCount: br.orders.length,
      revenue: Number(br.bills.reduce((s, b) => s + Number(b.paidAmount), 0).toFixed(2)),
    }));

    // Staff performance
    const staffMap = new Map();
    for (const o of orders) {
      if (o.waiter && o.status !== 'CANCELLED') {
        const prev = staffMap.get(o.waiter.id) || {
          staffId: o.waiter.id,
          name: o.waiter.fullName,
          ordersHandled: 0,
          salesValue: 0,
        };
        prev.ordersHandled += 1;
        prev.salesValue += Number(o.subtotal);
        staffMap.set(o.waiter.id, prev);
      }
    }

    res.json({
      success: true,
      data: {
        kpis: {
          totalSales: Number(totalSales.toFixed(2)),
          totalTax: Number(totalTax.toFixed(2)),
          totalExpenses: Number(totalExpenses.toFixed(2)),
          netProfit: Number(netProfit.toFixed(2)),
          activeOrdersCount,
          totalOrdersCount: orders.length,
          occupiedTables,
          totalTables: tables.length,
          lowStockCount,
          inventoryValuation: Number(inventoryValuation.toFixed(2)),
        },
        salesTrend,
        topItems,
        paymentMethods,
        gstSummary,
        branchComparison,
        staffPerformance: Array.from(staffMap.values()),
        cancelledOrders,
        recentOrders: orders.slice(0, 10),
        expenses: expenses.slice(0, 20),
      },
    });
  })
);

// Expenses CRUD
router.get(
  '/expenses',
  requireBranch,
  requirePermission('reports.view', 'expense.manage'),
  asyncHandler(async (req, res) => {
    const expenses = await prisma.expense.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      orderBy: { incurredAt: 'desc' },
    });
    res.json({ success: true, data: expenses });
  })
);

router.post(
  '/expenses',
  requireBranch,
  requirePermission('expense.manage'),
  validateBody(
    z.object({
      category: z.string().min(2),
      title: z.string().min(2),
      amount: z.number().positive(),
      notes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const expense = await prisma.expense.create({
      data: {
        ...req.body,
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
    });
    res.status(201).json({ success: true, data: expense });
  })
);

// GET /api/reports/prep-analytics -> Preparation Time, Station SLA, Delayed Orders & Peak-Hour Kitchen Analysis
router.get(
  '/prep-analytics',
  requireBranch,
  requirePermission('reports.view', 'kitchen.view'),
  asyncHandler(async (req, res) => {
    const days = Math.min(90, Math.max(1, Number(req.query.days || 14)));
    const since = new Date();
    since.setDate(since.getDate() - days);

    const tickets = await prisma.kitchenTicket.findMany({
      where: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        createdAt: { gte: since },
        status: { not: 'CANCELLED' },
      },
      orderBy: { createdAt: 'desc' },
      include: {
        station: { select: { id: true, name: true, code: true, color: true } },
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderType: true,
            status: true,
            createdAt: true,
            estimatedPrepMins: true,
            table: { select: { tableNumber: true } },
          },
        },
        items: {
          include: {
            orderItem: {
              select: {
                id: true,
                menuItemId: true,
                itemName: true,
                quantity: true,
                menuItem: { select: { prepTimeMins: true } },
              },
            },
          },
        },
      },
    });

    const completedTickets = [];
    let activeInKitchenCount = 0;
    const stationMap = new Map();
    const itemMap = new Map();
    const delayedOrders = [];
    const hourBuckets = Array.from({ length: 24 }, (_, h) => ({
      hour: h,
      hourLabel: `${String(h).padStart(2, '0')}:00`,
      ordersCount: 0,
      prepMinsSum: 0,
      completedCount: 0,
    }));

    for (const tk of tickets) {
      const hour = new Date(tk.createdAt).getHours();
      hourBuckets[hour].ordersCount += 1;

      const targetMins = tk.items.reduce(
        (m, it) => Math.max(m, Number(it.orderItem?.menuItem?.prepTimeMins || 15)),
        Number(tk.order?.estimatedPrepMins || 15)
      );

      const startRef = tk.startedAt ? new Date(tk.startedAt) : new Date(tk.createdAt);
      const isDone = tk.status === 'READY' || tk.status === 'SERVED';
      const endRef = tk.readyAt ? new Date(tk.readyAt) : isDone ? new Date(tk.updatedAt) : null;

      if (!isDone) {
        activeInKitchenCount += 1;
      }

      const stationId = tk.station?.id || 0;
      if (!stationMap.has(stationId)) {
        stationMap.set(stationId, {
          stationId,
          code: tk.station?.code || 'MAIN',
          name: tk.station?.name || 'Main Kitchen',
          color: tk.station?.color || '#f97316',
          ticketCount: 0,
          completedCount: 0,
          totalActualMins: 0,
          delayedCount: 0,
        });
      }
      const stAgg = stationMap.get(stationId);
      stAgg.ticketCount += 1;

      if (endRef) {
        const actualMins = Math.max(1, Math.round((endRef.getTime() - startRef.getTime()) / 60000));
        const isDelayed = actualMins > targetMins + 3;
        completedTickets.push({ actualMins, targetMins, isDelayed });

        stAgg.completedCount += 1;
        stAgg.totalActualMins += actualMins;
        if (isDelayed) stAgg.delayedCount += 1;

        hourBuckets[hour].completedCount += 1;
        hourBuckets[hour].prepMinsSum += actualMins;

        if (isDelayed) {
          delayedOrders.push({
            ticketId: tk.id,
            ticketNumber: tk.ticketNumber,
            orderNumber: tk.order?.orderNumber || 'POS',
            tableNumber: tk.order?.table?.tableNumber || tk.order?.orderType || 'Takeaway',
            stationName: stAgg.name,
            actualMins,
            targetMins,
            delayMins: actualMins - targetMins,
            createdAt: tk.createdAt,
          });
        }

        for (const tItem of tk.items) {
          const oi = tItem.orderItem;
          if (!oi) continue;
          const mId = oi.menuItemId;
          if (!itemMap.has(mId)) {
            itemMap.set(mId, {
              menuItemId: mId,
              name: oi.itemName,
              targetMins: Number(oi.menuItem?.prepTimeMins || 15),
              orderCount: 0,
              totalActualMins: 0,
              delayedCount: 0,
            });
          }
          const im = itemMap.get(mId);
          im.orderCount += Number(oi.quantity || 1);
          im.totalActualMins += actualMins;
          if (actualMins > im.targetMins + 3) im.delayedCount += 1;
        }
      }
    }

    const avgPrepMins = completedTickets.length
      ? Number(
          (completedTickets.reduce((s, t) => s + t.actualMins, 0) / completedTickets.length).toFixed(1)
        )
      : 0;
    const targetAvgMins = completedTickets.length
      ? Number(
          (completedTickets.reduce((s, t) => s + t.targetMins, 0) / completedTickets.length).toFixed(1)
        )
      : 15;
    const delayedCount = completedTickets.filter((t) => t.isDelayed).length;
    const onTimeRatePct = completedTickets.length
      ? Math.round(((completedTickets.length - delayedCount) / completedTickets.length) * 100)
      : 100;

    const stationPerformance = Array.from(stationMap.values()).map((s) => ({
      ...s,
      avgPrepMins: s.completedCount ? Number((s.totalActualMins / s.completedCount).toFixed(1)) : 0,
      onTimeRatePct: s.completedCount
        ? Math.round(((s.completedCount - s.delayedCount) / s.completedCount) * 100)
        : 100,
    }));

    const itemWisePrep = Array.from(itemMap.values())
      .map((i) => ({
        ...i,
        avgActualMins: i.orderCount ? Number((i.totalActualMins / i.orderCount).toFixed(1)) : i.targetMins,
      }))
      .sort((a, b) => b.avgActualMins - a.avgActualMins)
      .slice(0, 20);

    const peakHours = hourBuckets
      .filter((h) => h.ordersCount > 0 || (h.hour >= 9 && h.hour <= 23))
      .map((h) => ({
        hourLabel: h.hourLabel,
        ordersCount: h.ordersCount,
        avgPrepMins: h.completedCount ? Number((h.prepMinsSum / h.completedCount).toFixed(1)) : 0,
      }));

    res.json({
      success: true,
      data: {
        summary: {
          avgPrepMins,
          targetAvgMins,
          onTimeRatePct,
          totalTickets: tickets.length,
          completedCount: completedTickets.length,
          delayedCount,
          activeInKitchenCount,
        },
        stationPerformance,
        itemWisePrep,
        delayedOrders: delayedOrders.slice(0, 25),
        peakHours,
      },
    });
  })
);

export default router;
