# RestaurantOS — Complete Multi-Tenant SaaS Restaurant Management System

Built with **React + Vite + Tailwind CSS + Recharts + Socket.IO + i18next (EN/HI)** and **Node.js + Express + Prisma + MySQL**.

## Architecture & Modules
- **Multi-Tenant SaaS Security**: Strict `restaurant_id` & `branch_id` isolation enforced server-side via JWT + `RestaurantMembership` + `BranchUserAssignment` + RBAC permission checks.
- **Super Admin SaaS Console**: Manage restaurants (Activate/Suspend), Subscription plans, MRR/revenue, support tickets, and global audit logs.
- **POS & Order Management**: Dine-in, Takeaway, Delivery, Walk-in & QR orders with variants, add-ons, notes, and permission-checked cancellations.
- **Kitchen Display System (KDS)**: Real-time Socket.IO ticket routing across stations (Tandoor, Curry, Main Kitchen, Beverage Bar). Order becomes `READY` only when all station items are ready.
- **Tables & Secure QR Ordering (`/qr/:token`)**: Cryptographic random QR tokens, live table status, merge/transfer tables, guest Call Waiter / Request Bill alerts.
- **Billing & Payments**: Auto GST (CGST/SGST), coupons, service charges, split bill, partial payments, Razorpay webhook idempotency, permission-gated refunds, and printable tax invoices.
- **Inventory & Recipes**: Branch stock balances, low-stock alerts, suppliers, purchase orders & goods receiving, and automatic recipe-based stock deduction on order placement.

## Running Locally

### 1. Backend (`http://localhost:5001`)
```bash
cd backend
npm install
npx prisma generate
npx prisma db push
npm run prisma:seed
npm run dev
```

### 2. Frontend (`http://localhost:5173`)
```bash
cd frontend
npm install
npm run dev
```

### Demo Accounts
- **Super Admin**: `superadmin@restaurantos.io` / `Admin@123`
- **Spice Garden (Owner)**: `owner@spicegarden.in` / `Demo@123`
- **Spice Garden (Cashier)**: `cashier@spicegarden.in` / `Demo@123`
- **Spice Garden (Waiter)**: `waiter@spicegarden.in` / `Demo@123`
- **Spice Garden (Chef/KDS)**: `chef@spicegarden.in` / `Demo@123`
- **Spice Garden (Inventory)**: `inventory@spicegarden.in` / `Demo@123`
- **Food Palace (Tenant 2 Owner)**: `owner@foodpalace.in` / `Demo@123`
- **Customer QR Demo**: `http://localhost:5173/qr/spice-t1-demo-qr-token`
