export const ALL_PERMISSIONS = [
  // Restaurant & Branches
  { code: 'restaurant.view', module: 'restaurant', description: 'View restaurant settings' },
  { code: 'restaurant.manage', module: 'restaurant', description: 'Update restaurant profile and settings' },
  { code: 'branch.view', module: 'branch', description: 'View branches' },
  { code: 'branch.manage', module: 'branch', description: 'Create and edit branches' },
  { code: 'staff.view', module: 'staff', description: 'View staff and roles' },
  { code: 'staff.manage', module: 'staff', description: 'Manage staff, roles and permissions' },

  // Tables & QR
  { code: 'table.view', module: 'tables', description: 'View floors and tables' },
  { code: 'table.manage', module: 'tables', description: 'Create, merge, transfer tables and QR codes' },

  // Menu
  { code: 'menu.view', module: 'menu', description: 'View menu categories and items' },
  { code: 'menu.manage', module: 'menu', description: 'Create and edit menu items, variants, add-ons' },

  // POS & Orders
  { code: 'order.view', module: 'orders', description: 'View orders' },
  { code: 'order.create', module: 'orders', description: 'Create and modify orders' },
  { code: 'order.cancel', module: 'orders', description: 'Cancel orders' },

  // Kitchen
  { code: 'kitchen.view', module: 'kitchen', description: 'View KDS tickets' },
  { code: 'kitchen.update', module: 'kitchen', description: 'Update preparation status on KDS' },
  { code: 'kitchen.config', module: 'kitchen', description: 'Configure kitchen stations and item routing' },

  // Billing & Payments
  { code: 'billing.view', module: 'billing', description: 'View bills and payments' },
  { code: 'billing.create', module: 'billing', description: 'Generate bills and split bills' },
  { code: 'payment.collect', module: 'billing', description: 'Collect cash/UPI/card payments' },
  { code: 'payment.refund', module: 'billing', description: 'Approve and process refunds' },
  { code: 'billing.config', module: 'billing', description: 'Configure tax rates and discounts' },

  // Inventory
  { code: 'inventory.view', module: 'inventory', description: 'View stock and ingredients' },
  { code: 'inventory.manage', module: 'inventory', description: 'Manage stock movements, suppliers, POs and recipes' },

  // Customers & Reservations
  { code: 'customer.view', module: 'customers', description: 'View customers and reservations' },
  { code: 'customer.manage', module: 'customers', description: 'Manage customers and reservations' },

  // Reports & Expenses
  { code: 'reports.view', module: 'reports', description: 'View sales, GST, and analytics reports' },
  { code: 'expense.manage', module: 'reports', description: 'Record and manage branch expenses' },
];

export const ROLE_TEMPLATES = [
  {
    code: 'RESTAURANT_OWNER',
    name: 'Restaurant Owner',
    description: 'Full control over restaurant, all branches, billing, staff, and reports',
    permissions: ALL_PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'RESTAURANT_ADMIN',
    name: 'Restaurant Admin',
    description: 'Manage staff, menu, reports, and restaurant operations across branches',
    permissions: ALL_PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'BRANCH_MANAGER',
    name: 'Branch Manager',
    description: 'Manage assigned branch operations, staff shifts, orders, billing, and inventory',
    permissions: [
      'restaurant.view', 'branch.view', 'staff.view', 'staff.manage',
      'table.view', 'table.manage', 'menu.view', 'menu.manage',
      'order.view', 'order.create', 'order.cancel',
      'kitchen.view', 'kitchen.update', 'kitchen.config',
      'billing.view', 'billing.create', 'payment.collect', 'payment.refund', 'billing.config',
      'inventory.view', 'inventory.manage', 'customer.view', 'customer.manage',
      'reports.view', 'expense.manage',
    ],
  },
  {
    code: 'CASHIER',
    name: 'Cashier',
    description: 'POS billing, order creation, and payment collection (no kitchen config or refunds)',
    permissions: [
      'table.view', 'menu.view', 'order.view', 'order.create',
      'billing.view', 'billing.create', 'payment.collect',
      'customer.view', 'customer.manage',
    ],
  },
  {
    code: 'WAITER',
    name: 'Waiter',
    description: 'Tables, dine-in orders, and guest service requests (no refunds or billing config)',
    permissions: [
      'table.view', 'table.manage', 'menu.view',
      'order.view', 'order.create', 'kitchen.view',
      'billing.view', 'customer.view',
    ],
  },
  {
    code: 'KITCHEN_STAFF',
    name: 'Kitchen Staff',
    description: 'Kitchen Display System tickets and preparation status updates',
    permissions: ['menu.view', 'order.view', 'kitchen.view', 'kitchen.update'],
  },
  {
    code: 'INVENTORY_MANAGER',
    name: 'Inventory Manager',
    description: 'Stock, ingredients, recipes, suppliers, and purchase orders',
    permissions: ['menu.view', 'inventory.view', 'inventory.manage', 'reports.view', 'expense.manage'],
  },
];
