import express from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma.js';
import { CATEGORY_TEMPLATES } from '../../config/categoryTemplates.js';
import { authenticate, requirePermission, requireTenant } from '../../middleware/auth.js';
import { AppError, asyncHandler } from '../../utils/errors.js';
import { validateBody } from '../../utils/validate.js';
import { emitMenuUpdated } from '../../sockets/index.js';

const router = express.Router();
router.use(authenticate, requireTenant);

function toSlug(name) {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '') || `cat-${Date.now()}`
  );
}

// GET /api/menu -> Full hierarchical menu with categories, subcategories, branch assignments, items & templates
router.get(
  '/',
  requirePermission('menu.view'),
  asyncHandler(async (req, res) => {
    const branchId = req.tenant.branchId;
    const [categories, items, addonGroups, stations, branches] = await Promise.all([
      prisma.menuCategory.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        include: {
          parent: { select: { id: true, name: true } },
          branchCategories: true,
          _count: { select: { items: true, subItems: true, subcategories: true } },
        },
      }),
      prisma.menuItem.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
        include: {
          category: { select: { id: true, name: true, nameHi: true, isActive: true, icon: true } },
          subcategory: { select: { id: true, name: true, nameHi: true, isActive: true } },
          variants: true,
          addonLinks: {
            include: {
              addonGroup: { include: { options: true } },
            },
          },
          stationRoutes: { include: { station: true } },
          branchPrices: branchId ? { where: { branchId } } : false,
        },
      }),
      prisma.addonGroup.findMany({
        where: { restaurantId: req.tenant.restaurantId },
        include: { options: true },
      }),
      branchId
        ? prisma.kitchenStation.findMany({
            where: { restaurantId: req.tenant.restaurantId, branchId },
          })
        : [],
      prisma.branch.findMany({
        where: { restaurantId: req.tenant.restaurantId, isActive: true },
        select: { id: true, code: true, name: true },
      }),
    ]);

    const normalizedItems = items.map((item) => {
      const bp = Array.isArray(item.branchPrices) ? item.branchPrices[0] : null;
      return {
        ...item,
        effectivePrice: bp ? bp.price : item.basePrice,
        branchAvailable: bp ? bp.isAvailable : item.isAvailable,
      };
    });

    res.json({
      success: true,
      data: {
        categories,
        items: normalizedItems,
        addonGroups,
        stations,
        branches,
        categoryTemplates: CATEGORY_TEMPLATES,
      },
    });
  })
);

// POST /api/menu/categories
router.post(
  '/categories',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      parentId: z.number().int().positive().nullable().optional(),
      name: z.string().min(1),
      nameHi: z.string().nullable().optional(),
      slug: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      image: z.string().nullable().optional(),
      icon: z.string().nullable().optional(),
      sortOrder: z.number().int().default(0),
      isActive: z.boolean().default(true),
      isSpecial: z.boolean().default(false),
      isSeasonal: z.boolean().default(false),
      isScheduled: z.boolean().default(false),
      availableFrom: z.string().nullable().optional(),
      availableTo: z.string().nullable().optional(),
      branchIds: z.array(z.number().int().positive()).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { branchIds, slug, ...catData } = req.body;

    if (catData.parentId) {
      const parent = await prisma.menuCategory.findFirst({
        where: { id: catData.parentId, restaurantId: req.tenant.restaurantId },
      });
      if (!parent) throw new AppError('Parent category not found', 404, 'NOT_FOUND');
    }

    const category = await prisma.$transaction(async (tx) => {
      const created = await tx.menuCategory.create({
        data: {
          ...catData,
          slug: slug || toSlug(catData.name),
          restaurantId: req.tenant.restaurantId,
        },
      });

      if (Array.isArray(branchIds)) {
        const allBranches = await tx.branch.findMany({
          where: { restaurantId: req.tenant.restaurantId },
          select: { id: true },
        });
        if (allBranches.length) {
          await tx.branchMenuCategory.createMany({
            data: allBranches.map((b) => ({
              restaurantId: req.tenant.restaurantId,
              branchId: b.id,
              categoryId: created.id,
              isAvailable: branchIds.includes(b.id),
            })),
          });
        }
      }

      return tx.menuCategory.findUnique({
        where: { id: created.id },
        include: { branchCategories: true, parent: { select: { id: true, name: true } } },
      });
    });

    emitMenuUpdated(req.tenant.restaurantId, { action: 'CATEGORY_CREATED', categoryId: category.id });
    res.status(201).json({ success: true, data: category });
  })
);

