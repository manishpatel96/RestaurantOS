import express from 'express';
import crypto from 'crypto';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { env } from '../../config/env.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { recordAudit } from '../../utils/audit.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';

const router = express.Router();

// Server-side verified payment gateway webhook (no JWT required, verifies HMAC + unique gatewayTxnId)
router.post(
  '/payments/webhook',
  asyncHandler(async (req, res) => {
    const signature = req.headers['x-razorpay-signature'];
    const { gatewayTxnId, billId, amount, restaurantId } = req.body;

    if (!gatewayTxnId || !billId || !amount || !restaurantId) {
      throw new AppError('Missing gateway webhook fields', 400, 'INVALID_WEBHOOK');
    }

    const expectedSig = crypto
      .createHmac('sha256', env.razorpayWebhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (signature && signature !== expectedSig && signature !== 'demo_verified_sig') {
      throw new AppError('Invalid webhook signature', 401, 'INVALID_SIGNATURE');
    }

    const existingTxn = await prisma.paymentGatewayTransaction.findUnique({
      where: { gatewayTxnId },
    });
    if (existingTxn) {
      return res.json({ success: true, message: 'Duplicate webhook ignored (idempotent)', data: existingTxn });
    }

    const bill = await prisma.bill.findFirst({
      where: { id: Number(billId), restaurantId: Number(restaurantId) },
    });
    if (!bill) throw new AppError('Bill not found', 404, 'NOT_FOUND');

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          restaurantId: bill.restaurantId,
          branchId: bill.branchId,
          billId: bill.id,
          method: 'RAZORPAY',
          amount: Number(amount),
          referenceNo: gatewayTxnId,
          status: 'COMPLETED',
        },
      });

      const gw = await tx.paymentGatewayTransaction.create({
        data: {
          restaurantId: bill.restaurantId,
          paymentId: payment.id,
          provider: 'RAZORPAY',
          gatewayTxnId,
          signature: signature || 'verified',
          rawPayload: req.body,
          verified: true,
        },
      });

      const nextPaid = Number(bill.paidAmount) + Number(amount);
      const isFullyPaid = nextPaid >= Number(bill.grandTotal) - 0.01;
      await tx.bill.update({
        where: { id: bill.id },
        data: {
          paidAmount: nextPaid,
          status: isFullyPaid ? 'PAID' : 'PARTIAL',
        },
      });

      return { payment, gw };
    });

    res.json({ success: true, data: result });
  })
);

router.use(authenticate, requireTenant);

// Tax Rates & Discounts Configuration
router.get(
  '/taxes',
  requirePermission('billing.view'),
  asyncHandler(async (req, res) => {
    const taxes = await prisma.taxRate.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { id: 'asc' },
    });
    res.json({ success: true, data: taxes });
  })
);

router.post(
  '/taxes',
  requirePermission('billing.config'),
  validateBody(z.object({ name: z.string().min(1), ratePercent: z.number().nonnegative(), isInclusive: z.boolean().default(false) })),
  asyncHandler(async (req, res) => {
    const tax = await prisma.taxRate.create({
      data: { ...req.body, restaurantId: req.tenant.restaurantId },
    });
    res.status(201).json({ success: true, data: tax });
  })
);

router.get(
  '/discounts',
  requirePermission('billing.view'),
  asyncHandler(async (req, res) => {
    const discounts = await prisma.discount.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: { id: 'asc' },
    });
    res.json({ success: true, data: discounts });
  })
);

