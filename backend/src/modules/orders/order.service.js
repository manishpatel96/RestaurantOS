import crypto from 'crypto';
import { prisma } from '../../config/prisma.js';
import { AppError } from '../../utils/errors.js';
import { emitBranchEvent, emitQrSessionEvent } from '../../sockets/index.js';

async function prepareAndInsertOrderItems(tx, { restaurantId, branchId, orderId, orderNumber, items, existingTicketCount = 0 }) {
  const menuItemIds = [...new Set(items.map((i) => i.menuItemId))];
  const dbMenuItems = await tx.menuItem.findMany({
    where: { id: { in: menuItemIds }, restaurantId },
    include: {
      variants: true,
      branchPrices: { where: { branchId } },
      stationRoutes: {
        include: { station: true },
        where: { station: { branchId, isActive: true } },
      },
      recipes: true,
    },
  });

  const itemMap = new Map(dbMenuItems.map((m) => [m.id, m]));

  let defaultStation = await tx.kitchenStation.findFirst({
    where: { restaurantId, branchId, isActive: true },
    orderBy: { id: 'asc' },
  });
  if (!defaultStation) {
    defaultStation = await tx.kitchenStation.create({
      data: { restaurantId, branchId, code: 'MAIN', name: 'Main Kitchen', color: '#f97316' },
    });
  }

  const allAddonIds = [...new Set(items.flatMap((i) => i.addonOptionIds || []))];
  const dbAddons = allAddonIds.length
    ? await tx.addonOption.findMany({
        where: { id: { in: allAddonIds }, addonGroup: { restaurantId } },
      })
    : [];
  const addonMap = new Map(dbAddons.map((a) => [a.id, a]));

  let addedSubtotal = 0;
  let maxPrepMins = 12;
  const itemsByStation = new Map();
  const inventoryDeductions = new Map();
  const stockMovements = [];

  for (const reqItem of items) {
    const dbItem = itemMap.get(reqItem.menuItemId);
    if (!dbItem) {
      throw new AppError(`Menu item ${reqItem.menuItemId} not found`, 404, 'MENU_ITEM_NOT_FOUND');
    }

    maxPrepMins = Math.max(maxPrepMins, Number(dbItem.prepTimeMins || 15));

    const branchOverride = dbItem.branchPrices[0];
    const isAvail = branchOverride ? branchOverride.isAvailable : dbItem.isAvailable;
    if (!isAvail) {
      throw new AppError(`${dbItem.name} is currently unavailable`, 400, 'ITEM_UNAVAILABLE');
    }

    let unitPrice = Number(branchOverride ? branchOverride.price : dbItem.basePrice);
    let variantName = null;
    let variantId = null;

    if (reqItem.variantId) {
      const variant = dbItem.variants.find((v) => v.id === reqItem.variantId);
      if (!variant) {
        throw new AppError(`Invalid variant for ${dbItem.name}`, 400, 'INVALID_VARIANT');
      }
      unitPrice = Number(variant.price);
      variantName = variant.name;
      variantId = variant.id;
    }

    const selectedAddons = [];
    let addonsTotal = 0;
    for (const aId of reqItem.addonOptionIds || []) {
      const addon = addonMap.get(aId);
      if (!addon || !addon.isAvailable) {
        throw new AppError('Invalid or unavailable add-on', 400, 'INVALID_ADDON');
      }
      addonsTotal += Number(addon.price);
      selectedAddons.push({
        addonOptionId: addon.id,
        addonName: addon.name,
        price: Number(addon.price),
      });
    }

    const qty = Math.max(1, Number(reqItem.quantity || 1));
    const lineUnitPrice = unitPrice + addonsTotal;
    const totalPrice = lineUnitPrice * qty;
    addedSubtotal += totalPrice;

    const stationId = dbItem.stationRoutes[0]?.stationId || defaultStation.id;

    const orderItem = await tx.orderItem.create({
      data: {
        orderId,
        menuItemId: dbItem.id,
        variantId,
        itemName: dbItem.name,
        variantName,
        quantity: qty,
        unitPrice: lineUnitPrice,
        totalPrice,
        spicePreference: reqItem.spicePreference || null,
        notes: reqItem.notes || null,
        status: 'NEW',
        addons: selectedAddons.length ? { create: selectedAddons } : undefined,
      },
    });

    if (!itemsByStation.has(stationId)) {
      itemsByStation.set(stationId, []);
    }
    itemsByStation.get(stationId).push(orderItem);

    for (const recipe of dbItem.recipes) {
      const deductQty = Number(recipe.quantity) * qty;
      inventoryDeductions.set(
        recipe.ingredientId,
        (inventoryDeductions.get(recipe.ingredientId) || 0) + deductQty
      );
      stockMovements.push({
        restaurantId,
        branchId,
        ingredientId: recipe.ingredientId,
        type: 'RECIPE_DEDUCTION',
        quantity: deductQty,
        reference: orderNumber,
        notes: `Auto-deducted for ${qty}x ${dbItem.name}`,
      });
    }
  }

  if (inventoryDeductions.size) {
    const inventoryRows = await tx.branchInventory.findMany({
      where: { branchId, ingredientId: { in: [...inventoryDeductions.keys()] } },
    });
    const inventoryByIngredient = new Map(inventoryRows.map((row) => [row.ingredientId, row]));

    for (const [ingredientId, deductQty] of inventoryDeductions) {
      const inventory = inventoryByIngredient.get(ingredientId);
      if (!inventory) continue;

      await tx.branchInventory.update({
        where: { id: inventory.id },
        data: { currentStock: Math.max(0, Number(inventory.currentStock) - deductQty) },
      });
    }

    const existingIngredientIds = new Set(inventoryRows.map((row) => row.ingredientId));
    const movementsToCreate = stockMovements.filter((movement) =>
      existingIngredientIds.has(movement.ingredientId)
    );
    if (movementsToCreate.length) {
      await tx.stockMovement.createMany({ data: movementsToCreate });
    }
  }

  let ticketIdx = existingTicketCount + 1;
  for (const [stationId, stationItems] of itemsByStation.entries()) {
    const ticket = await tx.kitchenTicket.create({
      data: {
        restaurantId,
        branchId,
        orderId,
        stationId,
        ticketNumber: `${orderNumber}-K${ticketIdx++}`,
        status: 'NEW',
      },
    });

    await tx.kitchenTicketItem.createMany({
      data: stationItems.map((oi) => ({
        kitchenTicketId: ticket.id,
        orderItemId: oi.id,
        status: 'NEW',
      })),
    });
  }

  return {
    addedSubtotal,
    estimatedPrepMins: Math.min(45, Math.max(8, maxPrepMins + (items.length > 2 ? 3 : 0))),
  };
}