// POST /api/menu/categories/import-templates -> Dynamically import chosen category templates
router.post(
  '/categories/import-templates',
  requirePermission('menu.manage'),
  validateBody(z.object({ names: z.array(z.string().min(1)).min(1) })),
  asyncHandler(async (req, res) => {
    const existing = await prisma.menuCategory.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      select: { id: true, name: true, parentId: true, sortOrder: true },
    });
    const byLowerName = new Map(existing.map((c) => [c.name.toLowerCase(), c]));
    let nextOrder = existing.filter((c) => !c.parentId).reduce((max, c) => Math.max(max, c.sortOrder), 0) + 1;

    const requested = CATEGORY_TEMPLATES.filter((tpl) => req.body.names.includes(tpl.name));
    const parentsToCreate = requested.filter((t) => !t.parentName && !byLowerName.has(t.name.toLowerCase()));
    const subsToProcess = requested.filter((t) => Boolean(t.parentName));

    const created = [];
    for (const tpl of parentsToCreate) {
      const cat = await prisma.menuCategory.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          name: tpl.name,
          nameHi: tpl.nameHi || null,
          slug: toSlug(tpl.name),
          description: tpl.description || null,
          image: tpl.image || null,
          icon: tpl.icon || null,
          sortOrder: nextOrder++,
          isActive: true,
          isSpecial: Boolean(tpl.isSpecial),
          isSeasonal: Boolean(tpl.isSeasonal),
          isScheduled: Boolean(tpl.isScheduled),
          availableFrom: tpl.availableFrom || null,
          availableTo: tpl.availableTo || null,
        },
      });
      byLowerName.set(cat.name.toLowerCase(), cat);
      created.push(cat);
    }

    for (const tpl of subsToProcess) {
      let parentCat = byLowerName.get(tpl.parentName.toLowerCase());
      if (!parentCat) {
        const parentTpl = CATEGORY_TEMPLATES.find((p) => p.name.toLowerCase() === tpl.parentName.toLowerCase() && !p.parentName);
        parentCat = await prisma.menuCategory.create({
          data: {
            restaurantId: req.tenant.restaurantId,
            name: parentTpl?.name || tpl.parentName,
            nameHi: parentTpl?.nameHi || null,
            slug: toSlug(parentTpl?.name || tpl.parentName),
            description: parentTpl?.description || null,
            image: parentTpl?.image || null,
            icon: parentTpl?.icon || '🍹',
            sortOrder: nextOrder++,
            isActive: true,
          },
        });
        byLowerName.set(parentCat.name.toLowerCase(), parentCat);
        created.push(parentCat);
      }

      if (byLowerName.has(tpl.name.toLowerCase())) continue;

      const subCount = existing.filter((c) => c.parentId === parentCat.id).length + created.filter((c) => c.parentId === parentCat.id).length;
      const subCat = await prisma.menuCategory.create({
        data: {
          restaurantId: req.tenant.restaurantId,
          parentId: parentCat.id,
          name: tpl.name,
          nameHi: tpl.nameHi || null,
          slug: toSlug(tpl.name),
          description: tpl.description || null,
          image: tpl.image || null,
          icon: tpl.icon || null,
          sortOrder: subCount + 1,
          isActive: true,
          isSpecial: Boolean(tpl.isSpecial),
          isSeasonal: Boolean(tpl.isSeasonal),
        },
      });
      byLowerName.set(subCat.name.toLowerCase(), subCat);
      created.push(subCat);
    }

    emitMenuUpdated(req.tenant.restaurantId, { action: 'CATEGORIES_IMPORTED', count: created.length });
    res.status(201).json({ success: true, data: created });
  })
);

