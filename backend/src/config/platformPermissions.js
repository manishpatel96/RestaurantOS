export const PLATFORM_PERMISSIONS = [
  // Dashboard & Overview
  { code: 'dashboard.view', module: 'dashboard', description: 'View Platform Super Admin overview metrics' },

  // Business / Tenant Management
  { code: 'tenants.view', module: 'tenants', description: 'View registered restaurants, branches, and usage' },
  { code: 'tenants.create', module: 'tenants', description: 'Create restaurants manually and onboard tenants' },
  { code: 'tenants.update', module: 'tenants', description: 'Edit restaurant profile, limits, and verification' },
  { code: 'tenants.suspend', module: 'tenants', description: 'Activate, suspend, or expire restaurant accounts' },
  { code: 'tenants.delete', module: 'tenants', description: 'Delete restaurant tenants (controlled deletion)' },
  { code: 'tenants.impersonate', module: 'tenants', description: 'Start logged support session as restaurant' },

  // Platform Staff & RBAC
  { code: 'platform_users.view', module: 'platform_users', description: 'View platform staff & active sessions' },
  { code: 'platform_users.create', module: 'platform_users', description: 'Create and invite platform staff accounts' },
  { code: 'platform_users.update', module: 'platform_users', description: 'Edit staff roles, MFA, and expiry' },
  { code: 'platform_users.deactivate', module: 'platform_users', description: 'Suspend staff or revoke sessions' },
  { code: 'roles.view', module: 'roles', description: 'View platform roles and permission matrix' },
  { code: 'roles.create', module: 'roles', description: 'Create custom platform roles' },
  { code: 'roles.update', module: 'roles', description: 'Modify platform role permissions' },
  { code: 'roles.assign', module: 'roles', description: 'Assign roles to platform staff' },

  // Subscriptions & Financial Management
  { code: 'subscriptions.view', module: 'subscriptions', description: 'View SaaS plans and tenant subscriptions' },
  { code: 'subscriptions.create', module: 'subscriptions', description: 'Create SaaS plans and assign subscriptions' },
  { code: 'subscriptions.update', module: 'subscriptions', description: 'Update plan limits, pricing, and renewals' },
  { code: 'subscriptions.cancel', module: 'subscriptions', description: 'Cancel or expire tenant subscriptions' },
  { code: 'billing.view', module: 'billing', description: 'View platform invoices and gateway transactions' },
  { code: 'billing.manage', module: 'billing', description: 'Generate invoices and reconcile payments' },
  { code: 'billing.refund.request', module: 'billing', description: 'Request platform subscription refunds' },
  { code: 'billing.refund.approve', module: 'billing', description: 'Approve and process platform refunds' },

  // Support Center
  { code: 'support.view', module: 'support', description: 'View support tickets across restaurants' },
  { code: 'support.assign', module: 'support', description: 'Assign and prioritize support tickets' },
  { code: 'support.reply', module: 'support', description: 'Reply and add resolution notes' },
  { code: 'support.close', module: 'support', description: 'Resolve or close support tickets' },

  // Analytics & Reports
  { code: 'analytics.view', module: 'analytics', description: 'View MRR, ARR, churn, and usage analytics' },
  { code: 'analytics.export', module: 'analytics', description: 'Export platform reports as CSV' },

  // Marketing, CMS & Integrations
  { code: 'marketing.view', module: 'marketing', description: 'View announcements and campaigns' },
  { code: 'marketing.manage', module: 'marketing', description: 'Publish platform-wide announcements' },
  { code: 'cms.manage', module: 'cms', description: 'Manage landing, pricing, FAQ, and legal content' },
  { code: 'integrations.view', module: 'integrations', description: 'View payment, SMS, WhatsApp, and webhooks' },
  { code: 'integrations.manage', module: 'integrations', description: 'Configure gateways, API keys, and rate limits' },

  // Monitoring, Security & Settings
  { code: 'system.health.view', module: 'system', description: 'View API health, DB status, and queues' },
  { code: 'system.maintenance.manage', module: 'system', description: 'Toggle maintenance mode and backups' },
  { code: 'settings.view', module: 'settings', description: 'View global platform settings and policies' },
  { code: 'settings.update', module: 'settings', description: 'Modify localization, tax, and security policies' },
  { code: 'audit_logs.view', module: 'audit', description: 'Inspect immutable security and admin audit logs' },
  { code: 'audit_logs.export', module: 'audit', description: 'Export security and audit records' },
];