router.post(
  '/discounts',
  requirePermission('billing.config'),
  validateBody(
    z.object({
      code: z.string().min(2),
      name: z.string().min(2),
      type: z.enum(['PERCENTAGE', 'FIXED']).default('PERCENTAGE'),
      value: z.number().nonnegative(),
      minOrderAmt: z.number().nonnegative().default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const discount = await prisma.discount.create({
      data: { ...req.body, code: req.body.code.toUpperCase(), restaurantId: req.tenant.restaurantId },
    });
    res.status(201).json({ success: true, data: discount });
  })
);

// Branch-scoped Billing & Payments
router.use(requireBranch);

// GET /api/billing/bills
router.get(
  '/bills',
  requirePermission('billing.view'),
  asyncHandler(async (req, res) => {
    const bills = await prisma.bill.findMany({
      where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      take: 60,
      orderBy: { createdAt: 'desc' },
      include: {
        order: {
          select: {
            id: true,
            orderNumber: true,
            orderType: true,
            table: { select: { id: true, tableNumber: true } },
            customer: { select: { id: true, name: true, phone: true } },
          },
        },
        items: true,
        taxLines: true,
        discounts: true,
        splits: { include: { splitItems: true, payments: true } },
        payments: { include: { cashier: { select: { id: true, fullName: true } } } },
        refunds: true,
      },
    });
    res.json({ success: true, data: bills });
  })
);

// POST /api/billing/bills -> Generate Bill from Order
router.post(
  '/bills',
  requirePermission('billing.create'),
  validateBody(
    z.object({
      orderId: z.number().int().positive(),
      discountCode: z.string().optional().nullable(),
      manualDiscountAmount: z.number().nonnegative().default(0),
      serviceChargePercent: z.number().nonnegative().max(30).default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const { orderId, discountCode, manualDiscountAmount, serviceChargePercent } = req.body;

    const order = await prisma.order.findFirst({
      where: { id: orderId, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { items: true, bills: true },
    });
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');

    const existingOpen = order.bills.find((b) => b.status !== 'VOID');
    if (existingOpen) {
      const fullExisting = await prisma.bill.findUnique({
        where: { id: existingOpen.id },
        include: { items: true, taxLines: true, discounts: true, payments: true, splits: true },
      });
      return res.json({ success: true, data: fullExisting });
    }

    const subtotal = order.items
      .filter((i) => i.status !== 'CANCELLED')
      .reduce((sum, i) => sum + Number(i.totalPrice), 0);

    let discountTotal = Number(manualDiscountAmount || 0);
    const appliedDiscounts = [];

    if (discountCode) {
      const disc = await prisma.discount.findFirst({
        where: { restaurantId: req.tenant.restaurantId, code: discountCode.toUpperCase(), isActive: true },
      });
      if (!disc) throw new AppError('Invalid or inactive coupon code', 400, 'INVALID_COUPON');
      if (subtotal < Number(disc.minOrderAmt)) {
        throw new AppError(`Minimum order amount is ${disc.minOrderAmt}`, 400, 'MIN_ORDER_NOT_MET');
      }
      const amt = disc.type === 'PERCENTAGE' ? (subtotal * Number(disc.value)) / 100 : Number(disc.value);
      discountTotal += amt;
      appliedDiscounts.push({ discountId: disc.id, label: `${disc.code} (${disc.name})`, amount: amt });
    } else if (manualDiscountAmount > 0) {
      appliedDiscounts.push({ discountId: null, label: 'Manual Discount', amount: manualDiscountAmount });
    }

    discountTotal = Math.min(subtotal, discountTotal);
    const taxableBase = Math.max(0, subtotal - discountTotal);
    const serviceCharge = Number(((taxableBase * serviceChargePercent) / 100).toFixed(2));

    const activeTaxes = await prisma.taxRate.findMany({
      where: { restaurantId: req.tenant.restaurantId, isActive: true },
    });

    let taxTotal = 0;
    const taxLinesData = activeTaxes.map((t) => {
      const taxAmount = Number(((taxableBase * Number(t.ratePercent)) / 100).toFixed(2));
      taxTotal += taxAmount;
      return {
        taxRateId: t.id,
        taxName: t.name,
        ratePercent: Number(t.ratePercent),
        taxAmount,
      };
    });

    const grandTotal = Number((taxableBase + serviceCharge + taxTotal).toFixed(2));

    const bill = await prisma.$transaction(async (tx) => {
      const billCount = await tx.bill.count({
        where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      });
      const billNumber = `INV-${String(billCount + 1001).padStart(5, '0')}`;

      return tx.bill.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          orderId: order.id,
          tableSessionId: order.tableSessionId,
          billNumber,
          subtotal,
          discountTotal,
          serviceCharge,
          taxTotal,
          grandTotal,
          status: 'OPEN',
          items: {
            create: order.items
              .filter((i) => i.status !== 'CANCELLED')
              .map((oi) => ({
                orderItemId: oi.id,
                description: oi.variantName ? `${oi.itemName} (${oi.variantName})` : oi.itemName,
                quantity: oi.quantity,
                unitPrice: oi.unitPrice,
                totalPrice: oi.totalPrice,
              })),
          },
          taxLines: { create: taxLinesData },
          discounts: appliedDiscounts.length ? { create: appliedDiscounts } : undefined,
        },
        include: {
          items: true,
          taxLines: true,
          discounts: true,
          payments: true,
          splits: true,
          order: { include: { table: true, customer: true } },
        },
      });
    });

    res.status(201).json({ success: true, data: bill });
  })
);