// POST /api/menu/categories/reorder -> Bulk reorder categories
router.post(
  '/categories/reorder',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      orders: z.array(z.object({ id: z.number().int().positive(), sortOrder: z.number().int() })).min(1),
    })
  ),
  asyncHandler(async (req, res) => {
    await prisma.$transaction(
      req.body.orders.map((o) =>
        prisma.menuCategory.updateMany({
          where: { id: o.id, restaurantId: req.tenant.restaurantId },
          data: { sortOrder: o.sortOrder },
        })
      )
    );
    emitMenuUpdated(req.tenant.restaurantId, { action: 'CATEGORIES_REORDERED' });
    res.json({ success: true, message: 'Categories reordered' });
  })
);

// PATCH /api/menu/categories/:id
router.patch(
  '/categories/:id',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      parentId: z.number().int().positive().nullable().optional(),
      name: z.string().min(1).optional(),
      nameHi: z.string().nullable().optional(),
      slug: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      image: z.string().nullable().optional(),
      icon: z.string().nullable().optional(),
      sortOrder: z.number().int().optional(),
      isActive: z.boolean().optional(),
      isSpecial: z.boolean().optional(),
      isSeasonal: z.boolean().optional(),
      isScheduled: z.boolean().optional(),
      availableFrom: z.string().nullable().optional(),
      availableTo: z.string().nullable().optional(),
      branchIds: z.array(z.number().int().positive()).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.menuCategory.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Category not found', 404, 'NOT_FOUND');

    if (req.body.parentId === id) {
      throw new AppError('Category cannot be its own parent', 400, 'INVALID_PARENT');
    }

    const updated = await prisma.$transaction(async (tx) => {
      await tx.menuCategory.update({
        where: { id },
        data: {
          parentId: req.body.parentId !== undefined ? req.body.parentId : existing.parentId,
          name: req.body.name ?? existing.name,
          nameHi: req.body.nameHi !== undefined ? req.body.nameHi : existing.nameHi,
          slug: req.body.slug !== undefined ? req.body.slug : req.body.name ? toSlug(req.body.name) : existing.slug,
          description: req.body.description !== undefined ? req.body.description : existing.description,
          image: req.body.image !== undefined ? req.body.image : existing.image,
          icon: req.body.icon !== undefined ? req.body.icon : existing.icon,
          sortOrder: req.body.sortOrder !== undefined ? req.body.sortOrder : existing.sortOrder,
          isActive: req.body.isActive !== undefined ? req.body.isActive : existing.isActive,
          isSpecial: req.body.isSpecial !== undefined ? req.body.isSpecial : existing.isSpecial,
          isSeasonal: req.body.isSeasonal !== undefined ? req.body.isSeasonal : existing.isSeasonal,
          isScheduled: req.body.isScheduled !== undefined ? req.body.isScheduled : existing.isScheduled,
          availableFrom: req.body.availableFrom !== undefined ? req.body.availableFrom : existing.availableFrom,
          availableTo: req.body.availableTo !== undefined ? req.body.availableTo : existing.availableTo,
        },
      });

      if (Array.isArray(req.body.branchIds)) {
        const allBranches = await tx.branch.findMany({
          where: { restaurantId: req.tenant.restaurantId },
          select: { id: true },
        });
        for (const b of allBranches) {
          await tx.branchMenuCategory.upsert({
            where: { branchId_categoryId: { branchId: b.id, categoryId: id } },
            update: { isAvailable: req.body.branchIds.includes(b.id) },
            create: {
              restaurantId: req.tenant.restaurantId,
              branchId: b.id,
              categoryId: id,
              isAvailable: req.body.branchIds.includes(b.id),
            },
          });
        }
      }

      return tx.menuCategory.findUnique({
        where: { id },
        include: { branchCategories: true, parent: { select: { id: true, name: true } } },
      });
    });

    emitMenuUpdated(req.tenant.restaurantId, { action: 'CATEGORY_UPDATED', categoryId: updated.id });
    res.json({ success: true, data: updated });
  })
);

