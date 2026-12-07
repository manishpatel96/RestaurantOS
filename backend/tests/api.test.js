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
  const addr = server.address();
  baseUrl = `http://127.0.0.1:${addr.port}`;
});

test.after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

async function apiReq(path, { method = 'GET', token, restaurantId, branchId, body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (restaurantId) headers['X-Restaurant-Id'] = String(restaurantId);
  if (branchId) headers['X-Branch-Id'] = String(branchId);

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const json = await res.json();
  return { status: res.status, json };
}

test('1. Health endpoint works', async () => {
  const { status, json } = await apiReq('/api/health');
  assert.equal(status, 200);
  assert.equal(json.success, true);
});

test('2. Multi-tenant isolation blocks cross-tenant access', async () => {
  const login = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'owner@spicegarden.in', password: 'Demo@123' },
  });
  assert.equal(login.status, 200);
  const sgToken = login.json.data.accessToken;
  const sgId = login.json.data.activeTenant.restaurantId;

  const fpLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'owner@foodpalace.in', password: 'Demo@123' },
  });
  assert.equal(fpLogin.status, 200);
  const fpId = fpLogin.json.data.activeTenant.restaurantId;
  assert.notEqual(sgId, fpId);

  // Attempt to access Food Palace using Spice Garden owner's token
  const crossAccess = await apiReq('/api/menu', {
    token: sgToken,
    restaurantId: fpId,
  });
  assert.equal(crossAccess.status, 403);
  assert.equal(crossAccess.json.code, 'TENANT_FORBIDDEN');
});

test('3. RBAC blocks Waiter from refunds and Cashier from kitchen config', async () => {
  const waiterLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'waiter@spicegarden.in', password: 'Demo@123' },
  });
  assert.equal(waiterLogin.status, 200);
  const waiterToken = waiterLogin.json.data.accessToken;
  const sgId = waiterLogin.json.data.activeTenant.restaurantId;
  const sgBranch = waiterLogin.json.data.activeTenant.branches[0].id;

  const refundAttempt = await apiReq('/api/billing/refunds', {
    method: 'POST',
    token: waiterToken,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { billId: 1, paymentId: 1, amount: 10, reason: 'unauthorized' },
  });
  assert.equal(refundAttempt.status, 403);
  assert.equal(refundAttempt.json.code, 'PERMISSION_DENIED');

  const cashierLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'cashier@spicegarden.in', password: 'Demo@123' },
  });
  assert.equal(cashierLogin.status, 200);
  const cashierToken = cashierLogin.json.data.accessToken;

  const kdsConfigAttempt = await apiReq('/api/kitchen/stations', {
    method: 'POST',
    token: cashierToken,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { code: 'TEST', name: 'Test Station' },
  });
  assert.equal(kdsConfigAttempt.status, 403);
  assert.equal(kdsConfigAttempt.json.code, 'PERMISSION_DENIED');
});

test('4. End-to-End QR Order -> KDS Ready -> GST Bill -> Payment', async () => {
  // Fetch public QR menu
  const qrRes = await apiReq('/api/public/qr/spice-t1-demo-qr-token');
  assert.equal(qrRes.status, 200);
  const menuItem = qrRes.json.data.menuItems[0];
  assert.ok(menuItem?.id);

  // Place QR order
  const qrOrder = await apiReq('/api/public/qr/spice-t1-demo-qr-token/orders', {
    method: 'POST',
    body: {
      customerName: 'Test Guest',
      items: [{ menuItemId: menuItem.id, quantity: 1 }],
    },
  });
  assert.equal(qrOrder.status, 201);
  const orderId = qrOrder.json.data.id;
  const ticketItemId = qrOrder.json.data.kitchenTickets[0].items[0].id;

  // Chef marks item READY on KDS
  const chefLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'chef@spicegarden.in', password: 'Demo@123' },
  });
  const chefToken = chefLogin.json.data.accessToken;
  const sgId = chefLogin.json.data.activeTenant.restaurantId;
  const sgBranch = chefLogin.json.data.activeTenant.branches[0].id;

  const kdsUpdate = await apiReq(`/api/kitchen/ticket-items/${ticketItemId}/status`, {
    method: 'PATCH',
    token: chefToken,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { status: 'READY' },
  });
  assert.equal(kdsUpdate.status, 200);
  assert.equal(kdsUpdate.json.data.updatedOrder.status, 'READY');

  // Cashier generates bill & collects payment
  const cashierLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'cashier@spicegarden.in', password: 'Demo@123' },
  });
  const cashierToken = cashierLogin.json.data.accessToken;

  const billRes = await apiReq('/api/billing/bills', {
    method: 'POST',
    token: cashierToken,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { orderId },
  });
  assert.equal(billRes.status, 201);
  const bill = billRes.json.data;
  assert.ok(Number(bill.grandTotal) > 0);

  const payRes = await apiReq(`/api/billing/bills/${bill.id}/payments`, {
    method: 'POST',
    token: cashierToken,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { method: 'UPI', amount: Number(bill.grandTotal), referenceNo: 'TEST-UPI-01' },
  });
  assert.equal(payRes.status, 201);
  assert.equal(payRes.json.data.bill.status, 'PAID');
});