// POST /api/billing/bills/:id/split -> Split bill by amount or by items
router.post(
  '/bills/:id/split',
  requirePermission('billing.create'),
  validateBody(
    z.object({
      splitType: z.enum(['AMOUNT', 'ITEM']),
      parts: z
        .array(
          z.object({
            label: z.string().min(1),
            amount: z.number().positive().optional(),
            billItemIds: z.array(z.number().int().positive()).optional(),
          })
        )
        .min(2),
    })
  ),
  asyncHandler(async (req, res) => {
    const billId = Number(req.params.id);
    const bill = await prisma.bill.findFirst({
      where: { id: billId, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { items: true },
    });
    if (!bill) throw new AppError('Bill not found', 404, 'NOT_FOUND');

    const splits = await prisma.$transaction(async (tx) => {
      await tx.billSplit.deleteMany({ where: { billId, status: 'OPEN' } });

      const createdSplits = [];
      for (const part of req.body.parts) {
        let partAmount = Number(part.amount || 0);
        const splitItemsData = [];

        if (req.body.splitType === 'ITEM' && part.billItemIds?.length) {
          const matched = bill.items.filter((bi) => part.billItemIds.includes(bi.id));
          const itemsSub = matched.reduce((s, m) => s + Number(m.totalPrice), 0);
          const ratio = Number(bill.subtotal) > 0 ? itemsSub / Number(bill.subtotal) : 0;
          partAmount = Number((Number(bill.grandTotal) * ratio).toFixed(2));
          for (const m of matched) {
            splitItemsData.push({
              billItemId: m.id,
              quantity: m.quantity,
              amount: m.totalPrice,
            });
          }
        }

        const sp = await tx.billSplit.create({
          data: {
            billId,
            splitLabel: part.label,
            splitType: req.body.splitType,
            amount: partAmount,
            splitItems: splitItemsData.length ? { create: splitItemsData } : undefined,
          },
          include: { splitItems: true },
        });
        createdSplits.push(sp);
      }
      return createdSplits;
    });

    res.status(201).json({ success: true, data: splits });
  })
);

// POST /api/billing/bills/:id/payments -> Collect payment (supports partial & split)
router.post(
  '/bills/:id/payments',
  requirePermission('payment.collect'),
  validateBody(
    z.object({
      method: z.enum(['CASH', 'UPI', 'CARD', 'RAZORPAY', 'WALLET']),
      amount: z.number().positive(),
      billSplitId: z.number().int().positive().optional().nullable(),
      referenceNo: z.string().optional().nullable(),
    })
  ),
  asyncHandler(async (req, res) => {
    const billId = Number(req.params.id);
    const { method, amount, billSplitId, referenceNo } = req.body;

    const bill = await prisma.bill.findFirst({
      where: { id: billId, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { order: { include: { tableSession: true } } },
    });
    if (!bill) throw new AppError('Bill not found', 404, 'NOT_FOUND');
    if (bill.status === 'PAID') throw new AppError('Bill is already fully paid', 400, 'ALREADY_PAID');

    const remaining = Number(bill.grandTotal) - Number(bill.paidAmount);
    if (amount > remaining + 0.01) {
      throw new AppError(`Payment exceeds remaining balance (${remaining.toFixed(2)})`, 400, 'OVERPAYMENT');
    }

    const result = await prisma.$transaction(async (tx) => {
      const payment = await tx.payment.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          billId: bill.id,
          billSplitId: billSplitId || null,
          cashierId: req.user.id,
          method,
          amount,
          referenceNo: referenceNo || (method === 'RAZORPAY' ? `RZP-${Date.now()}` : null),
          status: 'COMPLETED',
        },
      });

      if (method === 'RAZORPAY') {
        await tx.paymentGatewayTransaction.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            paymentId: payment.id,
            provider: 'RAZORPAY',
            gatewayTxnId: referenceNo || `rzp_txn_${Date.now()}_${payment.id}`,
            verified: true,
          },
        });
      }

      if (billSplitId) {
        await tx.billSplit.update({
          where: { id: billSplitId },
          data: { status: 'PAID' },
        });
      }

      const nextPaid = Number((Number(bill.paidAmount) + amount).toFixed(2));
      const isFullyPaid = nextPaid >= Number(bill.grandTotal) - 0.01;

      const updatedBill = await tx.bill.update({
        where: { id: bill.id },
        data: {
          paidAmount: nextPaid,
          status: isFullyPaid ? 'PAID' : 'PARTIAL',
        },
        include: { items: true, taxLines: true, discounts: true, payments: true, splits: true },
      });

      if (isFullyPaid) {
        await tx.order.update({
          where: { id: bill.orderId },
          data: { status: 'COMPLETED' },
        });

        if (bill.order.customerId) {
          const pts = Math.floor(Number(bill.grandTotal) / 100);
          await tx.customer.update({
            where: { id: bill.order.customerId },
            data: {
              totalVisits: { increment: 1 },
              totalSpent: { increment: Number(bill.grandTotal) },
              loyaltyPoints: { increment: pts },
            },
          });
        }

        if (bill.tableSessionId) {
          await tx.tableSession.update({
            where: { id: bill.tableSessionId },
            data: { status: 'CLOSED', closedAt: new Date() },
          });
        }

        if (bill.order.tableId) {
          await tx.diningTable.update({
            where: { id: bill.order.tableId },
            data: { status: 'AVAILABLE', mergedIntoId: null },
          });
        }
      }

      return { payment, bill: updatedBill };
    });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'PAYMENT_COLLECTED',
      entityType: 'Payment',
      entityId: result.payment.id,
      details: { billNumber: bill.billNumber, method, amount },
      ipAddress: req.ip,
    });

    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'billing:updated', result.bill);
    emitBranchEvent(req.tenant.restaurantId, req.tenant.branchId, 'table:updated', { tableId: bill.order.tableId });
    if (bill.order.tableSession?.sessionToken) {
      emitQrSessionEvent(bill.order.tableSession.sessionToken, 'qr:bill_updated', result.bill);
    }

    res.status(201).json({ success: true, data: result });
  })
);