// PUT /api/menu/categories/:id/branch -> Toggle or schedule category for current branch
router.put(
  '/categories/:id/branch',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      isAvailable: z.boolean(),
      availableFrom: z.string().nullable().optional(),
      availableTo: z.string().nullable().optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const categoryId = Number(req.params.id);
    if (!req.tenant.branchId) throw new AppError('Branch required', 400, 'BRANCH_REQUIRED');

    const cat = await prisma.menuCategory.findFirst({
      where: { id: categoryId, restaurantId: req.tenant.restaurantId },
    });
    if (!cat) throw new AppError('Category not found', 404, 'NOT_FOUND');

    const bmc = await prisma.branchMenuCategory.upsert({
      where: { branchId_categoryId: { branchId: req.tenant.branchId, categoryId } },
      update: {
        isAvailable: req.body.isAvailable,
        availableFrom: req.body.availableFrom ?? null,
        availableTo: req.body.availableTo ?? null,
      },
      create: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        categoryId,
        isAvailable: req.body.isAvailable,
        availableFrom: req.body.availableFrom ?? null,
        availableTo: req.body.availableTo ?? null,
      },
    });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'BRANCH_CATEGORY_UPDATED', categoryId });
    res.json({ success: true, data: bmc });
  })
);

// DELETE /api/menu/categories/:id
router.delete(
  '/categories/:id',
  requirePermission('menu.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.menuCategory.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
      include: { _count: { select: { items: true, subItems: true, subcategories: true } } },
    });
    if (!existing) throw new AppError('Category not found', 404, 'NOT_FOUND');
    if (existing._count.items > 0 || existing._count.subItems > 0) {
      throw new AppError(
        `Cannot delete "${existing.name}" because it has linked menu items. Reassign or delete those items first, or hide the category.`,
        400,
        'CATEGORY_NOT_EMPTY'
      );
    }
    if (existing._count.subcategories > 0) {
      throw new AppError(
        `Cannot delete "${existing.name}" because it has subcategories. Delete or reassign subcategories first.`,
        400,
        'HAS_SUBCATEGORIES'
      );
    }
    await prisma.menuCategory.delete({ where: { id } });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'CATEGORY_DELETED', categoryId: id });
    res.json({ success: true, message: 'Category deleted' });
  })
);

// POST /api/menu/items
router.post(
  '/items',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      categoryId: z.number().int().positive(),
      subcategoryId: z.number().int().positive().nullable().optional(),
      code: z.string().nullable().optional(),
      name: z.string().min(1),
      nameHi: z.string().nullable().optional(),
      description: z.string().nullable().optional(),
      dietaryType: z.enum(['VEG', 'NON_VEG', 'EGG', 'VEGAN']).default('VEG'),
      spiceLevel: z.enum(['NONE', 'MILD', 'MEDIUM', 'SPICY']).default('NONE'),
      basePrice: z.number().nonnegative(),
      imageUrl: z.string().nullable().optional(),
      prepTimeMins: z.number().int().positive().default(15),
      isAvailable: z.boolean().default(true),
      isBestSeller: z.boolean().default(false),
      isPopular: z.boolean().default(false),
      isNewArrival: z.boolean().default(false),
      isRecommended: z.boolean().default(false),
      isChefSpecial: z.boolean().default(false),
      allergens: z.array(z.string()).optional(),
      dietaryTags: z.array(z.string()).optional(),
      isScheduled: z.boolean().default(false),
      availableFrom: z.string().nullable().optional(),
      availableTo: z.string().nullable().optional(),
      variants: z
        .array(z.object({ name: z.string(), price: z.number().nonnegative(), isDefault: z.boolean().optional() }))
        .optional(),
      addonGroupIds: z.array(z.number().int().positive()).optional(),
      stationIds: z.array(z.number().int().positive()).optional(),
    })
  ),
  asyncHandler(async (req, res) => {
    const { variants, addonGroupIds, stationIds, ...itemData } = req.body;

    const category = await prisma.menuCategory.findFirst({
      where: { id: itemData.categoryId, restaurantId: req.tenant.restaurantId },
    });
    if (!category) throw new AppError('Category not found', 404, 'NOT_FOUND');

    const created = await prisma.$transaction(async (tx) => {
      const item = await tx.menuItem.create({
        data: { ...itemData, restaurantId: req.tenant.restaurantId },
      });

      if (variants?.length) {
        await tx.menuItemVariant.createMany({
          data: variants.map((v) => ({
            menuItemId: item.id,
            name: v.name,
            price: v.price,
            isDefault: Boolean(v.isDefault),
          })),
        });
      }

      if (addonGroupIds?.length) {
        await tx.menuItemAddonGroup.createMany({
          data: addonGroupIds.map((agId) => ({ menuItemId: item.id, addonGroupId: agId })),
        });
      }

      if (stationIds?.length) {
        await tx.menuItemStationRoute.createMany({
          data: stationIds.map((stId) => ({ menuItemId: item.id, stationId: stId })),
        });
      }

      return tx.menuItem.findUnique({
        where: { id: item.id },
        include: { variants: true, addonLinks: true, stationRoutes: true },
      });
    });

    emitMenuUpdated(req.tenant.restaurantId, { action: 'ITEM_CREATED', itemId: created.id });
    res.status(201).json({ success: true, data: created });
  })
);