export const PLATFORM_ROLE_TEMPLATES = [
  {
    code: 'SUPER_ADMIN',
    name: 'Platform Super Admin',
    description: 'Highest authority with full control over tenants, staff, RBAC, billing approvals, and security',
    permissions: PLATFORM_PERMISSIONS.map((p) => p.code),
  },
  {
    code: 'PLATFORM_ADMIN',
    name: 'Platform Admin',
    description: 'Delegated platform operations across tenants, staff, subscriptions, and support',
    permissions: [
      'dashboard.view',
      'tenants.view', 'tenants.create', 'tenants.update', 'tenants.suspend', 'tenants.impersonate',
      'platform_users.view', 'platform_users.create', 'platform_users.update',
      'roles.view',
      'subscriptions.view', 'subscriptions.create', 'subscriptions.update', 'subscriptions.cancel',
      'billing.view',
      'support.view', 'support.assign', 'support.reply', 'support.close',
      'analytics.view', 'analytics.export',
      'marketing.view', 'marketing.manage', 'cms.manage',
      'integrations.view', 'system.health.view', 'settings.view', 'audit_logs.view',
    ],
  },
  {
    code: 'FINANCE_ADMIN',
    name: 'Finance Admin',
    description: 'Manage SaaS plans, invoices, settlements, refund requests, and financial analytics',
    permissions: [
      'dashboard.view', 'tenants.view',
      'subscriptions.view', 'subscriptions.create', 'subscriptions.update',
      'billing.view', 'billing.manage', 'billing.refund.request',
      'analytics.view', 'analytics.export', 'integrations.view', 'audit_logs.view',
    ],
  },
  {
    code: 'SUPPORT_MANAGER',
    name: 'Support Manager',
    description: 'Oversee helpdesk queues, tenant diagnostics, and controlled support sessions',
    permissions: [
      'dashboard.view', 'tenants.view', 'tenants.impersonate',
      'subscriptions.view', 'billing.view',
      'support.view', 'support.assign', 'support.reply', 'support.close',
      'analytics.view',
    ],
  },
  {
    code: 'SUPPORT_AGENT',
    name: 'Support Agent',
    description: 'Handle assigned restaurant tickets and view basic tenant health',
    permissions: ['dashboard.view', 'tenants.view', 'subscriptions.view', 'support.view', 'support.reply'],
  },
  {
    code: 'TECHNICAL_ADMIN',
    name: 'Technical Admin',
    description: 'Monitor infrastructure health, API gateways, webhooks, and maintenance mode',
    permissions: [
      'dashboard.view', 'tenants.view', 'analytics.view',
      'integrations.view', 'integrations.manage',
      'system.health.view', 'system.maintenance.manage',
      'settings.view', 'audit_logs.view',
    ],
  },
  {
    code: 'SECURITY_AUDITOR',
    name: 'Security Auditor',
    description: 'Review platform audit trails, sessions, and security compliance (read-only on business data)',
    permissions: [
      'dashboard.view', 'tenants.view', 'platform_users.view', 'platform_users.deactivate',
      'roles.view', 'subscriptions.view', 'billing.view', 'support.view',
      'analytics.view', 'system.health.view', 'settings.view',
      'audit_logs.view', 'audit_logs.export',
    ],
  },
  {
    code: 'READ_ONLY_AUDITOR',
    name: 'Read-only Auditor',
    description: 'View-only access across approved platform dashboards, financials, and audit logs',
    permissions: [
      'dashboard.view', 'tenants.view', 'platform_users.view', 'roles.view',
      'subscriptions.view', 'billing.view', 'support.view', 'analytics.view',
      'system.health.view', 'settings.view', 'audit_logs.view',
    ],
  },
];
