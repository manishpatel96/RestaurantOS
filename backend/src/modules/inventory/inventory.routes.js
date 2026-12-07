import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { authenticate, requireBranch, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';

const router = express.Router();
router.use(authenticate, requireTenant, requireBranch);

// GET /api/inventory/overview
router.get(
  '/overview',
  requirePermission('inventory.view'),
  asyncHandler(async (req, res) => {
    const [units, suppliers, ingredients, inventory, movements, purchaseOrders] = await Promise.all([
      prisma.measurementUnit.findMany({ where: { restaurantId: req.tenant.restaurantId } }),
      prisma.supplier.findMany({ where: { restaurantId: req.tenant.restaurantId } }),
      prisma.ingredient.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        include: {
          unit: true,
          branchInventory: {
            where: { branchId: req.tenant.branchId },
          },
        },
        orderBy: { name: 'asc' },
      }),
      prisma.branchInventory.findMany({
        where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
        include: { ingredient: { include: { unit: true } } },
      }),
      prisma.stockMovement.findMany({
        where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
        take: 40,
        orderBy: { createdAt: 'desc' },
        include: { ingredient: { include: { unit: true } } },
      }),
      prisma.purchaseOrder.findMany({
        where: { restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
        orderBy: { orderedAt: 'desc' },
        include: {
          supplier: true,
          items: { include: { ingredient: { include: { unit: true } } } },
        },
      }),
    ]);

    const lowStockAlerts = ingredients
      .map((ing) => {
        const stock = Number(ing.branchInventory[0]?.currentStock ?? 0);
        return { ...ing, currentStock: stock };
      })
      .filter((ing) => ing.currentStock <= Number(ing.minStock));

    res.json({
      success: true,
      data: { units, suppliers, ingredients, inventory, movements, purchaseOrders, lowStockAlerts },
    });
  })
);

// POST /api/inventory/ingredients
router.post(
  '/ingredients',
  requirePermission('inventory.manage'),
  validateBody(
    z.object({
      sku: z.string().min(2),
      name: z.string().min(2),
      unitId: z.number().int().positive(),
      minStock: z.number().nonnegative().default(10),
      costPerUnit: z.number().nonnegative().default(0),
      initialStock: z.number().nonnegative().default(0),
    })
  ),
  asyncHandler(async (req, res) => {
    const { initialStock, ...ingData } = req.body;
    const created = await prisma.$transaction(async (tx) => {
      const ingredient = await tx.ingredient.create({
        data: { ...ingData, sku: ingData.sku.toUpperCase(), restaurantId: req.tenant.restaurantId },
        include: { unit: true },
      });

      await tx.branchInventory.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          ingredientId: ingredient.id,
          currentStock: initialStock,
        },
      });

      if (initialStock > 0) {
        await tx.stockMovement.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            branchId: req.tenant.branchId,
            ingredientId: ingredient.id,
            type: 'STOCK_IN',
            quantity: initialStock,
            notes: 'Opening stock',
          },
        });
      }

      return ingredient;
    });
    res.status(201).json({ success: true, data: created });
  })
);

// POST /api/inventory/movements -> Stock In, Stock Out, Wastage, Adjustment
router.post(
  '/movements',
  requirePermission('inventory.manage'),
  validateBody(
    z.object({
      ingredientId: z.number().int().positive(),
      type: z.enum(['STOCK_IN', 'STOCK_OUT', 'WASTAGE', 'ADJUSTMENT']),
      quantity: z.number().positive(),
      notes: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { ingredientId, type, quantity, notes } = req.body;
    const ing = await prisma.ingredient.findFirst({
      where: { id: ingredientId, restaurantId: req.tenant.restaurantId },
    });
    if (!ing) throw new AppError('Ingredient not found', 404, 'NOT_FOUND');

    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.branchInventory.findUnique({
        where: { branchId_ingredientId: { branchId: req.tenant.branchId, ingredientId } },
      });
      const current = Number(existing?.currentStock ?? 0);
      const delta = type === 'STOCK_IN' ? quantity : -quantity;
      const nextStock = type === 'ADJUSTMENT' ? quantity : Math.max(0, current + delta);

      const inv = await tx.branchInventory.upsert({
        where: { branchId_ingredientId: { branchId: req.tenant.branchId, ingredientId } },
        update: { currentStock: nextStock },
        create: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          ingredientId,
          currentStock: nextStock,
        },
      });

      const movement = await tx.stockMovement.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          branchId: req.tenant.branchId,
          ingredientId,
          type,
          quantity,
          notes,
        },
      });

      return { inv, movement };
    });

    res.status(201).json({ success: true, data: result });
  })
);