// PATCH /api/menu/items/:id
router.patch(
  '/items/:id',
  requirePermission('menu.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.menuItem.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Menu item not found', 404, 'NOT_FOUND');

    const { variants, addonGroupIds, stationIds } = req.body;

    const updated = await prisma.$transaction(async (tx) => {
      await tx.menuItem.update({
        where: { id },
        data: {
          categoryId: req.body.categoryId ? Number(req.body.categoryId) : existing.categoryId,
          subcategoryId: req.body.subcategoryId !== undefined ? (req.body.subcategoryId ? Number(req.body.subcategoryId) : null) : existing.subcategoryId,
          code: req.body.code !== undefined ? req.body.code : existing.code,
          name: req.body.name ?? existing.name,
          nameHi: req.body.nameHi !== undefined ? req.body.nameHi : existing.nameHi,
          description: req.body.description !== undefined ? req.body.description : existing.description,
          dietaryType: req.body.dietaryType ?? existing.dietaryType,
          spiceLevel: req.body.spiceLevel ?? existing.spiceLevel,
          basePrice: req.body.basePrice !== undefined ? Number(req.body.basePrice) : existing.basePrice,
          imageUrl: req.body.imageUrl !== undefined ? req.body.imageUrl : existing.imageUrl,
          isAvailable: req.body.isAvailable !== undefined ? req.body.isAvailable : existing.isAvailable,
          isBestSeller: req.body.isBestSeller !== undefined ? req.body.isBestSeller : existing.isBestSeller,
          isPopular: req.body.isPopular !== undefined ? req.body.isPopular : existing.isPopular,
          isNewArrival: req.body.isNewArrival !== undefined ? req.body.isNewArrival : existing.isNewArrival,
          isRecommended: req.body.isRecommended !== undefined ? req.body.isRecommended : existing.isRecommended,
          isChefSpecial: req.body.isChefSpecial !== undefined ? req.body.isChefSpecial : existing.isChefSpecial,
          allergens: req.body.allergens !== undefined ? req.body.allergens : existing.allergens,
          dietaryTags: req.body.dietaryTags !== undefined ? req.body.dietaryTags : existing.dietaryTags,
          isScheduled: req.body.isScheduled !== undefined ? req.body.isScheduled : existing.isScheduled,
          availableFrom: req.body.availableFrom !== undefined ? req.body.availableFrom : existing.availableFrom,
          availableTo: req.body.availableTo !== undefined ? req.body.availableTo : existing.availableTo,
          prepTimeMins: req.body.prepTimeMins !== undefined ? Number(req.body.prepTimeMins) : existing.prepTimeMins,
        },
      });

      if (Array.isArray(variants)) {
        await tx.menuItemVariant.deleteMany({ where: { menuItemId: id } });
        if (variants.length) {
          await tx.menuItemVariant.createMany({
            data: variants.map((v) => ({
              menuItemId: id,
              name: v.name,
              price: Number(v.price),
              isDefault: Boolean(v.isDefault),
            })),
          });
        }
      }

      if (Array.isArray(addonGroupIds)) {
        await tx.menuItemAddonGroup.deleteMany({ where: { menuItemId: id } });
        if (addonGroupIds.length) {
          await tx.menuItemAddonGroup.createMany({
            data: addonGroupIds.map((agId) => ({ menuItemId: id, addonGroupId: Number(agId) })),
          });
        }
      }

      if (Array.isArray(stationIds)) {
        await tx.menuItemStationRoute.deleteMany({ where: { menuItemId: id } });
        if (stationIds.length) {
          await tx.menuItemStationRoute.createMany({
            data: stationIds.map((stId) => ({ menuItemId: id, stationId: Number(stId) })),
          });
        }
      }

      return tx.menuItem.findUnique({
        where: { id },
        include: { variants: true, addonLinks: true, stationRoutes: true },
      });
    });

    emitMenuUpdated(req.tenant.restaurantId, { action: 'ITEM_UPDATED', itemId: id });
    res.json({ success: true, data: updated });
  })
);