test('5. Super Admin overview returns platform stats', async () => {
  const saLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'superadmin@restaurantos.io', password: 'Admin@123' },
  });
  assert.equal(saLogin.status, 200);
  const overview = await apiReq('/api/super-admin/overview', {
    token: saLogin.json.data.accessToken,
  });
  assert.equal(overview.status, 200);
  assert.ok(overview.json.data.stats.totalRestaurants >= 2);
});

test('6. Append items to open order, split bill by item, and submit QR feedback', async () => {
  const ownerLogin = await apiReq('/api/auth/login', {
    method: 'POST',
    body: { email: 'owner@spicegarden.in', password: 'Demo@123' },
  });
  const token = ownerLogin.json.data.accessToken;
  const sgId = ownerLogin.json.data.activeTenant.restaurantId;
  const sgBranch = ownerLogin.json.data.activeTenant.branches[0].id;

  const menuRes = await apiReq('/api/menu', { token, restaurantId: sgId, branchId: sgBranch });
  const itemA = menuRes.json.data.items[0];
  const itemB = menuRes.json.data.items[1];

  const orderRes = await apiReq('/api/orders', {
    method: 'POST',
    token,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { orderType: 'TAKEAWAY', items: [{ menuItemId: itemA.id, quantity: 1 }] },
  });
  assert.equal(orderRes.status, 201);
  const orderId = orderRes.json.data.id;

  // Append second item to same open order
  const appendRes = await apiReq(`/api/orders/${orderId}/items`, {
    method: 'POST',
    token,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { items: [{ menuItemId: itemB.id, quantity: 1 }] },
  });
  assert.equal(appendRes.status, 201);
  assert.equal(appendRes.json.data.items.length, 2);

  // Generate bill and split by ITEM
  const billRes = await apiReq('/api/billing/bills', {
    method: 'POST',
    token,
    restaurantId: sgId,
    branchId: sgBranch,
    body: { orderId },
  });
  assert.equal(billRes.status, 201);
  const bill = billRes.json.data;

  const splitRes = await apiReq(`/api/billing/bills/${bill.id}/split`, {
    method: 'POST',
    token,
    restaurantId: sgId,
    branchId: sgBranch,
    body: {
      splitType: 'ITEM',
      parts: [
        { label: 'Guest 1', billItemIds: [bill.items[0].id] },
        { label: 'Guest 2', billItemIds: [bill.items[1].id] },
      ],
    },
  });
  assert.equal(splitRes.status, 201);
  assert.equal(splitRes.json.data.length, 2);

  // Submit QR feedback and verify it appears in customer feedback list
  const fbRes = await apiReq('/api/public/qr/spice-t1-demo-qr-token/feedback', {
    method: 'POST',
    body: { guestName: 'Integration Guest', rating: 5, comment: 'Great Paneer Tikka!' },
  });
  assert.equal(fbRes.status, 201);

  const listFb = await apiReq('/api/customers/feedback', {
    token,
    restaurantId: sgId,
    branchId: sgBranch,
  });
  assert.equal(listFb.status, 200);
  assert.ok(listFb.json.data.some((f) => f.guestName === 'Integration Guest'));
});