// POST /api/inventory/suppliers
router.post(
  '/suppliers',
  requirePermission('inventory.manage'),
  validateBody(
    z.object({
      name: z.string().min(2),
      contactName: z.string().optional(),
      phone: z.string().optional(),
      email: z.string().email().optional().or(z.literal('')),
      address: z.string().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const supplier = await prisma.supplier.create({
      data: { ...req.body, email: req.body.email || null, restaurantId: req.tenant.restaurantId },
    });
    res.status(201).json({ success: true, data: supplier });
  })
);

// POST /api/inventory/purchase-orders
router.post(
  '/purchase-orders',
  requirePermission('inventory.manage'),
  validateBody(
    z.object({
      supplierId: z.number().int().positive(),
      notes: z.string().optional(),
      items: z
        .array(
          z.object({
            ingredientId: z.number().int().positive(),
            orderedQty: z.number().positive(),
            unitCost: z.number().nonnegative(),
          })
        )
        .min(1),
    })
  ),
  asyncHandler(async (req, res) => {
    const totalAmount = req.body.items.reduce((sum, i) => sum + i.orderedQty * i.unitCost, 0);
    const poCount = await prisma.purchaseOrder.count({ where: { restaurantId: req.tenant.restaurantId } });
    const poNumber = `PO-${String(poCount + 101).padStart(4, '0')}`;

    const po = await prisma.purchaseOrder.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        supplierId: req.body.supplierId,
        poNumber,
        status: 'ORDERED',
        totalAmount,
        notes: req.body.notes,
        items: { create: req.body.items },
      },
      include: { supplier: true, items: { include: { ingredient: true } } },
    });

    res.status(201).json({ success: true, data: po });
  })
);

// POST /api/inventory/purchase-orders/:id/receive
router.post(
  '/purchase-orders/:id/receive',
  requirePermission('inventory.manage'),
  asyncHandler(async (req, res) => {
    const poId = Number(req.params.id);
    const po = await prisma.purchaseOrder.findFirst({
      where: { id: poId, restaurantId: req.tenant.restaurantId, branchId: req.tenant.branchId },
      include: { items: true },
    });
    if (!po) throw new AppError('Purchase order not found', 404, 'NOT_FOUND');
    if (po.status === 'RECEIVED') throw new AppError('Purchase order already received', 400, 'ALREADY_RECEIVED');

    const updated = await prisma.$transaction(async (tx) => {
      for (const item of po.items) {
        await tx.purchaseOrderItem.update({
          where: { id: item.id },
          data: { receivedQty: item.orderedQty },
        });
        await tx.branchInventory.upsert({
          where: {
            branchId_ingredientId: { branchId: req.tenant.branchId, ingredientId: item.ingredientId },
          },
          update: { currentStock: { increment: Number(item.orderedQty) } },
          create: {
            restaurantId: req.tenant.restaurantId,
            branchId: req.tenant.branchId,
            ingredientId: item.ingredientId,
            currentStock: Number(item.orderedQty),
          },
        });
        await tx.stockMovement.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            branchId: req.tenant.branchId,
            ingredientId: item.ingredientId,
            type: 'STOCK_IN',
            quantity: Number(item.orderedQty),
            reference: po.poNumber,
            notes: `Goods received from ${po.poNumber}`,
          },
        });
      }

      return tx.purchaseOrder.update({
        where: { id: po.id },
        data: { status: 'RECEIVED', receivedAt: new Date() },
        include: { supplier: true, items: { include: { ingredient: true } } },
      });
    });

    res.json({ success: true, data: updated });
  })
);

// GET /api/inventory/recipes & PUT /api/inventory/recipes/:menuItemId
router.get(
  '/recipes',
  requirePermission('inventory.view'),
  asyncHandler(async (req, res) => {
    const items = await prisma.menuItem.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      select: {
        id: true,
        name: true,
        recipes: { include: { ingredient: true, unit: true } },
      },
    });
    res.json({ success: true, data: items });
  })
);

router.put(
  '/recipes/:menuItemId',
  requirePermission('inventory.manage'),
  validateBody(
    z.object({
      ingredients: z.array(
        z.object({
          ingredientId: z.number().int().positive(),
          unitId: z.number().int().positive(),
          quantity: z.number().positive(),
        })
      ),
    })
  ),
  asyncHandler(async (req, res) => {
    const menuItemId = Number(req.params.menuItemId);
    const item = await prisma.menuItem.findFirst({
      where: { id: menuItemId, restaurantId: req.tenant.restaurantId },
    });
    if (!item) throw new AppError('Menu item not found', 404, 'NOT_FOUND');

    await prisma.$transaction(async (tx) => {
      await tx.menuItemRecipe.deleteMany({ where: { menuItemId } });
      if (req.body.ingredients.length) {
        await tx.menuItemRecipe.createMany({
          data: req.body.ingredients.map((r) => ({ ...r, menuItemId })),
        });
      }
    });

    const updated = await prisma.menuItemRecipe.findMany({
      where: { menuItemId },
      include: { ingredient: true, unit: true },
    });
    res.json({ success: true, data: updated });
  })
);

export default router;