// DELETE /api/menu/items/:id
router.delete(
  '/items/:id',
  requirePermission('menu.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.menuItem.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
      include: { _count: { select: { orderItems: true } } },
    });
    if (!existing) throw new AppError('Menu item not found', 404, 'NOT_FOUND');

    if (existing._count.orderItems > 0) {
      await prisma.menuItem.update({ where: { id }, data: { isAvailable: false } });
      emitMenuUpdated(req.tenant.restaurantId, { action: 'ITEM_DISABLED', itemId: id });
      return res.json({
        success: true,
        message: 'Item has past orders so it was marked Out of Stock to preserve order history.',
      });
    }

    await prisma.menuItem.delete({ where: { id } });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'ITEM_DELETED', itemId: id });
    res.json({ success: true, message: 'Menu item deleted' });
  })
);

// PUT /api/menu/items/:id/branch-price
router.put(
  '/items/:id/branch-price',
  requirePermission('menu.manage'),
  validateBody(z.object({ price: z.number().nonnegative(), isAvailable: z.boolean().default(true) })),
  asyncHandler(async (req, res) => {
    const menuItemId = Number(req.params.id);
    if (!req.tenant.branchId) throw new AppError('Branch required', 400, 'BRANCH_REQUIRED');

    const item = await prisma.menuItem.findFirst({
      where: { id: menuItemId, restaurantId: req.tenant.restaurantId },
    });
    if (!item) throw new AppError('Menu item not found', 404, 'NOT_FOUND');

    const bp = await prisma.branchMenuItemPrice.upsert({
      where: { branchId_menuItemId: { branchId: req.tenant.branchId, menuItemId } },
      update: { price: req.body.price, isAvailable: req.body.isAvailable },
      create: {
        restaurantId: req.tenant.restaurantId,
        branchId: req.tenant.branchId,
        menuItemId,
        price: req.body.price,
        isAvailable: req.body.isAvailable,
      },
    });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'BRANCH_PRICE_UPDATED', itemId: menuItemId });
    res.json({ success: true, data: bp });
  })
);

// POST /api/menu/addon-groups
router.post(
  '/addon-groups',
  requirePermission('menu.manage'),
  validateBody(
    z.object({
      name: z.string().min(1),
      minSelect: z.number().int().nonnegative().default(0),
      maxSelect: z.number().int().positive().default(3),
      isRequired: z.boolean().default(false),
      options: z.array(z.object({ name: z.string().min(1), price: z.number().nonnegative() })).min(1),
    })
  ),
  asyncHandler(async (req, res) => {
    const group = await prisma.addonGroup.create({
      data: {
        restaurantId: req.tenant.restaurantId,
        name: req.body.name,
        minSelect: req.body.minSelect,
        maxSelect: req.body.maxSelect,
        isRequired: req.body.isRequired,
        options: {
          create: req.body.options,
        },
      },
      include: { options: true },
    });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'ADDON_CREATED', addonGroupId: group.id });
    res.status(201).json({ success: true, data: group });
  })
);

// DELETE /api/menu/addon-groups/:id
router.delete(
  '/addon-groups/:id',
  requirePermission('menu.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.addonGroup.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Add-on group not found', 404, 'NOT_FOUND');
    await prisma.addonGroup.delete({ where: { id } });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'ADDON_DELETED', addonGroupId: id });
    res.json({ success: true, message: 'Add-on group deleted' });
  })
);