export async function placeOrderTransactional({
  restaurantId,
  branchId,
  orderType = 'DINE_IN',
  tableId = null,
  tableSessionId = null,
  customerId = null,
  customerInfo = null,
  waiterId = null,
  createdById = null,
  notes = null,
  items = [],
}) {
  if (!items.length) {
    throw new AppError('Order must contain at least one item', 400, 'EMPTY_ORDER');
  }

  const createdOrder = await prisma.$transaction(async (tx) => {
    let resolvedSessionId = tableSessionId;
    if (tableId) {
      const table = await tx.diningTable.findFirst({
        where: { id: tableId, restaurantId, branchId },
      });
      if (!table) throw new AppError('Dining table not found in branch', 404, 'TABLE_NOT_FOUND');

      if (!resolvedSessionId) {
        let activeSession = await tx.tableSession.findFirst({
          where: { tableId, status: { in: ['ACTIVE', 'BILL_REQUESTED'] } },
        });
        if (!activeSession) {
          activeSession = await tx.tableSession.create({
            data: {
              restaurantId,
              branchId,
              tableId,
              sessionToken: crypto.randomBytes(16).toString('hex'),
              status: 'ACTIVE',
            },
          });
        }
        resolvedSessionId = activeSession.id;
      }

      await tx.diningTable.update({
        where: { id: tableId },
        data: { status: 'OCCUPIED' },
      });
    }

    let resolvedCustomerId = customerId;
    if (!resolvedCustomerId && customerInfo?.phone) {
      const existingCust = await tx.customer.upsert({
        where: {
          restaurantId_phone: { restaurantId, phone: customerInfo.phone },
        },
        update: {
          name: customerInfo.name || undefined,
          email: customerInfo.email || undefined,
        },
        create: {
          restaurantId,
          name: customerInfo.name || 'Guest',
          phone: customerInfo.phone,
          email: customerInfo.email || null,
        },
      });
      resolvedCustomerId = existingCust.id;
    }

    const countToday = await tx.order.count({ where: { restaurantId, branchId } });
    const orderNumber = `ORD-${String(countToday + 101).padStart(4, '0')}`;

    const order = await tx.order.create({
      data: {
        restaurantId,
        branchId,
        orderNumber,
        orderType,
        status: 'CONFIRMED',
        confirmedAt: new Date(),
        tableId,
        tableSessionId: resolvedSessionId,
        customerId: resolvedCustomerId,
        waiterId,
        createdById,
        subtotal: 0,
        notes,
      },
    });

    const { addedSubtotal: subtotal, estimatedPrepMins } = await prepareAndInsertOrderItems(tx, {
      restaurantId,
      branchId,
      orderId: order.id,
      orderNumber,
      items,
    });

    await tx.order.update({
      where: { id: order.id },
      data: { subtotal, estimatedPrepMins },
    });

    return tx.order.findUnique({
      where: { id: order.id },
      include: {
        table: { select: { id: true, tableNumber: true } },
        tableSession: { select: { id: true, sessionToken: true } },
        customer: { select: { id: true, name: true, phone: true } },
        items: { include: { addons: true } },
        kitchenTickets: { include: { station: true, items: true } },
      },
    });
  }, { timeout: 15_000 });

  emitBranchEvent(restaurantId, branchId, 'order:created', createdOrder);
  emitBranchEvent(restaurantId, branchId, 'kds:updated', { orderId: createdOrder.id });
  if (createdOrder.tableSession?.sessionToken) {
    emitQrSessionEvent(createdOrder.tableSession.sessionToken, 'qr:order_updated', createdOrder);
  }

  return createdOrder;
}

