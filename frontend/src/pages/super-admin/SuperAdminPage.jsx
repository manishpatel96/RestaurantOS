import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Building2,
  Users,
  CreditCard,
  Activity,
  CheckCircle2,
  Ban,
  Plus,
  Shield,
  ShieldCheck,
  Search,
  Download,
  LogIn,
  Trash2,
  Edit3,
  LifeBuoy,
  Megaphone,
  Plug,
  Server,
  FileSearch,
  Settings,
  Receipt,
  RotateCcw,
  KeyRound,
  AlertTriangle,
  RefreshCw,
  Palette,
} from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, StatCard } from '../../components/ui/Primitives';
import { WhiteLabelBrandEditor } from '../../components/branding/WhiteLabelBrandEditor';
import { fileToDataUrl, resolveAssetUrl } from '../../utils/brandingTheme';

const makeEmptyOnboardForm = () => ({
  whiteLabelEnabled: true,
  restaurantName: '',
  legalBusinessName: '',
  businessType: 'Independent Restaurant',
  gstNumber: '',
  panNumber: '',
  businessEmail: '',
  contactPhone: '',
  websiteUrl: '',
  country: 'India',
  state: '',
  city: '',
  postalCode: '',
  address: '',
  logoUrl: null,
  faviconUrl: null,
  coverImageUrl: null,
  primaryColor: '#F97316',
  secondaryColor: '#171923',
  accentColor: '#F59E0B',
  fontFamily: 'Plus Jakarta Sans',
  description: '',
  socialLinks: { instagram: '', google: '' },
  customDomain: '',
  hidePlatformBranding: false,
  customInvoiceBranding: true,
  branchName: '',
  branchCode: 'MAIN',
  branchAddress: '',
  branchPhone: '',
  planId: '',
  trialDays: 14,
  startDate: new Date().toISOString().slice(0, 10),
  endsAt: '',
  maxBranchesOverride: '',
  maxStaffOverride: '',
  subscriptionStatus: 'TRIAL',
  ownerName: '',
  ownerEmail: '',
  ownerPhone: '',
  ownerPassword: '',
  isVerified: true,
});

function exportRowsCsv(filename, headers, rows, showToast) {
  const csv = [headers, ...rows]
    .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
    .join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
  showToast?.(`Exported ${filename}`, 'success');
}