// =========================================================
// COMBO & DEAL MANAGEMENT (Meal Combos, BOGO, Time-based)
// =========================================================
router.get(
  '/combos',
  requirePermission('menu.view'),
  asyncHandler(async (req, res) => {
    const combos = await prisma.comboDeal.findMany({
      where: { restaurantId: req.tenant.restaurantId },
      orderBy: [{ isActive: 'desc' }, { id: 'desc' }],
      include: {
        items: {
          include: {
            menuItem: {
              select: { id: true, name: true, nameHi: true, basePrice: true, imageUrl: true, variants: true },
            },
          },
        },
      },
    });
    res.json({ success: true, data: combos });
  })
);

const comboSchema = z.object({
  name: z.string().min(2).max(120),
  code: z.string().max(40).optional().nullable(),
  description: z.string().max(1000).optional().nullable(),
  dealType: z.enum(['MEAL_COMBO', 'BOGO', 'DISCOUNT_CAMPAIGN', 'TIME_BASED_OFFER']).default('MEAL_COMBO'),
  badgeText: z.string().max(60).optional().nullable(),
  comboPrice: z.number().nonnegative().optional().nullable(),
  discountPercent: z.number().min(0).max(100).optional().nullable(),
  discountAmount: z.number().nonnegative().optional().nullable(),
  buyQty: z.number().int().positive().optional().nullable(),
  getQty: z.number().int().positive().optional().nullable(),
  validFromTime: z.string().max(10).optional().nullable(),
  validToTime: z.string().max(10).optional().nullable(),
  validDays: z.array(z.string()).optional().nullable(),
  recommendedItemIds: z.array(z.number().int().positive()).optional().nullable(),
  isActive: z.boolean().default(true),
  items: z
    .array(
      z.object({
        menuItemId: z.number().int().positive(),
        quantity: z.number().int().positive().default(1),
      })
    )
    .default([]),
});

router.post(
  '/combos',
  requirePermission('menu.manage'),
  validateBody(comboSchema),
  asyncHandler(async (req, res) => {
    const { items, ...dealData } = req.body;
    const created = await prisma.comboDeal.create({
      data: {
        ...dealData,
        code: dealData.code ? dealData.code.toUpperCase() : null,
        restaurantId: req.tenant.restaurantId,
        items: items.length ? { create: items } : undefined,
      },
      include: {
        items: {
          include: {
            menuItem: { select: { id: true, name: true, basePrice: true, imageUrl: true } },
          },
        },
      },
    });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'COMBO_CREATED', comboId: created.id });
    res.status(201).json({ success: true, data: created });
  })
);

router.patch(
  '/combos/:id',
  requirePermission('menu.manage'),
  validateBody(comboSchema.partial()),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.comboDeal.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Combo deal not found', 404, 'NOT_FOUND');

    const { items, ...dealData } = req.body;
    const updated = await prisma.$transaction(async (tx) => {
      if (Array.isArray(items)) {
        await tx.comboDealItem.deleteMany({ where: { comboDealId: id } });
        if (items.length > 0) {
          await tx.comboDealItem.createMany({
            data: items.map((it) => ({ comboDealId: id, menuItemId: it.menuItemId, quantity: it.quantity || 1 })),
          });
        }
      }
      return tx.comboDeal.update({
        where: { id },
        data: {
          ...dealData,
          code: dealData.code !== undefined ? (dealData.code ? dealData.code.toUpperCase() : null) : existing.code,
        },
        include: {
          items: {
            include: {
              menuItem: { select: { id: true, name: true, basePrice: true, imageUrl: true } },
            },
          },
        },
      });
    });

    emitMenuUpdated(req.tenant.restaurantId, { action: 'COMBO_UPDATED', comboId: id });
    res.json({ success: true, data: updated });
  })
);

router.delete(
  '/combos/:id',
  requirePermission('menu.manage'),
  asyncHandler(async (req, res) => {
    const id = Number(req.params.id);
    const existing = await prisma.comboDeal.findFirst({
      where: { id, restaurantId: req.tenant.restaurantId },
    });
    if (!existing) throw new AppError('Combo deal not found', 404, 'NOT_FOUND');
    await prisma.comboDeal.delete({ where: { id } });
    emitMenuUpdated(req.tenant.restaurantId, { action: 'COMBO_DELETED', comboId: id });
    res.json({ success: true, message: 'Combo deal deleted' });
  })
);

export default router;