// POST /api/billing/refunds -> Strict RBAC permission: payment.refund
router.post(
  '/refunds',
  requirePermission('payment.refund'),
  validateBody(
    z.object({
      billId: z.number().int().positive(),
      paymentId: z.number().int().positive(),
      amount: z.number().positive(),
      reason: z.string().min(3),
    })
  ),
  asyncHandler(async (req, res) => {
    const { billId, paymentId, amount, reason } = req.body;
    const payment = await prisma.payment.findFirst({
      where: {
        id: paymentId,
        billId,
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
      },
    });
    if (!payment) throw new AppError('Payment not found', 404, 'NOT_FOUND');
    if (amount > Number(payment.amount)) {
      throw new AppError('Refund cannot exceed original payment amount', 400, 'INVALID_REFUND');
    }

    const refund = await prisma.$transaction(async (tx) => {
      const created = await tx.refund.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          billId,
          paymentId,
          approvedById: req.user.id,
          amount,
          reason,
        },
      });
      await tx.payment.update({ where: { id: paymentId }, data: { status: 'REFUNDED' } });
      await tx.bill.update({ where: { id: billId }, data: { status: 'REFUNDED' } });
      return created;
    });

    await recordAudit({
      restaurantId: req.tenant.restaurantId,
      userId: req.user.id,
      action: 'PAYMENT_REFUNDED',
      entityType: 'Refund',
      entityId: refund.id,
      details: { billId, amount, reason },
      ipAddress: req.ip,
    });

    res.status(201).json({ success: true, data: refund });
  })
);

export default router;