export function SuperAdminPage() {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const showToast = useUiStore((s) => s.showToast);
  const { hasPlatformPermission, startSupportSession, platformProfile } = useAuthStore();

  const rawSection = location.pathname.replace(/^\/platform\/?/, '').split('/')[0] || 'dashboard';
  const sectionAliases = {
    plans: 'subscriptions',
    roles: 'users',
    audit: 'security',
  };
  const section = sectionAliases[rawSection] || rawSection;

  // Filters & search
  const [tenantSearch, setTenantSearch] = useState('');
  const [tenantStatusFilter, setTenantStatusFilter] = useState('ALL');
  const [auditSearch, setAuditSearch] = useState('');
  const [ticketFilter, setTicketFilter] = useState('ALL');

  // Modals
  const [onboardModal, setOnboardModal] = useState(false);
  const [editTenant, setEditTenant] = useState(null);
  const [brandTenant, setBrandTenant] = useState(null);
  const [deleteTenant, setDeleteTenant] = useState(null);
  const [subModal, setSubModal] = useState(null);
  const [supportModal, setSupportModal] = useState(null);
  const [planModal, setPlanModal] = useState(false);
  const [staffModal, setStaffModal] = useState(false);
  const [roleModal, setRoleModal] = useState(false);
  const [permModalRole, setPermModalRole] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(false);
  const [refundInvModal, setRefundInvModal] = useState(null);
  const [ticketModal, setTicketModal] = useState(null);
  const [announceModal, setAnnounceModal] = useState(false);

  // Forms
  const [onboardForm, setOnboardForm] = useState(makeEmptyOnboardForm);
  const [editTenantForm, setEditTenantForm] = useState({
    name: '',
    legalBusinessName: '',
    businessType: '',
    gstNumber: '',
    panNumber: '',
    email: '',
    phone: '',
    websiteUrl: '',
    country: 'India',
    state: '',
    city: '',
    postalCode: '',
    address: '',
    whiteLabelEnabled: true,
    isVerified: true,
  });
  const [brandEditForm, setBrandEditForm] = useState({
    whiteLabelEnabled: true,
    logoUrl: null,
    faviconUrl: null,
    coverImageUrl: null,
    primaryColor: '#F97316',
    secondaryColor: '#171923',
    accentColor: '#F59E0B',
    fontFamily: 'Plus Jakarta Sans',
    description: '',
    socialLinks: {},
    customDomain: '',
    hidePlatformBranding: false,
    customInvoiceBranding: true,
  });
  const [subForm, setSubForm] = useState({ planId: '', status: 'ACTIVE', months: 1, amountPaid: 2999 });
  const [supportForm, setSupportForm] = useState({ reason: '', mode: 'READ_ONLY', durationMinutes: 30 });
  const [planForm, setPlanForm] = useState({
    code: '',
    name: '',
    price: 2999,
    cycle: 'MONTHLY',
    maxBranches: 3,
    maxStaff: 30,
    description: '',
  });
  const [staffForm, setStaffForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    password: '',
    roleId: '',
    department: 'Platform Operations',
    mfaRequired: false,
    accessExpiresAt: '',
  });
  const [roleForm, setRoleForm] = useState({ code: '', name: '', description: '', permissionIds: [] });
  const [selectedPermIds, setSelectedPermIds] = useState([]);
  const [invoiceForm, setInvoiceForm] = useState({ restaurantId: '', amount: 2999, taxRatePercent: 18, status: 'PAID', notes: '' });
  const [refundReason, setRefundReason] = useState('');
  const [ticketForm, setTicketForm] = useState({ status: 'RESOLVED', priority: 'MEDIUM', resolution: '' });
  const [announceForm, setAnnounceForm] = useState({ title: '', message: '', severity: 'INFO', targetType: 'ALL' });
  const [settingForm, setSettingForm] = useState({ key: '', value: '', description: '' });

  // Permission-gated Queries (prevents 403 noise for delegated roles)
  const canOverview = hasPlatformPermission('dashboard.view', 'analytics.view');
  const canTenants = hasPlatformPermission('tenants.view');
  const canPlans = hasPlatformPermission('subscriptions.view');
  const canBilling = hasPlatformPermission('billing.view');
  const canSupport = hasPlatformPermission('support.view');
  const canUsers = hasPlatformPermission('platform_users.view');
  const canRoles = hasPlatformPermission('roles.view');
  const canMarketing = hasPlatformPermission('marketing.view');
  const canHealth = hasPlatformPermission('system.health.view');
  const canAudit = hasPlatformPermission('audit_logs.view');
  const canSettings = hasPlatformPermission('settings.view', 'cms.manage', 'integrations.view');

  const { data: overview, isFetching: overviewFetching, refetch: refetchOverview } = useQuery({
    queryKey: ['sa-overview'],
    queryFn: async () => (await api.get('/platform/overview')).data.data,
    enabled: canOverview,
  });

  const { data: restaurants = [], refetch: refetchRestaurants } = useQuery({
    queryKey: ['sa-restaurants'],
    queryFn: async () => (await api.get('/platform/restaurants')).data.data,
    enabled: canTenants,
  });

  const { data: plans = [] } = useQuery({
    queryKey: ['sa-plans'],
    queryFn: async () => (await api.get('/platform/plans')).data.data,
    enabled: canPlans,
  });

  const { data: subscriptions = [] } = useQuery({
    queryKey: ['sa-subscriptions'],
    queryFn: async () => (await api.get('/platform/subscriptions')).data.data,
    enabled: canPlans && section === 'subscriptions',
  });

  const { data: invoices = [] } = useQuery({
    queryKey: ['sa-invoices'],
    queryFn: async () => (await api.get('/platform/invoices')).data.data,
    enabled: canBilling && (section === 'billing' || section === 'analytics'),
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['sa-tickets'],
    queryFn: async () => (await api.get('/platform/tickets')).data.data,
    enabled: canSupport,
  });

  const { data: platformUsers = [] } = useQuery({
    queryKey: ['sa-platform-users'],
    queryFn: async () => (await api.get('/platform/platform-users')).data.data,
    enabled: canUsers && section === 'users',
  });

  const { data: rolesData } = useQuery({
    queryKey: ['sa-roles'],
    queryFn: async () => (await api.get('/platform/roles')).data.data,
    enabled: canRoles && (section === 'users' || staffModal),
  });

  const { data: announcements = [] } = useQuery({
    queryKey: ['sa-announcements'],
    queryFn: async () => (await api.get('/platform/announcements')).data.data,
    enabled: canMarketing && section === 'marketing',
  });

  const { data: monitoring, refetch: refetchMonitoring } = useQuery({
    queryKey: ['sa-monitoring'],
    queryFn: async () => (await api.get('/platform/monitoring')).data.data,
    enabled: canHealth && (section === 'monitoring' || section === 'dashboard'),
  });

  const { data: logs = [] } = useQuery({
    queryKey: ['sa-logs'],
    queryFn: async () => (await api.get('/platform/audit-logs')).data.data,
    enabled: canAudit && (section === 'security' || section === 'dashboard'),
  });

  const { data: activeSessions = [] } = useQuery({
    queryKey: ['sa-sessions'],
    queryFn: async () => (await api.get('/platform/sessions')).data.data,
    enabled: (canAudit || canUsers) && section === 'security',
  });

  const { data: supportSessions = [] } = useQuery({
    queryKey: ['sa-support-sessions'],
    queryFn: async () => (await api.get('/platform/support-sessions')).data.data,
    enabled: (canAudit || hasPlatformPermission('tenants.impersonate')) && section === 'security',
  });

  const { data: globalSettings = [] } = useQuery({
    queryKey: ['sa-settings'],
    queryFn: async () => (await api.get('/platform/settings')).data.data,
    enabled: canSettings,
  });

  // Mutations
  const onboardMut = useMutation({
    mutationFn: (payload) => {
      const clean = {
        ...payload,
        planId: payload.planId ? Number(payload.planId) : undefined,
        trialDays: Number(payload.trialDays ?? 14),
        maxBranchesOverride: payload.maxBranchesOverride ? Number(payload.maxBranchesOverride) : null,
        maxStaffOverride: payload.maxStaffOverride ? Number(payload.maxStaffOverride) : null,
        endsAt: payload.endsAt || null,
        startDate: payload.startDate || null,
      };
      return api.post('/platform/restaurants', clean);
    },
    onSuccess: () => {
      setOnboardModal(false);
      setOnboardForm(makeEmptyOnboardForm());
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      qc.invalidateQueries({ queryKey: ['sa-overview'] });
      showToast('White-label restaurant tenant onboarded!', 'success');
    },
  });

  const updateTenantMut = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/platform/restaurants/${id}`, payload),
    onSuccess: () => {
      setEditTenant(null);
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      showToast('Restaurant details updated!', 'success');
    },
  });

  const updateBrandingMut = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/platform/restaurants/${id}/branding`, payload),
    onSuccess: () => {
      setBrandTenant(null);
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      showToast('Tenant white-label branding updated!', 'success');
    },
  });

  const handlePlatformAssetUpload = async (scopeId, setter, kind, file) => {
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api.post('/platform/branding/upload', {
        scopeId: String(scopeId || 'onboarding'),
        kind,
        dataUrl,
      });
      const url = res.data.data.url;
      const fieldMap = { logo: 'logoUrl', favicon: 'faviconUrl', cover: 'coverImageUrl' };
      setter((prev) => ({ ...prev, [fieldMap[kind]]: url }));
      showToast(`${kind.toUpperCase()} uploaded`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Upload failed', 'error');
    }
  };

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/platform/restaurants/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      qc.invalidateQueries({ queryKey: ['sa-overview'] });
      showToast(`Restaurant marked ${vars.status}`, 'success');
    },
  });

  const deleteTenantMut = useMutation({
    mutationFn: (id) => api.delete(`/platform/restaurants/${id}`),
    onSuccess: () => {
      setDeleteTenant(null);
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      qc.invalidateQueries({ queryKey: ['sa-overview'] });
      showToast('Tenant deleted', 'success');
    },
    onSettled: () => setDeleteTenant(null),
  });

  const supportMut = useMutation({
    mutationFn: ({ restaurantId, payload }) =>
      api.post(`/platform/restaurants/${restaurantId}/support-sessions`, payload),
    onSuccess: (res) => {
      setSupportModal(null);
      const { supportSession, tenantContext } = res.data.data;
      startSupportSession(supportSession, tenantContext);
      showToast(`Support session (${supportSession.mode}) active for ${tenantContext.name}`, 'success');
      navigate('/dashboard');
    },
  });

  const createPlanMut = useMutation({
    mutationFn: (payload) => api.post('/platform/plans', payload),
    onSuccess: () => {
      setPlanModal(false);
      setPlanForm({ code: '', name: '', price: 2999, cycle: 'MONTHLY', maxBranches: 3, maxStaff: 30, description: '' });
      qc.invalidateQueries({ queryKey: ['sa-plans'] });
      showToast('Subscription plan created!', 'success');
    },
  });

  const assignSubMut = useMutation({
    mutationFn: (payload) => api.post('/platform/subscriptions', payload),
    onSuccess: () => {
      setSubModal(null);
      qc.invalidateQueries({ queryKey: ['sa-restaurants'] });
      qc.invalidateQueries({ queryKey: ['sa-overview'] });
      qc.invalidateQueries({ queryKey: ['sa-subscriptions'] });
      qc.invalidateQueries({ queryKey: ['sa-invoices'] });
      showToast('Subscription assigned & invoiced!', 'success');
    },
  });

  const createStaffMut = useMutation({
    mutationFn: (payload) => api.post('/platform/platform-users', payload),
    onSuccess: () => {
      setStaffModal(false);
      setStaffForm({ fullName: '', email: '', phone: '', password: '', roleId: '', department: 'Platform Operations', mfaRequired: false, accessExpiresAt: '' });
      qc.invalidateQueries({ queryKey: ['sa-platform-users'] });
      showToast('Platform staff account created!', 'success');
    },
  });

  const toggleStaffMut = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/platform/platform-users/${id}`, { isActive }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sa-platform-users'] });
      showToast('Staff account status updated', 'success');
    },
  });

  const revokeUserSessionsMut = useMutation({
    mutationFn: (userId) => api.post(`/platform/platform-users/${userId}/revoke-sessions`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['sa-sessions'] });
      showToast(res.data?.message || 'Sessions revoked', 'success');
    },
  });

  const createRoleMut = useMutation({
    mutationFn: (payload) => api.post('/platform/roles', payload),
    onSuccess: () => {
      setRoleModal(false);
      setRoleForm({ code: '', name: '', description: '', permissionIds: [] });
      qc.invalidateQueries({ queryKey: ['sa-roles'] });
      showToast('Custom platform role created!', 'success');
    },
  });

  const saveRolePermsMut = useMutation({
    mutationFn: ({ roleId, permissionIds }) => api.patch(`/platform/roles/${roleId}/permissions`, { permissionIds }),
    onSuccess: () => {
      setPermModalRole(null);
      qc.invalidateQueries({ queryKey: ['sa-roles'] });
      showToast('Role permissions updated!', 'success');
    },
  });

  const createInvoiceMut = useMutation({
    mutationFn: (payload) => api.post('/platform/invoices', payload),
    onSuccess: () => {
      setInvoiceModal(false);
      qc.invalidateQueries({ queryKey: ['sa-invoices'] });
      showToast('Platform invoice created!', 'success');
    },
  });

  const refundInvMut = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/platform/invoices/${id}/refund`, { reason }),
    onSuccess: () => {
      setRefundInvModal(null);
      setRefundReason('');
      qc.invalidateQueries({ queryKey: ['sa-invoices'] });
      showToast('SaaS invoice refunded!', 'success');
    },
  });

  const ticketMut = useMutation({
    mutationFn: ({ id, payload }) => api.patch(`/platform/tickets/${id}`, payload),
    onSuccess: () => {
      setTicketModal(null);
      qc.invalidateQueries({ queryKey: ['sa-tickets'] });
      qc.invalidateQueries({ queryKey: ['sa-overview'] });
      showToast('Ticket updated!', 'success');
    },
  });

  const announceMut = useMutation({
    mutationFn: (payload) => api.post('/platform/announcements', payload),
    onSuccess: () => {
      setAnnounceModal(false);
      setAnnounceForm({ title: '', message: '', severity: 'INFO', targetType: 'ALL' });
      qc.invalidateQueries({ queryKey: ['sa-announcements'] });
      showToast('Announcement published!', 'success');
    },
  });

  const toggleAnnounceMut = useMutation({
    mutationFn: ({ id, isActive }) => api.patch(`/platform/announcements/${id}`, { isActive }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['sa-announcements'] }),
  });

  const revokeSessionMut = useMutation({
    mutationFn: (id) => api.post(`/platform/sessions/${id}/revoke`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['sa-sessions'] });
      showToast('Token revoked', 'success');
    },
  });

  const saveSettingMut = useMutation({
    mutationFn: (payload) => api.put('/platform/settings', payload),
    onSuccess: () => {
      setSettingForm({ key: '', value: '', description: '' });
      qc.invalidateQueries({ queryKey: ['sa-settings'] });
      qc.invalidateQueries({ queryKey: ['sa-monitoring'] });
      showToast('Platform setting saved!', 'success');
    },
  });

  const stats = overview?.stats || {};
  const roles = rolesData?.roles || [];
  const allPerms = rolesData?.permissions || [];

  const permsByModule = useMemo(() => {
    const groups = {};
    for (const p of allPerms) {
      groups[p.module] = groups[p.module] || [];
      groups[p.module].push(p);
    }
    return groups;
  }, [allPerms]);

  const filteredRestaurants = useMemo(() => {
    const q = tenantSearch.trim().toLowerCase();
    return restaurants.filter((r) => {
      if (tenantStatusFilter !== 'ALL' && r.status !== tenantStatusFilter) return false;
      if (!q) return true;
      return `${r.name} ${r.email || ''} ${r.slug}`.toLowerCase().includes(q);
    });
  }, [restaurants, tenantSearch, tenantStatusFilter]);

  const filteredTickets = useMemo(() => {
    if (ticketFilter === 'ALL') return tickets;
    return tickets.filter((tk) => tk.status === ticketFilter);
  }, [tickets, ticketFilter]);

  const filteredLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return logs;
    return logs.filter((l) =>
      [l.action, l.restaurant?.name, l.user?.fullName, l.user?.email, l.entityType]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q)
    );
  }, [logs, auditSearch]);

  const quickPresetSetting = (key, value, description) => {
    saveSettingMut.mutate({ key, value: String(value), description });
  };

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        icon={Shield}
        accent="from-violet-500 to-fuchsia-600"
        title="Platform Super Admin — Control Tower"
        subtitle={`Operating as ${platformProfile?.roleName || 'Platform Super Admin'} · Multi-tenant governance, RBAC, SaaS billing, support & security`}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-500/20 border border-violet-400/30 text-[10px] font-extrabold text-violet-200">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${overviewFetching ? 'animate-ping' : ''}`} />
            {stats.totalRestaurants || restaurants.length} TENANTS · ARR ₹{Number(stats.arr || 0).toLocaleString()}
          </span>
        }
        actions={
          <>
            <Button
              variant="glass"
              size="sm"
              onClick={() => {
                refetchOverview();
                refetchRestaurants();
              }}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${overviewFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {hasPlatformPermission('tenants.create') && (
              <Button variant="glass" size="sm" onClick={() => setOnboardModal(true)}>
                <Plus className="w-4 h-4 text-amber-300" /> Onboard Tenant
              </Button>
            )}
            {hasPlatformPermission('subscriptions.create') && (
              <Button size="sm" onClick={() => setPlanModal(true)}>
                <Plus className="w-4 h-4" /> New SaaS Plan
              </Button>
            )}
          </>
        }
      />

      {/* =========================================================
          1. DASHBOARD OVERVIEW
          ========================================================= */}
      {section === 'dashboard' && (
        <div className="space-y-6 animate-fade-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Registered Restaurants"
              value={stats.totalRestaurants || 0}
              subtitle={`${stats.activeRestaurants || 0} active · ${stats.pendingRestaurants || 0} pending · ${stats.suspendedRestaurants || 0} suspended`}
              icon={Building2}
              tone="orange"
            />
            <StatCard
              title="Active MRR / ARR"
              value={`₹${Number(stats.activeMrr || 0).toLocaleString()}`}
              subtitle={`ARR ₹${Number(stats.arr || 0).toLocaleString()} · Collected ₹${Number(stats.platformRevenue || 0).toLocaleString()}`}
              icon={CreditCard}
              tone="emerald"
            />
            <StatCard
              title="Branches & Users"
              value={`${stats.totalBranches || 0} / ${stats.totalUsers || 0}`}
              subtitle={`${stats.totalOrders || 0} orders across platform`}
              icon={Users}
              tone="violet"
            />
            <StatCard
              title="Health & Alerts"
              value={`${stats.openTicketsCount || 0} Tickets`}
              subtitle={`${stats.failedLogins24h || 0} failed logins (24h) · DB ${monitoring?.dbLatencyMs ?? '—'}ms`}
              icon={Activity}
              tone={stats.failedLogins24h > 5 ? 'rose' : 'sky'}
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 p-6 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display font-extrabold text-slate-900">Plan Subscribers Breakdown</h2>
                  <p className="text-xs text-slate-500">Active restaurant subscriptions per SaaS tier</p>
                </div>
                <Badge tone="violet">{overview?.planDistribution?.length || 0} Plans</Badge>
              </div>
              <div className="h-60">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview?.planDistribution || []}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 12 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="subscribers" fill="#7c3aed" radius={[10, 10, 4, 4]} maxBarSize={64} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="font-display font-extrabold text-slate-900">Recent Tenant Registrations</h2>
                <button
                  type="button"
                  onClick={() => navigate('/platform/restaurants')}
                  className="text-xs font-bold text-brand-600 hover:underline"
                >
                  View All →
                </button>
              </div>
              <div className="space-y-2.5 max-h-60 overflow-y-auto custom-scrollbar">
                {(overview?.recentRestaurants || []).map((r) => (
                  <div key={r.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{r.name}</p>
                      <p className="text-slate-500 truncate">
                        {r._count?.branches || 0} branches · {r._count?.orders || 0} orders
                      </p>
                    </div>
                    <Badge tone={r.status === 'ACTIVE' ? 'emerald' : r.status === 'SUSPENDED' ? 'rose' : 'amber'}>
                      {r.status}
                    </Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* =========================================================
          2. BUSINESS / TENANT MANAGEMENT
          ========================================================= */}
      {section === 'restaurants' && (
        <Card className="overflow-hidden animate-fade-slide-up">
          <div className="p-4 sm:px-6 border-b border-slate-100 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative w-64">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={tenantSearch}
                  onChange={(e) => setTenantSearch(e.target.value)}
                  placeholder="Search restaurant, email, slug..."
                  className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200/80 gap-1">
                {['ALL', 'ACTIVE', 'PENDING', 'SUSPENDED', 'EXPIRED'].map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setTenantStatusFilter(st)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                      tenantStatusFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2">
              {hasPlatformPermission('analytics.export') && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    exportRowsCsv(
                      'platform-restaurants.csv',
                      ['ID', 'Name', 'Slug', 'Email', 'Status', 'Verified', 'Branches', 'Orders', 'Plan'],
                      filteredRestaurants.map((r) => [
                        r.id,
                        r.name,
                        r.slug,
                        r.email || '',
                        r.status,
                        r.isVerified ? 'Yes' : 'No',
                        r._count?.branches || 0,
                        r._count?.orders || 0,
                        r.subscriptions?.[0]?.plan?.name || 'Trial',
                      ]),
                      showToast
                    )
                  }
                >
                  <Download className="w-3.5 h-3.5" /> Export CSV
                </Button>
              )}
              {hasPlatformPermission('tenants.create') && (
                <Button size="sm" onClick={() => setOnboardModal(true)}>
                  <Plus className="w-3.5 h-3.5" /> Create Restaurant
                </Button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-3 text-left font-extrabold">Restaurant / Owner</th>
                  <th className="px-4 py-3 text-left font-extrabold">Plan</th>
                  <th className="px-4 py-3 text-left font-extrabold">Usage</th>
                  <th className="px-4 py-3 text-left font-extrabold">Status</th>
                  <th className="px-6 py-3 text-right font-extrabold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {filteredRestaurants.map((r) => {
                  const brand = r.branding || {};
                  const logoSrc = resolveAssetUrl(brand.logoUrl || r.logoUrl);
                  const primary = brand.primaryColor || '#F97316';
                  const secondary = brand.secondaryColor || '#171923';
                  return (
                  <tr key={r.id} className="hover:bg-slate-50/80">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {logoSrc ? (
                          <img src={logoSrc} alt={r.name} className="w-10 h-10 rounded-xl object-cover border border-slate-200 bg-white shrink-0" />
                        ) : (
                          <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-sm"
                            style={{ backgroundColor: primary }}
                          >
                            {(r.name || 'R').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-bold text-slate-900 text-sm">{r.name}</p>
                            {r.isVerified && <Badge tone="emerald">Verified</Badge>}
                            {r.whiteLabelEnabled !== false && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-[10px] font-bold text-slate-700">
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: primary }} />
                                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: secondary }} />
                                White-Label
                              </span>
                            )}
                          </div>
                          <p className="text-slate-500">
                            {r.email || 'No email'} · /{r.slug}
                            {r.city ? ` · ${r.city}` : ''}
                            {brand.customDomain ? ` · ${brand.customDomain}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4">
                      <Badge tone="sky">{r.subscriptions?.[0]?.plan?.name || 'Trial'}</Badge>
                    </td>
                    <td className="px-4 py-4 text-slate-600">
                      {r._count?.branches || 0} branches · {r._count?.memberships || 0} staff · {r._count?.orders || 0} orders
                    </td>
                    <td className="px-4 py-4">
                      <Badge tone={r.status === 'ACTIVE' ? 'emerald' : r.status === 'SUSPENDED' ? 'rose' : 'amber'}>
                        {r.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-right space-x-1.5 whitespace-nowrap">
                      {hasPlatformPermission('tenants.update') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setBrandEditForm({
                              whiteLabelEnabled: r.whiteLabelEnabled !== false,
                              logoUrl: brand.logoUrl || r.logoUrl || null,
                              faviconUrl: brand.faviconUrl || null,
                              coverImageUrl: brand.coverImageUrl || null,
                              primaryColor: primary,
                              secondaryColor: secondary,
                              accentColor: brand.accentColor || '#F59E0B',
                              fontFamily: brand.fontFamily || 'Plus Jakarta Sans',
                              description: brand.description || '',
                              socialLinks: brand.socialLinks || {},
                              customDomain: brand.customDomain || '',
                              hidePlatformBranding: Boolean(brand.hidePlatformBranding),
                              customInvoiceBranding: Boolean(brand.customInvoiceBranding),
                            });
                            setBrandTenant(r);
                          }}
                        >
                          <Palette className="w-3.5 h-3.5 text-brand-500" /> Brand
                        </Button>
                      )}
                      {hasPlatformPermission('tenants.impersonate') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSupportForm({ reason: '', mode: 'READ_ONLY', durationMinutes: 30 });
                            setSupportModal(r);
                          }}
                        >
                          <LogIn className="w-3.5 h-3.5 text-violet-600" /> Support View
                        </Button>
                      )}
                      {hasPlatformPermission('subscriptions.create') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const p = plans[0];
                            setSubForm({ planId: p?.id || '', status: 'ACTIVE', months: 1, amountPaid: Number(p?.price || 0) });
                            setSubModal(r);
                          }}
                        >
                          Assign Plan
                        </Button>
                      )}
                      {hasPlatformPermission('tenants.update') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditTenantForm({
                              name: r.name,
                              legalBusinessName: r.legalBusinessName || '',
                              businessType: r.businessType || 'Independent Restaurant',
                              gstNumber: r.gstNumber || '',
                              panNumber: r.panNumber || '',
                              email: r.email || '',
                              phone: r.phone || '',
                              websiteUrl: r.websiteUrl || '',
                              country: r.country || 'India',
                              state: r.state || '',
                              city: r.city || '',
                              postalCode: r.postalCode || '',
                              address: r.address || '',
                              whiteLabelEnabled: r.whiteLabelEnabled !== false,
                              isVerified: Boolean(r.isVerified),
                            });
                            setEditTenant(r);
                          }}
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </Button>
                      )}
                      {hasPlatformPermission('tenants.suspend') &&
                        (r.status !== 'ACTIVE' ? (
                          <Button size="sm" variant="success" onClick={() => statusMut.mutate({ id: r.id, status: 'ACTIVE' })}>
                            <CheckCircle2 className="w-3.5 h-3.5" /> Activate
                          </Button>
                        ) : (
                          <Button size="sm" variant="danger" onClick={() => statusMut.mutate({ id: r.id, status: 'SUSPENDED' })}>
                            <Ban className="w-3.5 h-3.5" /> Suspend
                          </Button>
                        ))}
                      {hasPlatformPermission('tenants.delete') && (
                        <Button size="sm" variant="ghost" onClick={() => setDeleteTenant(r)}>
                          <Trash2 className="w-3.5 h-3.5 text-rose-600" />
                        </Button>
                      )}
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* =========================================================
          3. PLATFORM USERS & RBAC
          ========================================================= */}
      {section === 'users' && (
        <div className="space-y-6 animate-fade-slide-up">
          {canUsers && (
            <Card className="overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
                <div>
                  <h2 className="font-display font-extrabold text-slate-900">Platform Staff &amp; Administrators</h2>
                  <p className="text-xs text-slate-500">Delegated platform accounts separated strictly from restaurant tenants</p>
                </div>
                {hasPlatformPermission('platform_users.create') && (
                  <Button
                    size="sm"
                    onClick={() => {
                      setStaffForm({
                        fullName: '',
                        email: '',
                        phone: '',
                        password: '',
                        roleId: roles[1]?.id || roles[0]?.id || '',
                        department: 'Platform Operations',
                        mfaRequired: false,
                        accessExpiresAt: '',
                      });
                      setStaffModal(true);
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Platform Staff
                  </Button>
                )}
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                    <tr>
                      <th className="px-6 py-3 text-left">Staff Member</th>
                      <th className="px-4 py-3 text-left">Platform Role</th>
                      <th className="px-4 py-3 text-left">Department / MFA</th>
                      <th className="px-4 py-3 text-left">Last Login</th>
                      <th className="px-6 py-3 text-right">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {platformUsers.map((st) => (
                      <tr key={st.id}>
                        <td className="px-6 py-3.5">
                          <p className="font-bold text-slate-900">{st.user?.fullName}</p>
                          <p className="text-slate-500">{st.user?.email}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge tone="violet">{st.role?.name}</Badge>
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          {st.department || 'Platform'} · {st.mfaRequired ? 'MFA Required' : 'Standard'}
                        </td>
                        <td className="px-4 py-3.5 text-slate-500">
                          {st.lastLoginAt ? new Date(st.lastLoginAt).toLocaleString() : 'Never'}
                        </td>
                        <td className="px-6 py-3.5 text-right space-x-1.5">
                          <Badge tone={st.isActive ? 'emerald' : 'rose'}>{st.isActive ? 'ACTIVE' : 'DISABLED'}</Badge>
                          {hasPlatformPermission('platform_users.deactivate') && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => revokeUserSessionsMut.mutate(st.userId)}
                              >
                                <KeyRound className="w-3.5 h-3.5" /> Revoke
                              </Button>
                              <Button
                                size="sm"
                                variant={st.isActive ? 'danger' : 'success'}
                                onClick={() => toggleStaffMut.mutate({ id: st.id, isActive: !st.isActive })}
                              >
                                {st.isActive ? 'Suspend' : 'Enable'}
                              </Button>
                            </>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>
          )}

          {canRoles && (
            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="font-display font-extrabold text-slate-900">Platform Roles &amp; Permission Matrix</h2>
                  <p className="text-xs text-slate-500">Configure delegated module &amp; action permissions</p>
                </div>
                {hasPlatformPermission('roles.create') && (
                  <Button size="sm" variant="outline" onClick={() => setRoleModal(true)}>
                    <Plus className="w-3.5 h-3.5" /> Custom Platform Role
                  </Button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {roles.map((r) => (
                  <div key={r.id} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/50 space-y-2.5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-display font-extrabold text-slate-900 text-sm">{r.name}</h3>
                        <Badge tone={r.code === 'SUPER_ADMIN' ? 'violet' : 'slate'}>{r._count?.staffMembers || 0} staff</Badge>
                      </div>
                      <p className="text-[11px] font-mono text-slate-400">{r.code}</p>
                      <p className="text-xs text-slate-600 mt-1">{r.description}</p>
                    </div>
                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-500">
                        {r.rolePermissions?.length || 0} permissions
                      </span>
                      {hasPlatformPermission('roles.update') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setSelectedPermIds((r.rolePermissions || []).map((rp) => rp.permissionId));
                            setPermModalRole(r);
                          }}
                        >
                          Edit Matrix
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* =========================================================
          4. SUBSCRIPTIONS & PLANS
          ========================================================= */}
      {section === 'subscriptions' && (
        <div className="space-y-6 animate-fade-slide-up">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {plans.map((p) => (
              <Card key={p.id} className="p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display font-extrabold text-lg text-slate-900">{p.name}</h3>
                  <Badge tone="orange">{p.code}</Badge>
                </div>
                <p className="font-display text-2xl font-extrabold text-slate-900 tabular-nums">
                  ₹{Number(p.price).toLocaleString()}{' '}
                  <span className="text-xs font-normal text-slate-500">/ {p.cycle}</span>
                </p>
                <p className="text-xs text-slate-500">{p.description || 'SaaS plan tier'}</p>
                <div className="text-xs font-semibold text-slate-700 pt-2 border-t border-slate-100">
                  Max {p.maxBranches} Branches · Max {p.maxStaff} Staff · {p._count?.subscriptions || 0} subscribers
                </div>
              </Card>
            ))}
          </div>

          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 font-display font-extrabold text-slate-900 text-sm">
              Tenant Subscription History
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-6 py-3 text-left">Restaurant</th>
                    <th className="px-4 py-3 text-left">Plan</th>
                    <th className="px-4 py-3 text-left">Status</th>
                    <th className="px-4 py-3 text-left">Expires</th>
                    <th className="px-6 py-3 text-right">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {subscriptions.map((sub) => (
                    <tr key={sub.id}>
                      <td className="px-6 py-3 font-bold text-slate-900">{sub.restaurant?.name}</td>
                      <td className="px-4 py-3">{sub.plan?.name}</td>
                      <td className="px-4 py-3">
                        <Badge tone={sub.status === 'ACTIVE' ? 'emerald' : sub.status === 'TRIAL' ? 'sky' : 'rose'}>
                          {sub.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-slate-500">{new Date(sub.endsAt).toLocaleDateString()}</td>
                      <td className="px-6 py-3 text-right font-bold tabular-nums">₹{Number(sub.amountPaid || 0).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================
          5. FINANCIAL & PLATFORM INVOICES
          ========================================================= */}
      {section === 'billing' && (
        <Card className="overflow-hidden animate-fade-slide-up">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
            <div>
              <h2 className="font-display font-extrabold text-slate-900">SaaS Subscription Invoices &amp; Refunds</h2>
              <p className="text-xs text-slate-500">Platform billing revenue isolated from tenant restaurant POS bills</p>
            </div>
            {hasPlatformPermission('billing.manage') && (
              <Button
                size="sm"
                onClick={() => {
                  setInvoiceForm({ restaurantId: restaurants[0]?.id || '', amount: 2999, taxRatePercent: 18, status: 'PAID', notes: '' });
                  setInvoiceModal(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Generate Invoice
              </Button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3 text-left">Invoice #</th>
                  <th className="px-4 py-3 text-left">Restaurant</th>
                  <th className="px-4 py-3 text-right">Amount + GST</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-right">Refund</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoices.map((inv) => (
                  <tr key={inv.id}>
                    <td className="px-6 py-3 font-bold text-slate-900">{inv.invoiceNumber}</td>
                    <td className="px-4 py-3">{inv.restaurant?.name}</td>
                    <td className="px-4 py-3 text-right text-slate-500 tabular-nums">
                      ₹{Number(inv.amount).toFixed(2)} + ₹{Number(inv.taxAmount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 text-right font-extrabold tabular-nums">₹{Number(inv.totalAmount).toFixed(2)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={inv.status === 'PAID' ? 'emerald' : inv.status === 'REFUNDED' ? 'rose' : 'amber'}>
                        {inv.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3 text-right">
                      {inv.status === 'PAID' && hasPlatformPermission('billing.refund.approve') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setRefundReason('');
                            setRefundInvModal(inv);
                          }}
                        >
                          <RotateCcw className="w-3.5 h-3.5 text-rose-600" /> Approve Refund
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
                {invoices.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-6 py-10 text-center text-slate-400">
                      No platform invoices generated yet. Assign a paid subscription or create an invoice above.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* =========================================================
          6. SUPPORT CENTER
          ========================================================= */}
      {section === 'support' && (
        <Card className="overflow-hidden animate-fade-slide-up">
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
            <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
              <LifeBuoy className="w-4 h-4 text-violet-600" /> Cross-Tenant Support Helpdesk ({filteredTickets.length})
            </h2>
            <div className="inline-flex p-1 rounded-xl bg-white border border-slate-200 gap-1">
              {['ALL', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setTicketFilter(st)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold ${
                    ticketFilter === st ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-6 py-3 text-left">Restaurant</th>
                  <th className="px-4 py-3 text-left">Subject &amp; Description</th>
                  <th className="px-4 py-3 text-left">Priority</th>
                  <th className="px-4 py-3 text-left">Status</th>
                  <th className="px-6 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTickets.map((tk) => (
                  <tr key={tk.id}>
                    <td className="px-6 py-3.5 font-bold text-slate-900">{tk.restaurant?.name}</td>
                    <td className="px-4 py-3.5">
                      <p className="font-bold text-slate-900">{tk.subject}</p>
                      <p className="text-slate-500">{tk.description}</p>
                      {tk.resolution && <p className="text-emerald-700 mt-1">Resolution: {tk.resolution}</p>}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={tk.priority === 'HIGH' ? 'rose' : tk.priority === 'MEDIUM' ? 'amber' : 'sky'}>
                        {tk.priority}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge tone={tk.status === 'RESOLVED' || tk.status === 'CLOSED' ? 'emerald' : 'amber'}>
                        {tk.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right">
                      {hasPlatformPermission('support.reply', 'support.close') && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setTicketForm({ status: tk.status, priority: tk.priority, resolution: tk.resolution || '' });
                            setTicketModal(tk);
                          }}
                        >
                          Manage
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* =========================================================
          7. PLATFORM ANALYTICS & REPORTS
          ========================================================= */}
      {section === 'analytics' && (
        <div className="space-y-6 animate-fade-slide-up">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-extrabold text-slate-900 text-lg">SaaS Revenue &amp; Growth Analytics</h2>
            {hasPlatformPermission('analytics.export') && (
              <Button
                size="sm"
                onClick={() =>
                  exportRowsCsv(
                    'platform-analytics.csv',
                    ['Metric', 'Value'],
                    [
                      ['Total Restaurants', stats.totalRestaurants || 0],
                      ['Active Restaurants', stats.activeRestaurants || 0],
                      ['Active MRR (INR)', stats.activeMrr || 0],
                      ['ARR (INR)', stats.arr || 0],
                      ['Platform Revenue Collected (INR)', stats.platformRevenue || 0],
                      ['Total Branches', stats.totalBranches || 0],
                      ['Total Users', stats.totalUsers || 0],
                      ['Total Orders Processed', stats.totalOrders || 0],
                    ],
                    showToast
                  )
                }
              >
                <Download className="w-3.5 h-3.5" /> Export Platform CSV
              </Button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Monthly Recurring (MRR)" value={`₹${Number(stats.activeMrr || 0).toLocaleString()}`} tone="emerald" />
            <StatCard title="Annualized (ARR)" value={`₹${Number(stats.arr || 0).toLocaleString()}`} tone="violet" />
            <StatCard title="Trial Tenants" value={stats.trialCount || 0} tone="sky" />
            <StatCard title="Total Orders Processed" value={(stats.totalOrders || 0).toLocaleString()} tone="orange" />
          </div>
        </div>
      )}

      {/* =========================================================
          8. MARKETING & CMS
          ========================================================= */}
      {section === 'marketing' && (
        <div className="space-y-6 animate-fade-slide-up">
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
                  <Megaphone className="w-4 h-4 text-brand-500" /> Platform Announcements &amp; Maintenance Alerts
                </h2>
                <p className="text-xs text-slate-500">Publish notices across all restaurants or targeted tenants</p>
              </div>
              {hasPlatformPermission('marketing.manage') && (
                <Button size="sm" onClick={() => setAnnounceModal(true)}>
                  <Plus className="w-3.5 h-3.5" /> New Announcement
                </Button>
              )}
            </div>
            <div className="space-y-2.5">
              {announcements.map((a) => (
                <div key={a.id} className="p-4 rounded-2xl border border-slate-200 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge tone={a.severity === 'MAINTENANCE' ? 'rose' : a.severity === 'WARNING' ? 'amber' : 'sky'}>
                        {a.severity}
                      </Badge>
                      <span className="font-bold text-slate-900 text-sm">{a.title}</span>
                    </div>
                    <p className="text-slate-600 mt-1">{a.message}</p>
                  </div>
                  {hasPlatformPermission('marketing.manage') && (
                    <Button
                      size="sm"
                      variant={a.isActive ? 'outline' : 'success'}
                      onClick={() => toggleAnnounceMut.mutate({ id: a.id, isActive: !a.isActive })}
                    >
                      {a.isActive ? 'Active' : 'Archived'}
                    </Button>
                  )}
                </div>
              ))}
              {announcements.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">No platform announcements published yet.</p>
              )}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="font-display font-extrabold text-slate-900">CMS Landing &amp; Legal Metadata</h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
              {[
                { key: 'cms_hero_title', val: 'Run Your Entire Restaurant Floor & Kitchen on Autopilot', desc: 'Landing hero headline' },
                { key: 'cms_support_email', val: 'support@restaurantos.io', desc: 'Public contact & support email' },
              ].map((preset) => {
                const existing = globalSettings.find((s) => s.key === preset.key);
                return (
                  <div key={preset.key} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono font-bold text-slate-800">{preset.key}</p>
                      <p className="text-slate-500 truncate">{existing?.value || preset.val}</p>
                    </div>
                    {hasPlatformPermission('cms.manage', 'settings.update') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setSettingForm({ key: preset.key, value: existing?.value || preset.val, description: preset.desc })}
                      >
                        Edit
                      </Button>
                    )}
                  </div>
                );
              })}
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================
          9. INTEGRATIONS & API
          ========================================================= */}
      {section === 'integrations' && (
        <Card className="p-6 space-y-4 animate-fade-slide-up">
          <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
            <Plug className="w-4 h-4 text-sky-600" /> Platform Gateways, Messaging &amp; API Configuration
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            {[
              { key: 'integration_razorpay_mode', title: 'Razorpay Payment Gateway', defVal: 'LIVE_HMAC_VERIFIED' },
              { key: 'integration_smtp_provider', title: 'Transactional Email (SMTP)', defVal: 'ENABLED' },
              { key: 'integration_whatsapp_api', title: 'WhatsApp Bill & Alert API', defVal: 'SANDBOX' },
            ].map((intg) => {
              const cur = globalSettings.find((g) => g.key === intg.key)?.value || intg.defVal;
              return (
                <div key={intg.key} className="p-4 rounded-2xl border border-slate-200 bg-slate-50/70 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900">{intg.title}</span>
                    <Badge tone="emerald">{cur}</Badge>
                  </div>
                  <p className="font-mono text-[11px] text-slate-400">{intg.key}</p>
                  {hasPlatformPermission('integrations.manage', 'settings.update') && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => quickPresetSetting(intg.key, cur === 'ENABLED' ? 'PAUSED' : 'ENABLED', intg.title)}
                    >
                      Toggle Status
                    </Button>
                  )}
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* =========================================================
          10. SYSTEM MONITORING
          ========================================================= */}
      {section === 'monitoring' && (
        <div className="space-y-6 animate-fade-slide-up">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard title="Database Status" value={monitoring?.dbStatus || 'CHECKING'} subtitle={`Ping latency: ${monitoring?.dbLatencyMs ?? '—'} ms`} icon={Server} tone="emerald" />
            <StatCard title="Server Uptime" value={`${Math.floor((monitoring?.uptimeSeconds || 0) / 60)}m`} subtitle={monitoring?.nodeVersion || 'Node.js'} icon={Activity} tone="sky" />
            <StatCard title="Memory RSS" value={`${monitoring?.memoryMb || 0} MB`} subtitle={`Heap: ${monitoring?.heapUsedMb || 0} MB`} icon={Server} tone="violet" />
            <StatCard title="Active Sessions" value={monitoring?.activeSessions || 0} subtitle={`${monitoring?.failedLogins || 0} total failed logins`} icon={ShieldCheck} tone="orange" />
          </div>
          <Card className="p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="font-display font-extrabold text-slate-900">Platform Maintenance Mode</h3>
              <p className="text-xs text-slate-500">Control global maintenance flag for scheduled upgrades</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge tone={monitoring?.maintenanceMode ? 'rose' : 'emerald'}>
                {monitoring?.maintenanceMode ? 'MAINTENANCE ON' : 'NORMAL OPERATION'}
              </Badge>
              {hasPlatformPermission('system.maintenance.manage', 'settings.update') && (
                <Button
                  size="sm"
                  variant={monitoring?.maintenanceMode ? 'success' : 'danger'}
                  onClick={() =>
                    quickPresetSetting(
                      'maintenance_mode',
                      monitoring?.maintenanceMode ? 'false' : 'true',
                      'Global platform maintenance switch'
                    )
                  }
                >
                  {monitoring?.maintenanceMode ? 'Disable Maintenance' : 'Enable Maintenance'}
                </Button>
              )}
              <Button size="sm" variant="outline" onClick={() => refetchMonitoring()}>
                <RefreshCw className="w-3.5 h-3.5" /> Ping DB
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* =========================================================
          11. SECURITY & AUDIT CENTER
          ========================================================= */}
      {section === 'security' && (
        <div className="space-y-6 animate-fade-slide-up">
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
              <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
                <FileSearch className="w-4 h-4 text-violet-600" /> Security &amp; Administrative Audit Logs
              </h2>
              <div className="flex items-center gap-2">
                <input
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Filter logs..."
                  className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white"
                />
                {hasPlatformPermission('audit_logs.export') && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      exportRowsCsv(
                        'platform-audit-logs.csv',
                        ['Time', 'Tenant', 'User', 'Action', 'Entity', 'IP'],
                        filteredLogs.map((l) => [
                          new Date(l.createdAt).toISOString(),
                          l.restaurant?.name || 'Platform',
                          l.user?.email || 'System',
                          l.action,
                          `${l.entityType}#${l.entityId || ''}`,
                          l.ipAddress || '',
                        ]),
                        showToast
                      )
                    }
                  >
                    <Download className="w-3.5 h-3.5" /> Export
                  </Button>
                )}
              </div>
            </div>
            <div className="overflow-x-auto max-h-96 overflow-y-auto custom-scrollbar">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500 sticky top-0">
                  <tr>
                    <th className="px-6 py-3 text-left">Time</th>
                    <th className="px-4 py-3 text-left">Tenant</th>
                    <th className="px-4 py-3 text-left">Actor</th>
                    <th className="px-4 py-3 text-left">Action</th>
                    <th className="px-6 py-3 text-left">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((l) => (
                    <tr key={l.id}>
                      <td className="px-6 py-2.5 text-slate-500">{new Date(l.createdAt).toLocaleString()}</td>
                      <td className="px-4 py-2.5 font-medium">{l.restaurant?.name || 'Platform'}</td>
                      <td className="px-4 py-2.5">{l.user?.fullName || l.user?.email || 'System'}</td>
                      <td className="px-4 py-2.5 font-mono font-bold text-slate-800">{l.action}</td>
                      <td className="px-6 py-2.5 text-slate-400 font-mono">{l.ipAddress || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-3">
              <h3 className="font-display font-extrabold text-slate-900 text-sm">Active Refresh Token Sessions ({activeSessions.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar text-xs">
                {activeSessions.map((s) => (
                  <div key={s.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 truncate">{s.user?.fullName} ({s.user?.email})</p>
                      <p className="text-[11px] text-slate-500 truncate">IP: {s.ipAddress || '—'} · Exp {new Date(s.expiresAt).toLocaleDateString()}</p>
                    </div>
                    {hasPlatformPermission('platform_users.deactivate') && (
                      <Button size="sm" variant="danger" onClick={() => revokeSessionMut.mutate(s.id)}>
                        Revoke
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            <Card className="p-6 space-y-3">
              <h3 className="font-display font-extrabold text-slate-900 text-sm">Support Impersonation History ({supportSessions.length})</h3>
              <div className="space-y-2 max-h-64 overflow-y-auto custom-scrollbar text-xs">
                {supportSessions.map((ss) => (
                  <div key={ss.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-slate-900">{ss.restaurant?.name} ({ss.mode})</span>
                      <Badge tone={ss.status === 'ACTIVE' ? 'amber' : 'slate'}>{ss.status}</Badge>
                    </div>
                    <p className="text-slate-600">By {ss.platformUser?.fullName} · Reason: {ss.reason}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* =========================================================
          12. GLOBAL SETTINGS
          ========================================================= */}
      {(section === 'settings' || section === 'marketing') && section === 'settings' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-fade-slide-up">
          <Card className="p-6 space-y-3">
            <h2 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
              <Settings className="w-4 h-4 text-slate-700" /> Global Platform Settings
            </h2>
            <div className="divide-y divide-slate-100 text-sm">
              {globalSettings.map((gs) => (
                <div key={gs.id} className="py-2.5 flex justify-between items-center gap-2">
                  <div>
                    <p className="font-mono font-bold text-xs text-slate-900">{gs.key}</p>
                    <p className="text-xs text-slate-500">{gs.description}</p>
                  </div>
                  <Badge tone="slate">{gs.value}</Badge>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6 space-y-4">
            <h2 className="font-display font-extrabold text-slate-900">Add / Update Global Policy</h2>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveSettingMut.mutate(settingForm);
              }}
              className="space-y-3"
            >
              <Input label="Setting Key" required placeholder="e.g. default_trial_days" value={settingForm.key} onChange={(e) => setSettingForm({ ...settingForm, key: e.target.value })} />
              <Input label="Value" required value={settingForm.value} onChange={(e) => setSettingForm({ ...settingForm, value: e.target.value })} />
              <Input label="Description" value={settingForm.description} onChange={(e) => setSettingForm({ ...settingForm, description: e.target.value })} />
              <Button type="submit" disabled={saveSettingMut.isPending}>
                {saveSettingMut.isPending ? 'Saving...' : 'Save Global Setting'}
              </Button>
            </form>
          </Card>
        </div>
      )}

      {/* ==================== MODALS ==================== */}
      <Modal
        open={onboardModal}
        onClose={() => setOnboardModal(false)}
        title="Onboard New Restaurant — Multi-Tenant White-Label Setup"
        maxWidth="max-w-5xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onboardMut.mutate(onboardForm);
          }}
          className="space-y-6"
        >
          {/* Section 1: New Restaurant Registration & White-label toggle */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-slate-50 border border-slate-200">
            <div>
              <h4 className="font-display font-extrabold text-sm text-slate-900">1. New Restaurant Registration</h4>
              <p className="text-xs text-slate-500">Enable independent logo, colors, custom QR theme & invoice branding for this tenant.</p>
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onboardForm.whiteLabelEnabled}
                  onChange={(e) => setOnboardForm({ ...onboardForm, whiteLabelEnabled: e.target.checked })}
                />
                White-label enabled
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={onboardForm.isVerified}
                  onChange={(e) => setOnboardForm({ ...onboardForm, isVerified: e.target.checked })}
                />
                Verified account
              </label>
            </div>
          </div>

          {/* Section 2: Business Information */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm text-slate-900">2. Business Information</h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input label="Restaurant / Brand Name *" required minLength={2} placeholder="e.g. Italian Bistro" value={onboardForm.restaurantName} onChange={(e) => setOnboardForm({ ...onboardForm, restaurantName: e.target.value })} />
              <Input label="Legal Business Name" placeholder="e.g. Bistro Hospitality Pvt Ltd" value={onboardForm.legalBusinessName} onChange={(e) => setOnboardForm({ ...onboardForm, legalBusinessName: e.target.value })} />
              <Select label="Business Type" value={onboardForm.businessType} onChange={(e) => setOnboardForm({ ...onboardForm, businessType: e.target.value })}>
                <option value="Independent Restaurant">Independent Restaurant</option>
                <option value="Multi-Branch Chain">Multi-Branch Chain</option>
                <option value="Café / Bakery">Café / Bakery</option>
                <option value="Fine Dining">Fine Dining</option>
                <option value="Hotel Dining">Hotel Dining</option>
                <option value="Cloud Kitchen">Cloud Kitchen</option>
              </Select>
              <Input label="Website URL" placeholder="https://italianbistro.in" value={onboardForm.websiteUrl} onChange={(e) => setOnboardForm({ ...onboardForm, websiteUrl: e.target.value })} />
              <Input label="GSTIN (Optional)" placeholder="29AABCI1429B1Z5" value={onboardForm.gstNumber} onChange={(e) => setOnboardForm({ ...onboardForm, gstNumber: e.target.value })} />
              <Input label="PAN (Optional)" placeholder="AABCI1429B" value={onboardForm.panNumber} onChange={(e) => setOnboardForm({ ...onboardForm, panNumber: e.target.value })} />
              <Input label="Business Email" type="email" placeholder="hello@italianbistro.in" value={onboardForm.businessEmail} onChange={(e) => setOnboardForm({ ...onboardForm, businessEmail: e.target.value })} />
              <Input label="Contact Number" placeholder="+91 9876543210" value={onboardForm.contactPhone} onChange={(e) => setOnboardForm({ ...onboardForm, contactPhone: e.target.value })} />
            </div>
          </div>

          {/* Section 3: Restaurant Address */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm text-slate-900">3. Restaurant Address</h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <Input label="Country" value={onboardForm.country} onChange={(e) => setOnboardForm({ ...onboardForm, country: e.target.value })} />
              <Input label="State" placeholder="Karnataka" value={onboardForm.state} onChange={(e) => setOnboardForm({ ...onboardForm, state: e.target.value })} />
              <Input label="City" placeholder="Bengaluru" value={onboardForm.city} onChange={(e) => setOnboardForm({ ...onboardForm, city: e.target.value })} />
              <Input label="Postal Code" placeholder="560038" value={onboardForm.postalCode} onChange={(e) => setOnboardForm({ ...onboardForm, postalCode: e.target.value })} />
              <Input label="Complete Address" placeholder="Street / Landmark" value={onboardForm.address} onChange={(e) => setOnboardForm({ ...onboardForm, address: e.target.value })} />
            </div>
          </div>

          {/* Section 4: Brand Customization & Live Preview */}
          <div className="space-y-3 p-4 rounded-3xl border border-slate-200 bg-white">
            <h4 className="font-display font-extrabold text-sm text-slate-900">4. Brand Customization & Live Preview</h4>
            <WhiteLabelBrandEditor
              restaurantName={onboardForm.restaurantName || 'New Restaurant'}
              businessType={onboardForm.businessType}
              address={onboardForm.address || onboardForm.city}
              phone={onboardForm.contactPhone || onboardForm.ownerPhone}
              websiteUrl={onboardForm.websiteUrl}
              branding={onboardForm}
              onChange={(patch) => setOnboardForm((prev) => ({ ...prev, ...patch }))}
              onUploadFile={(kind, file) => handlePlatformAssetUpload('onboarding', setOnboardForm, kind, file)}
            />
          </div>

          {/* Section 5: First Branch Details */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm text-slate-900">5. First Branch Details</h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input label="Branch Name" placeholder="Indiranagar Flagship" value={onboardForm.branchName} onChange={(e) => setOnboardForm({ ...onboardForm, branchName: e.target.value })} />
              <Input label="Branch Code" placeholder="MAIN" value={onboardForm.branchCode} onChange={(e) => setOnboardForm({ ...onboardForm, branchCode: e.target.value.toUpperCase() })} />
              <Input label="Branch Address" placeholder="Same as restaurant if blank" value={onboardForm.branchAddress} onChange={(e) => setOnboardForm({ ...onboardForm, branchAddress: e.target.value })} />
              <Input label="Branch Contact Number" placeholder="+91 8041234567" value={onboardForm.branchPhone} onChange={(e) => setOnboardForm({ ...onboardForm, branchPhone: e.target.value })} />
            </div>
          </div>

          {/* Section 6: Subscription */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm text-slate-900">6. Subscription & Plan Entitlements</h4>
            <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-3">
              <Select
                label="Subscription Plan"
                value={onboardForm.planId}
                onChange={(e) => {
                  const p = plans.find((x) => x.id === Number(e.target.value));
                  setOnboardForm({
                    ...onboardForm,
                    planId: e.target.value,
                    maxBranchesOverride: p?.maxBranches || '',
                    maxStaffOverride: p?.maxStaff || '',
                  });
                }}
              >
                <option value="">Default Starter / Trial</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name} (₹{Number(p.price)}/{p.cycle})</option>
                ))}
              </Select>
              <Select label="Sub Status" value={onboardForm.subscriptionStatus} onChange={(e) => setOnboardForm({ ...onboardForm, subscriptionStatus: e.target.value })}>
                <option value="TRIAL">TRIAL</option>
                <option value="ACTIVE">ACTIVE (Paid)</option>
              </Select>
              <Input label="Trial Days" type="number" min={0} max={365} value={onboardForm.trialDays} onChange={(e) => setOnboardForm({ ...onboardForm, trialDays: e.target.value })} />
              <Input label="Start Date" type="date" value={onboardForm.startDate} onChange={(e) => setOnboardForm({ ...onboardForm, startDate: e.target.value })} />
              <Input label="Branch Limit" type="number" min={1} placeholder="Plan default" value={onboardForm.maxBranchesOverride} onChange={(e) => setOnboardForm({ ...onboardForm, maxBranchesOverride: e.target.value })} />
              <Input label="Staff Limit" type="number" min={1} placeholder="Plan default" value={onboardForm.maxStaffOverride} onChange={(e) => setOnboardForm({ ...onboardForm, maxStaffOverride: e.target.value })} />
            </div>
          </div>

          {/* Section 7: Restaurant Owner Account */}
          <div className="space-y-3">
            <h4 className="font-display font-extrabold text-sm text-slate-900">7. Restaurant Owner Account</h4>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <Input label="Owner Name *" required minLength={2} value={onboardForm.ownerName} onChange={(e) => setOnboardForm({ ...onboardForm, ownerName: e.target.value })} />
              <Input label="Owner Email *" type="email" required value={onboardForm.ownerEmail} onChange={(e) => setOnboardForm({ ...onboardForm, ownerEmail: e.target.value })} />
              <Input label="Owner Mobile" value={onboardForm.ownerPhone} onChange={(e) => setOnboardForm({ ...onboardForm, ownerPhone: e.target.value })} />
              <Input label="Password Setup *" type="password" required minLength={6} placeholder="Min 6 chars" value={onboardForm.ownerPassword} onChange={(e) => setOnboardForm({ ...onboardForm, ownerPassword: e.target.value })} />
            </div>
          </div>

          <Button type="submit" disabled={onboardMut.isPending} className="w-full py-3">
            {onboardMut.isPending ? 'Onboarding White-Label Restaurant...' : 'Onboard Restaurant & Launch Brand'}
          </Button>
        </form>
      </Modal>

      <Modal open={Boolean(brandTenant)} onClose={() => setBrandTenant(null)} title={`White-Label Branding — ${brandTenant?.name || ''}`} maxWidth="max-w-4xl">
        {brandTenant && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateBrandingMut.mutate({ id: brandTenant.id, payload: brandEditForm });
            }}
            className="space-y-5"
          >
            <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800">
              <input
                type="checkbox"
                checked={brandEditForm.whiteLabelEnabled}
                onChange={(e) => setBrandEditForm({ ...brandEditForm, whiteLabelEnabled: e.target.checked })}
              />
              Enable White-Label Branding for {brandTenant.name}
            </label>
            <WhiteLabelBrandEditor
              restaurantName={brandTenant.name}
              businessType={brandTenant.businessType}
              address={brandTenant.address}
              phone={brandTenant.phone}
              websiteUrl={brandTenant.websiteUrl}
              branding={brandEditForm}
              onChange={(patch) => setBrandEditForm((prev) => ({ ...prev, ...patch }))}
              onUploadFile={(kind, file) => handlePlatformAssetUpload(brandTenant.id, setBrandEditForm, kind, file)}
            />
            <Button type="submit" disabled={updateBrandingMut.isPending} className="w-full">
              {updateBrandingMut.isPending ? 'Saving Brand Identity...' : 'Save Tenant Branding'}
            </Button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(editTenant)} onClose={() => setEditTenant(null)} title={`Edit Tenant — ${editTenant?.name || ''}`} maxWidth="max-w-2xl">
        {editTenant && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateTenantMut.mutate({ id: editTenant.id, payload: editTenantForm });
            }}
            className="space-y-4"
          >
            <div className="grid sm:grid-cols-2 gap-3">
              <Input label="Brand Name" required value={editTenantForm.name} onChange={(e) => setEditTenantForm({ ...editTenantForm, name: e.target.value })} />
              <Input label="Legal Business Name" value={editTenantForm.legalBusinessName} onChange={(e) => setEditTenantForm({ ...editTenantForm, legalBusinessName: e.target.value })} />
              <Input label="Business Type" value={editTenantForm.businessType} onChange={(e) => setEditTenantForm({ ...editTenantForm, businessType: e.target.value })} />
              <Input label="Website URL" value={editTenantForm.websiteUrl} onChange={(e) => setEditTenantForm({ ...editTenantForm, websiteUrl: e.target.value })} />
              <Input label="GSTIN" value={editTenantForm.gstNumber} onChange={(e) => setEditTenantForm({ ...editTenantForm, gstNumber: e.target.value })} />
              <Input label="PAN" value={editTenantForm.panNumber} onChange={(e) => setEditTenantForm({ ...editTenantForm, panNumber: e.target.value })} />
              <Input label="Email" type="email" value={editTenantForm.email} onChange={(e) => setEditTenantForm({ ...editTenantForm, email: e.target.value })} />
              <Input label="Phone" value={editTenantForm.phone} onChange={(e) => setEditTenantForm({ ...editTenantForm, phone: e.target.value })} />
              <Input label="City" value={editTenantForm.city} onChange={(e) => setEditTenantForm({ ...editTenantForm, city: e.target.value })} />
              <Input label="State" value={editTenantForm.state} onChange={(e) => setEditTenantForm({ ...editTenantForm, state: e.target.value })} />
            </div>
            <Input label="Address" value={editTenantForm.address} onChange={(e) => setEditTenantForm({ ...editTenantForm, address: e.target.value })} />
            <div className="flex flex-wrap gap-5">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input type="checkbox" checked={editTenantForm.isVerified} onChange={(e) => setEditTenantForm({ ...editTenantForm, isVerified: e.target.checked })} />
                Verified Restaurant Account
              </label>
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
                <input type="checkbox" checked={editTenantForm.whiteLabelEnabled} onChange={(e) => setEditTenantForm({ ...editTenantForm, whiteLabelEnabled: e.target.checked })} />
                White-Label Enabled
              </label>
            </div>
            <Button type="submit" disabled={updateTenantMut.isPending} className="w-full">Save Changes</Button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(supportModal)} onClose={() => setSupportModal(null)} title={`Support Session — ${supportModal?.name || ''}`}>
        {supportModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              supportMut.mutate({
                restaurantId: supportModal.id,
                payload: {
                  reason: supportForm.reason.trim(),
                  mode: supportForm.mode,
                  durationMinutes: Number(supportForm.durationMinutes) || 30,
                },
              });
            }}
            className="space-y-4"
          >
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900">
              Controlled support impersonation logs your user ID, reason, IP, and timestamp. Read-only mode blocks all write operations.
            </div>
            <Input label="Mandatory Support Reason (min 5 chars)" required minLength={5} placeholder="e.g. Investigating GST invoice mismatch" value={supportForm.reason} onChange={(e) => setSupportForm({ ...supportForm, reason: e.target.value })} />
            <div className="grid grid-cols-2 gap-3">
              <Select label="Access Mode" value={supportForm.mode} onChange={(e) => setSupportForm({ ...supportForm, mode: e.target.value })}>
                <option value="READ_ONLY">Read-Only Support View</option>
                <option value="FULL">Full Support Troubleshoot</option>
              </Select>
              <Input label="Expiry (mins)" type="number" min={5} max={120} value={supportForm.durationMinutes} onChange={(e) => setSupportForm({ ...supportForm, durationMinutes: e.target.value })} />
            </div>
            <Button type="submit" disabled={supportMut.isPending} className="w-full">
              {supportMut.isPending ? 'Starting Session...' : 'Start Audited Support Session'}
            </Button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(deleteTenant)} onClose={() => setDeleteTenant(null)} title="Confirm Tenant Deletion">
        {deleteTenant && (
          <div className="space-y-4">
            <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex gap-3 text-xs text-rose-800">
              <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0" />
              <p>Permanently delete <strong>{deleteTenant.name}</strong> and its branches/orders? This action is irreversible.</p>
            </div>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteTenant(null)}>Cancel</Button>
              <Button variant="danger" disabled={deleteTenantMut.isPending} onClick={() => deleteTenantMut.mutate(deleteTenant.id)}>
                Delete Permanently
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <Modal open={planModal} onClose={() => setPlanModal(false)} title="Create Subscription Plan">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createPlanMut.mutate({
              ...planForm,
              price: Number(planForm.price),
              maxBranches: Number(planForm.maxBranches),
              maxStaff: Number(planForm.maxStaff),
            });
          }}
          className="space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Input label="Plan Code" required value={planForm.code} onChange={(e) => setPlanForm({ ...planForm, code: e.target.value.toUpperCase() })} />
            <Input label="Plan Name" required value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Input label="Price (₹)" type="number" min={0} required value={planForm.price} onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })} />
            <Input label="Max Branches" type="number" min={1} required value={planForm.maxBranches} onChange={(e) => setPlanForm({ ...planForm, maxBranches: e.target.value })} />
            <Input label="Max Staff" type="number" min={1} required value={planForm.maxStaff} onChange={(e) => setPlanForm({ ...planForm, maxStaff: e.target.value })} />
          </div>
          <Input label="Description" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} />
          <Button type="submit" disabled={createPlanMut.isPending} className="w-full">Save Subscription Plan</Button>
        </form>
      </Modal>

      <Modal open={Boolean(subModal)} onClose={() => setSubModal(null)} title={`Assign Subscription — ${subModal?.name || ''}`}>
        {subModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              assignSubMut.mutate({
                restaurantId: subModal.id,
                planId: Number(subForm.planId),
                status: subForm.status,
                months: Number(subForm.months),
                amountPaid: Number(subForm.amountPaid),
              });
            }}
            className="space-y-4"
          >
            <Select
              label="Plan"
              value={subForm.planId}
              onChange={(e) => {
                const pl = plans.find((p) => p.id === Number(e.target.value));
                setSubForm({ ...subForm, planId: e.target.value, amountPaid: Number(pl?.price || 0) });
              }}
            >
              {plans.map((p) => <option key={p.id} value={p.id}>{p.name} (₹{Number(p.price)})</option>)}
            </Select>
            <div className="grid grid-cols-2 gap-3">
              <Input label="Months" type="number" min={1} value={subForm.months} onChange={(e) => setSubForm({ ...subForm, months: e.target.value })} />
              <Input label="Amount Paid (₹)" type="number" min={0} value={subForm.amountPaid} onChange={(e) => setSubForm({ ...subForm, amountPaid: e.target.value })} />
            </div>
            <Button type="submit" disabled={assignSubMut.isPending} className="w-full">Activate Subscription</Button>
          </form>
        )}
      </Modal>

      <Modal open={staffModal} onClose={() => setStaffModal(false)} title="Create Delegated Platform Staff">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createStaffMut.mutate({
              ...staffForm,
              roleId: Number(staffForm.roleId || roles[0]?.id),
              accessExpiresAt: staffForm.accessExpiresAt || null,
            });
          }}
          className="space-y-3"
        >
          <Input label="Full Name" required minLength={2} value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Email" type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
            <Input label="Password" type="password" required minLength={6} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Select label="Platform Role" value={staffForm.roleId} onChange={(e) => setStaffForm({ ...staffForm, roleId: e.target.value })}>
              {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </Select>
            <Input label="Department" value={staffForm.department} onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })} />
          </div>
          <label className="flex items-center gap-2 text-xs font-bold text-slate-700">
            <input type="checkbox" checked={staffForm.mfaRequired} onChange={(e) => setStaffForm({ ...staffForm, mfaRequired: e.target.checked })} />
            Require MFA Enforcement
          </label>
          <Button type="submit" disabled={createStaffMut.isPending} className="w-full">Create Platform Staff</Button>
        </form>
      </Modal>

      <Modal open={roleModal} onClose={() => setRoleModal(false)} title="Create Custom Platform Role">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createRoleMut.mutate(roleForm);
          }}
          className="space-y-3"
        >
          <Input label="Role Code" required placeholder="e.g. SALES_MANAGER" value={roleForm.code} onChange={(e) => setRoleForm({ ...roleForm, code: e.target.value.toUpperCase() })} />
          <Input label="Role Name" required value={roleForm.name} onChange={(e) => setRoleForm({ ...roleForm, name: e.target.value })} />
          <Input label="Description" value={roleForm.description} onChange={(e) => setRoleForm({ ...roleForm, description: e.target.value })} />
          <Button type="submit" disabled={createRoleMut.isPending} className="w-full">Create Role</Button>
        </form>
      </Modal>

      <Modal open={Boolean(permModalRole)} onClose={() => setPermModalRole(null)} title={`Permissions — ${permModalRole?.name || ''}`} maxWidth="max-w-2xl">
        {permModalRole && (
          <div className="space-y-4">
            <div className="max-h-96 overflow-y-auto custom-scrollbar space-y-4 pr-1">
              {Object.entries(permsByModule).map(([mod, list]) => (
                <div key={mod} className="space-y-1.5">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{mod}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {list.map((p) => {
                      const checked = selectedPermIds.includes(p.id);
                      return (
                        <label key={p.id} className={`flex items-center gap-2 p-2 rounded-xl border text-xs cursor-pointer ${checked ? 'bg-violet-50 border-violet-300' : 'border-slate-200'}`}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) =>
                              setSelectedPermIds((prev) =>
                                e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                              )
                            }
                          />
                          <span className="font-mono truncate">{p.code}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
            <Button
              className="w-full"
              disabled={saveRolePermsMut.isPending}
              onClick={() => saveRolePermsMut.mutate({ roleId: permModalRole.id, permissionIds: selectedPermIds })}
            >
              Save Permissions ({selectedPermIds.length} selected)
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={invoiceModal} onClose={() => setInvoiceModal(false)} title="Generate SaaS Platform Invoice">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createInvoiceMut.mutate({
              restaurantId: Number(invoiceForm.restaurantId),
              amount: Number(invoiceForm.amount),
              taxRatePercent: Number(invoiceForm.taxRatePercent),
              status: invoiceForm.status,
              notes: invoiceForm.notes,
            });
          }}
          className="space-y-3"
        >
          <Select label="Restaurant Tenant" required value={invoiceForm.restaurantId} onChange={(e) => setInvoiceForm({ ...invoiceForm, restaurantId: e.target.value })}>
            {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          <div className="grid grid-cols-2 gap-3">
            <Input label="Base Amount (₹)" type="number" min={1} required value={invoiceForm.amount} onChange={(e) => setInvoiceForm({ ...invoiceForm, amount: e.target.value })} />
            <Input label="GST (%)" type="number" min={0} value={invoiceForm.taxRatePercent} onChange={(e) => setInvoiceForm({ ...invoiceForm, taxRatePercent: e.target.value })} />
          </div>
          <Select label="Status" value={invoiceForm.status} onChange={(e) => setInvoiceForm({ ...invoiceForm, status: e.target.value })}>
            <option value="PAID">PAID</option>
            <option value="PENDING">PENDING</option>
          </Select>
          <Input label="Notes" value={invoiceForm.notes} onChange={(e) => setInvoiceForm({ ...invoiceForm, notes: e.target.value })} />
          <Button type="submit" className="w-full">Generate Platform Invoice</Button>
        </form>
      </Modal>

      <Modal open={Boolean(refundInvModal)} onClose={() => setRefundInvModal(null)} title={`Refund ${refundInvModal?.invoiceNumber || ''}`}>
        {refundInvModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              refundInvMut.mutate({ id: refundInvModal.id, reason: refundReason.trim() });
            }}
            className="space-y-4"
          >
            <Input label="Approval Reason" required minLength={3} value={refundReason} onChange={(e) => setRefundReason(e.target.value)} />
            <Button type="submit" variant="danger" className="w-full">Approve &amp; Refund ₹{Number(refundInvModal.totalAmount).toFixed(2)}</Button>
          </form>
        )}
      </Modal>

      <Modal open={Boolean(ticketModal)} onClose={() => setTicketModal(null)} title={`Ticket — ${ticketModal?.subject || ''}`}>
        {ticketModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              ticketMut.mutate({ id: ticketModal.id, payload: ticketForm });
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-3">
              <Select label="Status" value={ticketForm.status} onChange={(e) => setTicketForm({ ...ticketForm, status: e.target.value })}>
                <option value="OPEN">OPEN</option>
                <option value="IN_PROGRESS">IN_PROGRESS</option>
                <option value="RESOLVED">RESOLVED</option>
                <option value="CLOSED">CLOSED</option>
              </Select>
              <Select label="Priority" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
              </Select>
            </div>
            <Input label="Resolution / Response" value={ticketForm.resolution} onChange={(e) => setTicketForm({ ...ticketForm, resolution: e.target.value })} />
            <Button type="submit" className="w-full">Update Ticket</Button>
          </form>
        )}
      </Modal>

      <Modal open={announceModal} onClose={() => setAnnounceModal(false)} title="Publish Platform Announcement">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            announceMut.mutate(announceForm);
          }}
          className="space-y-3"
        >
          <Input label="Title" required minLength={3} value={announceForm.title} onChange={(e) => setAnnounceForm({ ...announceForm, title: e.target.value })} />
          <Select label="Severity" value={announceForm.severity} onChange={(e) => setAnnounceForm({ ...announceForm, severity: e.target.value })}>
            <option value="INFO">INFO</option>
            <option value="WARNING">WARNING</option>
            <option value="MAINTENANCE">MAINTENANCE</option>
          </Select>
          <Input label="Message" required minLength={5} value={announceForm.message} onChange={(e) => setAnnounceForm({ ...announceForm, message: e.target.value })} />
          <Button type="submit" className="w-full">Publish Announcement</Button>
        </form>
      </Modal>
    </div>
  );
}