export async function addItemsToOrderTransactional({ restaurantId, branchId, orderId, items = [] }) {
  if (!items.length) {
    throw new AppError('Must provide at least one item to add', 400, 'EMPTY_ITEMS');
  }

  const updatedOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.findFirst({
      where: { id: orderId, restaurantId, branchId },
      include: { kitchenTickets: true },
    });
    if (!order) throw new AppError('Order not found', 404, 'NOT_FOUND');
    if (['COMPLETED', 'CANCELLED'].includes(order.status)) {
      throw new AppError(`Cannot add items to a ${order.status} order`, 400, 'INVALID_STATE');
    }

    const { addedSubtotal, estimatedPrepMins } = await prepareAndInsertOrderItems(tx, {
      restaurantId,
      branchId,
      orderId: order.id,
      orderNumber: order.orderNumber,
      items,
      existingTicketCount: order.kitchenTickets.length,
    });

    const nextSubtotal = Number(order.subtotal) + addedSubtotal;
    await tx.order.update({
      where: { id: order.id },
      data: {
        subtotal: nextSubtotal,
        estimatedPrepMins: Math.max(Number(order.estimatedPrepMins || 12), estimatedPrepMins),
        status: order.status === 'READY' || order.status === 'SERVED' ? 'PREPARING' : order.status,
      },
    });

    return tx.order.findUnique({
      where: { id: order.id },
      include: {
        table: { select: { id: true, tableNumber: true } },
        tableSession: { select: { id: true, sessionToken: true } },
        items: { include: { addons: true } },
        kitchenTickets: { include: { station: true, items: true } },
      },
    });
  }, { timeout: 15_000 });

  emitBranchEvent(restaurantId, branchId, 'order:updated', updatedOrder);
  emitBranchEvent(restaurantId, branchId, 'kds:updated', { orderId: updatedOrder.id });
  if (updatedOrder.tableSession?.sessionToken) {
    emitQrSessionEvent(updatedOrder.tableSession.sessionToken, 'qr:order_updated', updatedOrder);
  }

  return updatedOrder;
}
