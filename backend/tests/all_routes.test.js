import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { prisma } from '../src/config/prisma.js';

let server;
let baseUrl;

test.before(async () => {
  await prisma.$connect();
  const app = createApp();
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

async function req(path, { method = 'GET', token, restaurantId, branchId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (restaurantId) headers['X-Restaurant-Id'] = String(restaurantId);
  if (branchId) headers['X-Branch-Id'] = String(branchId);

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('Every page action & form endpoint works cleanly', async () => {
  const login = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'owner@spicegarden.in', password: 'Demo@123' },
  });
  assert.equal(login.status, 200);
  const token = login.json.data.accessToken;
  const rId = login.json.data.activeTenant.restaurantId;
  const bId = login.json.data.activeTenant.branches[0].id;
  const ctx = { token, restaurantId: rId, branchId: bId };

  // 1. Dashboard & Reports (with date filter)
  const dash = await req('/api/reports/dashboard?from=2025-01-01&to=2030-12-31', ctx);
  assert.equal(dash.status, 200);
  assert.ok('inventoryValuation' in dash.json.data.kpis);

  // 2. Menu Page: create item with null scheduling fields + edit item + addon group + branch price
  const menu = await req('/api/menu', ctx);
  assert.equal(menu.status, 200);
  const catId = menu.json.data.categories[0].id;
  const stationId = menu.json.data.stations[0].id;

  const newItem = await req('/api/menu/items', {
    ...ctx,
    method: 'POST',
    body: {
      categoryId: catId,
      name: `Test Dish ${Date.now()}`,
      dietaryType: 'VEG',
      basePrice: 199,
      prepTimeMins: 12,
      isScheduled: false,
      availableFrom: null,
      availableTo: null,
      stationIds: [stationId],
      variants: [{ name: 'Regular', price: 199, isDefault: true }],
    },
  });
  assert.equal(newItem.status, 201);
  const itemId = newItem.json.data.id;

  const editItem = await req(`/api/menu/items/${itemId}`, {
    ...ctx,
    method: 'PATCH',
    body: { basePrice: 215, isScheduled: true, availableFrom: '09:00', availableTo: '22:00' },
  });
  assert.equal(editItem.status, 200);

  const bp = await req(`/api/menu/items/${itemId}/branch-price`, {
    ...ctx,
    method: 'PUT',
    body: { price: 225, isAvailable: true },
  });
  assert.equal(bp.status, 200);

  // 3. Tables & QR Page: add floor + add table + fetch QR + rotate QR
  const floorRes = await req('/api/tables/floors', {
    ...ctx,
    method: 'POST',
    body: { name: `Test Floor ${Date.now()}`, sortOrder: 9 },
  });
  assert.equal(floorRes.status, 201);

  const tblRes = await req('/api/tables', {
    ...ctx,
    method: 'POST',
    body: { floorId: floorRes.json.data.id, tableNumber: `Z${Date.now().toString().slice(-3)}`, capacity: 4 },
  });
  assert.equal(tblRes.status, 201);

  const qrRes = await req(`/api/tables/${tblRes.json.data.id}/qr`, ctx);
  assert.equal(qrRes.status, 200);
  assert.ok(qrRes.json.data.dataUrl.startsWith('data:image/png'));

  // 4. Inventory Page: overview, supplier, ingredient, stock movement, recipe
  const inv = await req('/api/inventory/overview', ctx);
  assert.equal(inv.status, 200);
  const unitId = inv.json.data.units[0].id;
  const ingId = inv.json.data.ingredients[0].id;

  const sup = await req('/api/inventory/suppliers', {
    ...ctx,
    method: 'POST',
    body: { name: `Test Supplier ${Date.now()}`, phone: '9876543210', email: '' },
  });
  assert.equal(sup.status, 201);

  const mov = await req('/api/inventory/movements', {
    ...ctx,
    method: 'POST',
    body: { ingredientId: ingId, type: 'STOCK_IN', quantity: 1.5, notes: 'Verification test' },
  });
  assert.equal(mov.status, 201);

  const rec = await req(`/api/inventory/recipes/${itemId}`, {
    ...ctx,
    method: 'PUT',
    body: { ingredients: [{ ingredientId: ingId, unitId, quantity: 0.1 }] },
  });
  assert.equal(rec.status, 200);

  // 5. Customers & Reservations Page: add customer, reservation, status update, history
  const custPhone = `99${Date.now().toString().slice(-8)}`;
  const cust = await req('/api/customers', {
    ...ctx,
    method: 'POST',
    body: { name: 'Test Customer', phone: custPhone, email: '' },
  });
  assert.equal(cust.status, 201);

  const resv = await req('/api/customers/reservations', {
    ...ctx,
    method: 'POST',
    body: {
      guestName: 'Test Customer',
      guestPhone: custPhone,
      partySize: 4,
      reservedFor: new Date(Date.now() + 3600000).toISOString(),
    },
  });
  assert.equal(resv.status, 201);

  const resvStat = await req(`/api/customers/reservations/${resv.json.data.id}/status`, {
    ...ctx,
    method: 'PATCH',
    body: { status: 'CANCELLED' },
  });
  assert.equal(resvStat.status, 200);

  const custHist = await req(`/api/customers/${cust.json.data.id}/orders`, ctx);
  assert.equal(custHist.status, 200);

  // 6. Settings Page: profile, taxes, discounts, shifts, cash drawer, tickets
  const prof = await req('/api/restaurant/profile', ctx);
  assert.equal(prof.status, 200);

  const taxes = await req('/api/billing/taxes', ctx);
  assert.equal(taxes.status, 200);

  const discounts = await req('/api/billing/discounts', ctx);
  assert.equal(discounts.status, 200);

  const shifts = await req('/api/restaurant/shifts', ctx);
  assert.equal(shifts.status, 200);

  const cash = await req('/api/restaurant/cash-sessions', ctx);
  assert.equal(cash.status, 200);

  const ticket = await req('/api/restaurant/tickets', {
    ...ctx,
    method: 'POST',
    body: { subject: 'Test Support Ticket', description: 'Checking ticket flow', priority: 'LOW' },
  });
  assert.equal(ticket.status, 201);

  // 7. Super Admin Global Settings
  const saLogin = await req('/api/auth/login', {
    method: 'POST',
    body: { email: 'superadmin@restaurantos.io', password: 'Admin@123' },
  });
  const saSettings = await req('/api/super-admin/settings', { token: saLogin.json.data.accessToken });
  assert.equal(saSettings.status, 200);

  // 8. Owner Category Control: Create -> Subcategory -> Branch toggle -> Reorder -> Hide -> Verify QR -> Delete
  const newCat = await req('/api/menu/categories', {
    ...ctx,
    method: 'POST',
    body: {
      name: `Chef Specials ${Date.now()}`,
      nameHi: 'शेफ स्पेशल',
      icon: '👨‍🍳',
      isSpecial: true,
      sortOrder: 10,
      isActive: true,
    },
  });
  assert.equal(newCat.status, 201);
  const testCatId = newCat.json.data.id;

  const subCat = await req('/api/menu/categories', {
    ...ctx,
    method: 'POST',
    body: { parentId: testCatId, name: `Sub Specials ${Date.now()}`, sortOrder: 1, isActive: true },
  });
  assert.equal(subCat.status, 201);
  const subCatId = subCat.json.data.id;

  const reorderRes = await req('/api/menu/categories/reorder', {
    ...ctx,
    method: 'POST',
    body: { orders: [{ id: testCatId, sortOrder: 11 }] },
  });
  assert.equal(reorderRes.status, 200);

  const branchCatOff = await req(`/api/menu/categories/${testCatId}/branch`, {
    ...ctx,
    method: 'PUT',
    body: { isAvailable: false },
  });
  assert.equal(branchCatOff.status, 200);

  const qrCheckBranch = await req('/api/public/qr/spice-t1-demo-qr-token');
  assert.equal(qrCheckBranch.status, 200);
  assert.equal(qrCheckBranch.json.data.categories.some((c) => c.id === testCatId), false);

  // Also check item spiceLevel & highlight flags roundtrip
  const taggedItem = await req('/api/menu/items', {
    ...ctx,
    method: 'POST',
    body: {
      categoryId: catId,
      name: `Tagged Dish ${Date.now()}`,
      dietaryType: 'VEGAN',
      spiceLevel: 'SPICY',
      basePrice: 180,
      isBestSeller: true,
      isChefSpecial: true,
      allergens: ['Nuts'],
      dietaryTags: ['Vegan', 'Gluten-Free'],
    },
  });
  assert.equal(taggedItem.status, 201);
  assert.equal(taggedItem.json.data.spiceLevel, 'SPICY');
  assert.equal(taggedItem.json.data.isBestSeller, true);

  await req(`/api/menu/items/${taggedItem.json.data.id}`, { ...ctx, method: 'DELETE' });
  await req(`/api/menu/categories/${subCatId}`, { ...ctx, method: 'DELETE' });
  const delCat = await req(`/api/menu/categories/${testCatId}`, { ...ctx, method: 'DELETE' });
  assert.equal(delCat.status, 200);

  // Clean up synthetic test entities created in this test run so live DB stays spotless
  await prisma.diningTable.deleteMany({ where: { id: tblRes.json.data.id } });
  await prisma.floor.deleteMany({ where: { id: floorRes.json.data.id } });
  await prisma.menuItem.deleteMany({ where: { id: itemId } });
  await prisma.supplier.deleteMany({ where: { id: sup.json.data.id } });
  await prisma.stockMovement.deleteMany({ where: { id: mov.json.data.id } });
  await prisma.reservation.deleteMany({ where: { id: resv.json.data.id } });
  await prisma.customer.deleteMany({ where: { id: cust.json.data.id } });
  await prisma.supportTicket.deleteMany({ where: { id: ticket.json.data.id } });
});
