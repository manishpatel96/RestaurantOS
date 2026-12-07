import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Settings,
  Building2,
  Users,
  Shield,
  Plus,
  Clock,
  Wallet,
  LifeBuoy,
  Percent,
  Tag,
  Copy,
  Check,
  Store,
  Search,
  LogIn,
  LogOut,
  CheckCircle2,
  ArrowRight,
  Pencil,
  Palette,
  Sparkles,
  Globe,
  Trash2,
  Lock,
  Wifi,
  Gamepad2,
  Trophy,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select } from '../../components/ui/Primitives';
import { WhiteLabelBrandEditor } from '../../components/branding/WhiteLabelBrandEditor';
import { fileToDataUrl } from '../../utils/brandingTheme';

export function SettingsPage() {
  const qc = useQueryClient();
  const { user, activeTenant, activeBranchId, setActiveBranch, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [tab, setTab] = useState('profile');
  const [branchModal, setBranchModal] = useState(false);
  const [editingBranchId, setEditingBranchId] = useState(null);
  const [staffModal, setStaffModal] = useState(false);
  const [taxModal, setTaxModal] = useState(false);
  const [discModal, setDiscModal] = useState(false);
  const [ticketModal, setTicketModal] = useState(false);
  const [roleEdit, setRoleEdit] = useState(null);
  const [copiedCode, setCopiedCode] = useState('');
  const [permSearch, setPermSearch] = useState('');
  const [auditSearch, setAuditSearch] = useState('');

  const [profileForm, setProfileForm] = useState({
    name: '',
    legalBusinessName: '',
    businessType: 'Independent Restaurant',
    gstNumber: '',
    panNumber: '',
    email: '',
    websiteUrl: '',
    country: 'India',
    state: '',
    city: '',
    postalCode: '',
    address: '',
    phone: '',
    currency: 'INR',
    currencySymbol: '₹',
  });
  const [brandForm, setBrandForm] = useState({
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
    customInvoiceBranding: false,
    qrShowCover: true,
  });
  const [newDomain, setNewDomain] = useState('');
  const [wifiForm, setWifiForm] = useState({
    branchId: '',
    ssid: '',
    password: '',
    encryption: 'WPA',
    isHidden: false,
    isActive: true,
    note: '',
  });
  const [gamesForm, setGamesForm] = useState({
    isEnabled: true,
    enabledGames: ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'],
    pointsPerWin: 25,
    maxPointsPerSession: 100,
    rewardCouponCode: '',
    welcomeMessage: '',
  });
  const [branchForm, setBranchForm] = useState({ code: '', name: '', address: '', phone: '', openTime: '09:00', closeTime: '23:00' });
  const [staffForm, setStaffForm] = useState({ fullName: '', email: '', phone: '', password: '', roleId: '', branchId: '' });
  const [taxForm, setTaxForm] = useState({ name: '', ratePercent: 5 });
  const [discForm, setDiscForm] = useState({ code: '', name: '', type: 'PERCENTAGE', value: 10, minOrderAmt: 0 });
  const [ticketForm, setTicketForm] = useState({ subject: '', description: '', priority: 'MEDIUM' });
  const [openingCash, setOpeningCash] = useState(2000);
  const [closingCash, setClosingCash] = useState(2000);
  const [selectedPermIds, setSelectedPermIds] = useState([]);

  const { data: profile } = useQuery({
    queryKey: ['restaurant-profile', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/profile')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  useEffect(() => {
    if (profile) {
      setProfileForm({
        name: profile.name || '',
        legalBusinessName: profile.legalBusinessName || '',
        businessType: profile.businessType || 'Independent Restaurant',
        gstNumber: profile.gstNumber || '',
        panNumber: profile.panNumber || '',
        email: profile.email || '',
        websiteUrl: profile.websiteUrl || '',
        country: profile.country || 'India',
        state: profile.state || '',
        city: profile.city || '',
        postalCode: profile.postalCode || '',
        address: profile.address || '',
        phone: profile.phone || '',
        currency: profile.currency || 'INR',
        currencySymbol: profile.currencySymbol || '₹',
      });
      const bp = profile.brandingProfile || profile.branding || {};
      setBrandForm({
        logoUrl: bp.logoUrl || profile.logoUrl || null,
        faviconUrl: bp.faviconUrl || null,
        coverImageUrl: bp.rawCoverImageUrl ?? bp.coverImageUrl ?? null,
        primaryColor: bp.primaryColor || '#F97316',
        secondaryColor: bp.secondaryColor || '#171923',
        accentColor: bp.accentColor || '#F59E0B',
        fontFamily: bp.fontFamily || 'Plus Jakarta Sans',
        description: bp.description || '',
        socialLinks: bp.socialLinks || {},
        customDomain: bp.rawCustomDomain ?? bp.customDomain ?? '',
        hidePlatformBranding: Boolean(bp.hidePlatformBranding),
        customInvoiceBranding: Boolean(bp.customInvoiceBranding),
        qrShowCover: bp.qrShowCover !== false,
      });
    }
  }, [profile]);

  const { data: staff = [] } = useQuery({
    queryKey: ['restaurant-staff', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/staff')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('staff.view'),
  });

  const { data: rolesData } = useQuery({
    queryKey: ['restaurant-roles', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/roles')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('staff.view'),
  });

  const { data: taxes = [] } = useQuery({
    queryKey: ['billing-taxes', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/billing/taxes')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('billing.view'),
  });

  const { data: discounts = [] } = useQuery({
    queryKey: ['billing-discounts', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/billing/discounts')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('billing.view'),
  });

  const { data: shifts = [] } = useQuery({
    queryKey: ['staff-shifts', activeBranchId],
    queryFn: async () => (await api.get('/restaurant/shifts')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: cashSessions = [] } = useQuery({
    queryKey: ['cash-sessions', activeBranchId],
    queryFn: async () => (await api.get('/restaurant/cash-sessions')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: tickets = [] } = useQuery({
    queryKey: ['tenant-tickets', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/tickets')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const { data: auditLogs = [] } = useQuery({
    queryKey: ['restaurant-audit', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/audit-logs')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('restaurant.view', 'reports.view'),
  });

  const { data: wifiData } = useQuery({
    queryKey: ['restaurant-wifi', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/restaurant/wifi')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('restaurant.view', 'table.view', 'branch.view'),
  });

  const { data: gamesData } = useQuery({
    queryKey: ['restaurant-games', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/restaurant/games')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && hasPermission('restaurant.view', 'customer.view', 'table.view'),
  });

  useEffect(() => {
    const cfg = wifiData?.activeConfig;
    if (cfg) {
      setWifiForm({
        branchId: cfg.branchId ? String(cfg.branchId) : '',
        ssid: cfg.ssid || '',
        password: cfg.password || '',
        encryption: cfg.encryption || 'WPA',
        isHidden: Boolean(cfg.isHidden),
        isActive: cfg.isActive !== false,
        note: cfg.note || '',
      });
    }
  }, [wifiData]);

  useEffect(() => {
    const gs = gamesData?.setting;
    if (gs) {
      setGamesForm({
        isEnabled: gs.isEnabled !== false,
        enabledGames: Array.isArray(gs.enabledGames) ? gs.enabledGames : ['FOOD_TRIVIA', 'SPIN_WHEEL', 'MEMORY_MATCH'],
        pointsPerWin: Number(gs.pointsPerWin || 25),
        maxPointsPerSession: Number(gs.maxPointsPerSession || 100),
        rewardCouponCode: gs.rewardCouponCode || '',
        welcomeMessage: gs.welcomeMessage || '',
      });
    }
  }, [gamesData]);

  const saveWifiMut = useMutation({
    mutationFn: (payload) =>
      api.put('/restaurant/wifi', {
        ...payload,
        branchId: payload.branchId ? Number(payload.branchId) : null,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['restaurant-wifi'] });
      showToast('Guest Wi-Fi credentials & QR updated!', 'success');
    },
    onError: (err) => showToast(err.response?.data?.message || 'Failed to update Wi-Fi settings', 'error'),
  });

  const saveGamesMut = useMutation({
    mutationFn: (payload) =>
      api.put('/restaurant/games', {
        ...payload,
        pointsPerWin: Number(payload.pointsPerWin || 25),
        maxPointsPerSession: Number(payload.maxPointsPerSession || 100),
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['restaurant-games'] });
      showToast('Table Games & Gamification settings updated!', 'success');
    },
    onError: (err) => showToast(err.response?.data?.message || 'Failed to update game settings', 'error'),
  });

  const saveProfileMut = useMutation({
    mutationFn: (payload) => api.patch('/restaurant/profile', payload),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['restaurant-profile'] });
      const me = await api.get('/auth/me');
      useAuthStore.getState().setSession(me.data.data);
      showToast('Restaurant profile & GST settings saved!', 'success');
    },
  });

  const saveBrandingMut = useMutation({
    mutationFn: (payload) => api.patch('/restaurant/branding', payload),
    onSuccess: async () => {
      qc.invalidateQueries({ queryKey: ['restaurant-profile'] });
      const me = await api.get('/auth/me');
      useAuthStore.getState().setSession(me.data.data);
      showToast('White-label branding updated across dashboard, bills & QR menu!', 'success');
    },
    onError: (err) => {
      showToast(err.response?.data?.message || 'Failed to update branding', 'error');
    },
  });

  const addDomainMut = useMutation({
    mutationFn: (payload) => api.post('/restaurant/domains', payload),
    onSuccess: () => {
      setNewDomain('');
      qc.invalidateQueries({ queryKey: ['restaurant-profile'] });
      showToast('Custom domain added!', 'success');
    },
    onError: (err) => {
      showToast(err.response?.data?.message || 'Could not add custom domain', 'error');
    },
  });

  const deleteDomainMut = useMutation({
    mutationFn: (id) => api.delete(`/restaurant/domains/${id}`),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['restaurant-profile'] });
      showToast('Domain removed', 'info');
    },
  });

  const handleTenantAssetUpload = async (kind, file) => {
    try {
      const dataUrl = await fileToDataUrl(file);
      const res = await api.post('/restaurant/branding/upload', { kind, dataUrl });
      const url = res.data.data.url;
      const fieldMap = { logo: 'logoUrl', favicon: 'faviconUrl', cover: 'coverImageUrl' };
      setBrandForm((prev) => ({ ...prev, [fieldMap[kind]]: url }));
      showToast(`${kind.toUpperCase()} uploaded — click Save White-Label Branding to publish!`, 'success');
    } catch (err) {
      showToast(err.response?.data?.message || 'Image upload failed', 'error');
    }
  };

  const saveBranchMut = useMutation({
    mutationFn: ({ id, payload }) =>
      id ? api.patch(`/restaurant/branches/${id}`, payload) : api.post('/restaurant/branches', payload),
    onSuccess: async (_res, vars) => {
      setBranchModal(false);
      setEditingBranchId(null);
      setBranchForm({ code: '', name: '', address: '', phone: '', openTime: '09:00', closeTime: '23:00' });
      qc.invalidateQueries({ queryKey: ['restaurant-profile'] });
      const me = await api.get('/auth/me');
      useAuthStore.getState().setSession(me.data.data);
      showToast(vars.id ? 'Branch details updated!' : 'New branch created successfully!', 'success');
    },
  });

  const addStaffMut = useMutation({
    mutationFn: (payload) => api.post('/restaurant/staff', payload),
    onSuccess: () => {
      setStaffModal(false);
      setStaffForm({ fullName: '', email: '', phone: '', password: '', roleId: '', branchId: '' });
      qc.invalidateQueries({ queryKey: ['restaurant-staff'] });
      showToast('Staff member added and assigned!', 'success');
    },
  });

  const addTaxMut = useMutation({
    mutationFn: (payload) => api.post('/billing/taxes', payload),
    onSuccess: () => {
      setTaxModal(false);
      setTaxForm({ name: '', ratePercent: 5 });
      qc.invalidateQueries({ queryKey: ['billing-taxes'] });
      showToast('Tax rate saved!', 'success');
    },
  });

  const addDiscMut = useMutation({
    mutationFn: (payload) => api.post('/billing/discounts', payload),
    onSuccess: () => {
      setDiscModal(false);
      setDiscForm({ code: '', name: '', type: 'PERCENTAGE', value: 10, minOrderAmt: 0 });
      qc.invalidateQueries({ queryKey: ['billing-discounts'] });
      showToast('Discount coupon created!', 'success');
    },
  });

  const saveRolePermsMut = useMutation({
    mutationFn: ({ roleId, permissionIds }) => api.put(`/restaurant/roles/${roleId}/permissions`, { permissionIds }),
    onSuccess: () => {
      setRoleEdit(null);
      qc.invalidateQueries({ queryKey: ['restaurant-roles'] });
      showToast('Role permissions updated!', 'success');
    },
  });

  const clockInMut = useMutation({
    mutationFn: () => api.post('/restaurant/shifts/clock-in'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-shifts'] });
      showToast('Clocked in for branch shift!', 'success');
    },
  });

  const clockOutMut = useMutation({
    mutationFn: () => api.post('/restaurant/shifts/clock-out'),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['staff-shifts'] });
      showToast('Clocked out from shift!', 'success');
    },
  });

  const openCashMut = useMutation({
    mutationFn: (amt) => api.post('/restaurant/cash-sessions/open', { openingCash: Number(amt) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cash-sessions'] });
      showToast('Cash drawer opened!', 'success');
    },
  });

  const closeCashMut = useMutation({
    mutationFn: ({ id, amt }) => api.post(`/restaurant/cash-sessions/${id}/close`, { closingCash: Number(amt) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['cash-sessions'] });
      showToast('Cash drawer closed and logged!', 'success');
    },
  });

  const addTicketMut = useMutation({
    mutationFn: (payload) => api.post('/restaurant/tickets', payload),
    onSuccess: () => {
      setTicketModal(false);
      setTicketForm({ subject: '', description: '', priority: 'MEDIUM' });
      qc.invalidateQueries({ queryKey: ['tenant-tickets'] });
      showToast('Support ticket submitted!', 'success');
    },
  });

  const copyCoupon = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(''), 1800);
    } catch {
      // ignore clipboard restrictions
    }
  };

  const branches = profile?.branches || [];
  const roles = rolesData?.roles || [];
  const allPermissions = rolesData?.allPermissions || [];
  const openCashSession = cashSessions.find((cs) => cs.status === 'OPEN');
  const combinedTaxPct = taxes.reduce((s, tx) => s + Number(tx.ratePercent || 0), 0);
  const activeShiftCount = shifts.filter((sh) => !sh.endedAt).length;
  const myOpenShift = shifts.find((sh) => !sh.endedAt && Number(sh.userId ?? sh.user?.id) === Number(user?.id));
  const canManageCash = hasPermission('payment.collect', 'branch.manage');

  const filteredPerms = allPermissions.filter((p) =>
    !permSearch.trim() ? true : p.code.toLowerCase().includes(permSearch.trim().toLowerCase())
  );

  const filteredLogs = auditLogs.filter((l) => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return true;
    return [l.user?.fullName, l.action, l.entityType, String(l.entityId)]
      .filter(Boolean)
      .join(' ')
      .toLowerCase()
      .includes(q);
  });

  const priorityTone = {
    HIGH: 'rose',
    MEDIUM: 'amber',
    LOW: 'sky',
  };

  return (
    <div className="space-y-6">
      <PageHeader
        icon={Settings}
        accent="from-slate-600 to-slate-800"
        title="Restaurant, Branches, Staff, Taxes & Operations"
        subtitle={`GSTIN: ${profile?.gstNumber || 'Not Set'} · Currency: ${profile?.currency || 'INR'} (${profile?.currencySymbol || '₹'})`}
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold text-amber-200">
            {branches.length} {branches.length === 1 ? 'BRANCH' : 'BRANCHES'}
          </span>
        }
        actions={
          <>
            {hasPermission('branch.manage') && (
              <Button
                variant="glass"
                size="sm"
                onClick={() => {
                  setEditingBranchId(null);
                  setBranchForm({ code: '', name: '', address: '', phone: '', openTime: '09:00', closeTime: '23:00' });
                  setBranchModal(true);
                }}
              >
                <Plus className="w-4 h-4 text-amber-300" /> Branch
              </Button>
            )}
            {hasPermission('staff.manage') && (
              <Button
                size="sm"
                onClick={() => {
                  setStaffForm({
                    ...staffForm,
                    roleId: roles[0]?.id || '',
                    branchId: activeBranchId || branches[0]?.id || '',
                  });
                  setStaffModal(true);
                }}
              >
                <Plus className="w-4 h-4" /> Staff Member
              </Button>
            )}
          </>
        }
      />

      {/* Quick Settings Overview Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          {
            id: 'branches',
            label: 'Branches',
            value: branches.length,
            sub: `${branches.find((b) => b.isMain)?.name || 'Primary'} active`,
            icon: Building2,
            tone: 'from-orange-500 to-amber-500',
          },
          {
            id: 'staff',
            label: 'Staff & Shifts',
            value: staff.length,
            sub: `${activeShiftCount} currently on shift`,
            icon: Users,
            tone: 'from-sky-500 to-blue-600',
          },
          {
            id: 'profile',
            label: 'Tax & Discounts',
            value: `${combinedTaxPct}%`,
            sub: `${discounts.length} active coupon(s)`,
            icon: Percent,
            tone: 'from-violet-500 to-purple-600',
          },
          {
            id: 'cash',
            label: 'Cash Register',
            value: openCashSession ? 'OPEN' : 'CLOSED',
            sub: openCashSession
              ? `Float ${sym}${Number(openCashSession.openingCash).toFixed(0)}`
              : 'Ready to open shift',
            icon: Wallet,
            tone: openCashSession ? 'from-emerald-500 to-teal-600' : 'from-slate-600 to-slate-800',
          },
        ].map((card, idx) => {
          const Icon = card.icon;
          const isCurrent = tab === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => setTab(card.id)}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`animate-fade-slide-up group text-left p-4 rounded-2xl bg-white border transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3 ${
                isCurrent ? 'border-brand-400 ring-2 ring-orange-100 shadow-md' : 'border-slate-200/80 shadow-sm'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">{card.label}</p>
                <p className="font-display text-xl sm:text-2xl font-extrabold text-slate-900 mt-0.5 tabular-nums">
                  {card.value}
                </p>
                <p className="text-[11px] text-slate-500 truncate mt-0.5">{card.sub}</p>
              </div>
              <span
                className={`w-10 h-10 rounded-2xl bg-gradient-to-br ${card.tone} text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-110 transition-transform`}
              >
                <Icon className="w-5 h-5" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Navigation Pills */}
      <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200/80 shadow-sm gap-1 overflow-x-auto max-w-full no-scrollbar">
        {[
          { id: 'profile', label: 'Profile & Taxes', icon: Percent },
          { id: 'branding', label: 'Brand & White-Label', icon: Palette },
          { id: 'engagement', label: 'Wi-Fi & Games', icon: Wifi },
          { id: 'branches', label: `Branches (${branches.length})`, icon: Building2 },
          { id: 'staff', label: `Staff & Shifts (${staff.length})`, icon: Users },
          { id: 'cash', label: 'Cash Drawer', icon: Wallet },
          { id: 'roles', label: `Roles & RBAC (${roles.length})`, icon: Shield },
          { id: 'tickets', label: `Support Tickets (${tickets.length})`, icon: LifeBuoy },
          { id: 'audit', label: 'Audit Logs', icon: Clock },
        ].map((tb) => (
          <button
            key={tb.id}
            type="button"
            onClick={() => setTab(tb.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 whitespace-nowrap transition-all ${
              tab === tb.id
                ? 'bg-gradient-to-r from-brand-600 to-brand-400 text-white shadow-md shadow-brand-500/20'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <tb.icon className="w-3.5 h-3.5" /> {tb.label}
          </button>
        ))}
      </div>

      {/* Tab Content Panels */}
      <div key={tab} className="animate-fade-slide-up">
        {tab === 'profile' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-orange-100 text-brand-600 flex items-center justify-center">
                    <Store className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="font-display font-extrabold text-slate-900 text-base">
                      Restaurant Profile &amp; GST
                    </h2>
                    <p className="text-xs text-slate-500">Printed on receipts, bills &amp; QR menus</p>
                  </div>
                </div>
                <Badge tone={profileForm.gstNumber ? 'emerald' : 'amber'}>
                  {profileForm.gstNumber ? 'GSTIN Active' : 'No GSTIN'}
                </Badge>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveProfileMut.mutate(profileForm);
                }}
                className="space-y-4"
              >
                <Input
                  label="Restaurant Name"
                  value={profileForm.name}
                  onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="GST Number"
                    value={profileForm.gstNumber}
                    onChange={(e) => setProfileForm({ ...profileForm, gstNumber: e.target.value })}
                  />
                  <Input
                    label="Phone"
                    value={profileForm.phone}
                    onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Currency Code"
                    value={profileForm.currency}
                    onChange={(e) => setProfileForm({ ...profileForm, currency: e.target.value })}
                  />
                  <Input
                    label="Currency Symbol"
                    value={profileForm.currencySymbol}
                    onChange={(e) => setProfileForm({ ...profileForm, currencySymbol: e.target.value })}
                  />
                </div>
                <Input
                  label="Address"
                  value={profileForm.address}
                  onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                />

                <div className="pt-1 flex items-center justify-between gap-3 flex-wrap">
                  <span className="text-xs text-slate-500">
                    Price preview:{' '}
                    <strong className="font-display text-slate-900 tabular-nums">
                      {profileForm.currencySymbol || '₹'}1,250.00
                    </strong>
                  </span>
                  {hasPermission('restaurant.manage') && (
                    <Button type="submit" disabled={saveProfileMut.isPending}>
                      <CheckCircle2 className="w-4 h-4" />
                      {saveProfileMut.isPending ? 'Saving...' : 'Save Restaurant Profile'}
                    </Button>
                  )}
                </div>
              </form>
            </Card>

            <div className="space-y-6">
              <Card className="p-6 space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                      <Percent className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-display font-extrabold text-slate-900 text-base">Tax Rates (GST)</h2>
                      <p className="text-[11px] text-slate-500">
                        Combined invoice tax: <strong>{combinedTaxPct}%</strong>
                      </p>
                    </div>
                  </div>
                  {hasPermission('billing.config') && (
                    <Button size="sm" variant="outline" onClick={() => setTaxModal(true)}>
                      <Plus className="w-3.5 h-3.5" /> Tax
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {taxes.map((t) => (
                    <div
                      key={t.id}
                      className="flex justify-between items-center text-sm px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70"
                    >
                      <span className="font-bold text-slate-800">{t.name}</span>
                      <Badge tone="sky">{Number(t.ratePercent)}%</Badge>
                    </div>
                  ))}
                  {taxes.length === 0 && <p className="text-xs text-slate-400">No tax rates configured.</p>}
                </div>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex justify-between items-center pb-3 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                      <Tag className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-display font-extrabold text-slate-900 text-base">Discount Coupons</h2>
                      <p className="text-[11px] text-slate-500">Apply at POS or Billing desk</p>
                    </div>
                  </div>
                  {hasPermission('billing.config') && (
                    <Button size="sm" variant="outline" onClick={() => setDiscModal(true)}>
                      <Plus className="w-3.5 h-3.5" /> Coupon
                    </Button>
                  )}
                </div>
                <div className="space-y-2">
                  {discounts.map((d) => (
                    <div
                      key={d.id}
                      className="flex justify-between items-center gap-3 text-sm px-3.5 py-2.5 rounded-xl bg-slate-50/80 border border-slate-200/70"
                    >
                      <div className="min-w-0 flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => copyCoupon(d.code)}
                          className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-orange-50 border border-orange-200 font-mono text-xs font-extrabold text-brand-700 hover:bg-orange-100 transition-colors"
                          title="Copy coupon code"
                        >
                          {d.code}
                          {copiedCode === d.code ? (
                            <Check className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <Copy className="w-3 h-3 opacity-60" />
                          )}
                        </button>
                        <span className="text-xs font-semibold text-slate-600 truncate">{d.name}</span>
                        {Number(d.minOrderAmt || 0) > 0 && (
                          <span className="text-[10px] text-slate-400">Min {sym}{Number(d.minOrderAmt)}</span>
                        )}
                      </div>
                      <Badge tone="emerald">
                        {d.type === 'PERCENTAGE' ? `${Number(d.value)}%` : `${sym}${Number(d.value)}`}
                      </Badge>
                    </div>
                  ))}
                  {discounts.length === 0 && <p className="text-xs text-slate-400">No coupons created yet.</p>}
                </div>
              </Card>
            </div>
          </div>
        )}

        {tab === 'branding' && (
          <div className="space-y-6">
            {/* Plan Entitlements Summary Banner */}
            <Card className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 bg-gradient-to-r from-slate-900 to-slate-800 text-white border-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-brand-400" />
                  <h2 className="font-display font-extrabold text-base">
                    White-Label Branding &amp; Custom Identity
                  </h2>
                  <Badge tone="orange">{profile?.entitlements?.tierLabel || 'Basic'} Plan</Badge>
                </div>
                <p className="text-xs text-slate-300">
                  Customize your restaurant logo, favicon, colors, QR dining banner, and tax invoices across all branches.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 text-[11px]">
                {[
                  { label: 'Own Logo & Colors', ok: profile?.entitlements?.customLogo !== false },
                  { label: 'Cover Banner', ok: Boolean(profile?.entitlements?.coverImage) },
                  { label: 'Invoice Branding', ok: Boolean(profile?.entitlements?.customInvoiceBranding) },
                  { label: 'Hide RestaurantOS', ok: Boolean(profile?.entitlements?.removePlatformBranding) },
                  { label: 'Custom Domain', ok: Boolean(profile?.entitlements?.customDomain) },
                ].map((f) => (
                  <span
                    key={f.label}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-bold ${
                      f.ok
                        ? 'bg-emerald-500/15 border-emerald-400/30 text-emerald-300'
                        : 'bg-white/5 border-white/10 text-slate-400'
                    }`}
                  >
                    {f.ok ? <CheckCircle2 className="w-3 h-3" /> : <Lock className="w-3 h-3" />}
                    {f.label}
                  </span>
                ))}
              </div>
            </Card>

            {/* Brand Visual Editor & Live Preview */}
            <Card className="p-6 space-y-5">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveBrandingMut.mutate(brandForm);
                }}
                className="space-y-5"
              >
                <WhiteLabelBrandEditor
                  restaurantName={profileForm.name || activeTenant?.name}
                  businessType={profileForm.businessType}
                  address={profileForm.address}
                  phone={profileForm.phone}
                  websiteUrl={profileForm.websiteUrl}
                  branding={brandForm}
                  entitlements={profile?.entitlements || null}
                  onChange={(patch) => setBrandForm((prev) => ({ ...prev, ...patch }))}
                  onUploadFile={handleTenantAssetUpload}
                />

                {hasPermission('restaurant.manage') && (
                  <div className="flex justify-end pt-2 border-t border-slate-100">
                    <Button type="submit" disabled={saveBrandingMut.isPending}>
                      <CheckCircle2 className="w-4 h-4" />
                      {saveBrandingMut.isPending ? 'Publishing Brand Theme...' : 'Save White-Label Branding'}
                    </Button>
                  </div>
                )}
              </form>
            </Card>

            {/* Legal Business Details & Custom Domains */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6 space-y-4">
                <h3 className="font-display font-extrabold text-slate-900 text-base">
                  Extended Business &amp; Legal Identity
                </h3>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveProfileMut.mutate(profileForm);
                  }}
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  <Input label="Legal Business Name" value={profileForm.legalBusinessName} onChange={(e) => setProfileForm({ ...profileForm, legalBusinessName: e.target.value })} />
                  <Select label="Business Type" value={profileForm.businessType} onChange={(e) => setProfileForm({ ...profileForm, businessType: e.target.value })}>
                    <option value="Independent Restaurant">Independent Restaurant</option>
                    <option value="Multi-Branch Chain">Multi-Branch Chain</option>
                    <option value="Café / Bakery">Café / Bakery</option>
                    <option value="Fine Dining">Fine Dining</option>
                    <option value="Hotel Dining">Hotel Dining</option>
                    <option value="Cloud Kitchen">Cloud Kitchen</option>
                  </Select>
                  <Input label="PAN Number" value={profileForm.panNumber} onChange={(e) => setProfileForm({ ...profileForm, panNumber: e.target.value })} />
                  <Input label="Website URL" value={profileForm.websiteUrl} onChange={(e) => setProfileForm({ ...profileForm, websiteUrl: e.target.value })} />
                  <Input label="City" value={profileForm.city} onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })} />
                  <Input label="State" value={profileForm.state} onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })} />
                  <Input label="Country" value={profileForm.country} onChange={(e) => setProfileForm({ ...profileForm, country: e.target.value })} />
                  <Input label="Postal Code" value={profileForm.postalCode} onChange={(e) => setProfileForm({ ...profileForm, postalCode: e.target.value })} />
                  {hasPermission('restaurant.manage') && (
                    <div className="sm:col-span-2 flex justify-end pt-2">
                      <Button type="submit" disabled={saveProfileMut.isPending} variant="secondary">
                        Save Legal &amp; Address Details
                      </Button>
                    </div>
                  )}
                </form>
              </Card>

              <Card className="p-6 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display font-extrabold text-slate-900 text-base flex items-center gap-2">
                      <Globe className="w-4 h-4 text-brand-500" /> Custom Domains (Enterprise)
                    </h3>
                    <p className="text-xs text-slate-500">Serve your QR menu &amp; portal on menu.yourbrand.com</p>
                  </div>
                  <Badge tone={profile?.entitlements?.customDomain ? 'emerald' : 'amber'}>
                    {profile?.entitlements?.customDomain ? 'Unlocked' : 'Enterprise Only'}
                  </Badge>
                </div>

                {hasPermission('restaurant.manage') && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newDomain.trim()) return;
                      addDomainMut.mutate({ domain: newDomain.trim(), isPrimary: (profile?.domains || []).length === 0 });
                    }}
                    className="flex gap-2"
                  >
                    <input
                      type="text"
                      disabled={!profile?.entitlements?.customDomain}
                      placeholder="menu.yourrestaurant.com"
                      value={newDomain}
                      onChange={(e) => setNewDomain(e.target.value)}
                      className="flex-1 px-3 py-2 text-sm rounded-xl border border-slate-200 bg-slate-50 disabled:opacity-60"
                    />
                    <Button type="submit" size="sm" disabled={!profile?.entitlements?.customDomain || addDomainMut.isPending}>
                      Add Domain
                    </Button>
                  </form>
                )}

                <div className="space-y-2">
                  {(profile?.domains || []).map((dom) => (
                    <div key={dom.id} className="flex items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">{dom.domain}</p>
                        <p className="text-[11px] font-mono text-slate-500 truncate">TXT: {dom.verificationToken}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <Badge tone={dom.isVerified ? 'emerald' : 'amber'}>
                          {dom.isVerified ? 'Verified' : 'DNS Pending'}
                        </Badge>
                        {hasPermission('restaurant.manage') && (
                          <button
                            type="button"
                            onClick={() => deleteDomainMut.mutate(dom.id)}
                            className="p-1 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                  {(!profile?.domains || profile.domains.length === 0) && (
                    <p className="text-xs text-slate-400">No custom domains configured yet.</p>
                  )}
                </div>
              </Card>
            </div>
          </div>
        )}

        {tab === 'engagement' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Guest Wi-Fi Configurator */}
            <Card className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center">
                    <Wifi className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="font-display font-extrabold text-slate-900 text-base">Guest Wi-Fi Management</h2>
                    <p className="text-xs text-slate-500">Shown with instant password copy &amp; QR on every table menu</p>
                  </div>
                </div>
                {wifiData?.activeConfig?.qrDataUrl && (
                  <img
                    src={wifiData.activeConfig.qrDataUrl}
                    alt="Active Guest Wi-Fi QR"
                    className="w-14 h-14 rounded-xl border border-slate-200 p-1 bg-white shrink-0"
                  />
                )}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveWifiMut.mutate(wifiForm);
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Select
                    label="Scope (Restaurant or Branch)"
                    value={wifiForm.branchId}
                    onChange={(e) => setWifiForm({ ...wifiForm, branchId: e.target.value })}
                  >
                    <option value="">All Branches (Restaurant-Wide)</option>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name} ({b.code})</option>
                    ))}
                  </Select>
                  <Select
                    label="Security Type"
                    value={wifiForm.encryption}
                    onChange={(e) => setWifiForm({ ...wifiForm, encryption: e.target.value })}
                  >
                    <option value="WPA">WPA / WPA2 / WPA3</option>
                    <option value="WEP">WEP</option>
                    <option value="nopass">Open Network (No Password)</option>
                  </Select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Input
                    label="Wi-Fi Network Name (SSID) *"
                    required
                    placeholder="SpiceGarden_Guest_5G"
                    value={wifiForm.ssid}
                    onChange={(e) => setWifiForm({ ...wifiForm, ssid: e.target.value })}
                  />
                  <Input
                    label="Wi-Fi Password"
                    disabled={wifiForm.encryption === 'nopass'}
                    placeholder="Guest password"
                    value={wifiForm.password}
                    onChange={(e) => setWifiForm({ ...wifiForm, password: e.target.value })}
                  />
                </div>

                <Input
                  label="Welcome Note for Guests"
                  placeholder="Complimentary high-speed dining Wi-Fi"
                  value={wifiForm.note}
                  onChange={(e) => setWifiForm({ ...wifiForm, note: e.target.value })}
                />

                <div className="flex flex-wrap gap-5 text-xs font-bold text-slate-700">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiForm.isActive}
                      onChange={(e) => setWifiForm({ ...wifiForm, isActive: e.target.checked })}
                    />
                    Show Guest Wi-Fi on QR Menus
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={wifiForm.isHidden}
                      onChange={(e) => setWifiForm({ ...wifiForm, isHidden: e.target.checked })}
                    />
                    Hidden SSID
                  </label>
                </div>

                {hasPermission('restaurant.manage', 'table.manage', 'branch.manage') && (
                  <Button type="submit" disabled={saveWifiMut.isPending} className="w-full">
                    {saveWifiMut.isPending ? 'Saving Wi-Fi QR...' : 'Save Guest Wi-Fi & Generate QR'}
                  </Button>
                )}
              </form>
            </Card>

            {/* Table Games & Gamification Configurator */}
            <Card className="p-6 space-y-5">
              <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100">
                <div className="flex items-center gap-3">
                  <span className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-600 flex items-center justify-center">
                    <Gamepad2 className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 className="font-display font-extrabold text-slate-900 text-base">Table Games &amp; Gamification</h2>
                    <p className="text-xs text-slate-500">Table mini-games, quizzes &amp; loyalty point rewards</p>
                  </div>
                </div>
                <Badge tone={gamesForm.isEnabled ? 'emerald' : 'slate'}>
                  {gamesForm.isEnabled ? 'Enabled' : 'Paused'}
                </Badge>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  saveGamesMut.mutate(gamesForm);
                }}
                className="space-y-4"
              >
                <label className="flex items-center gap-2 text-xs font-extrabold text-slate-800 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={gamesForm.isEnabled}
                    onChange={(e) => setGamesForm({ ...gamesForm, isEnabled: e.target.checked })}
                  />
                  Enable Interactive Table Games on Customer QR Menus
                </label>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">Active Mini-Games</label>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { id: 'FOOD_TRIVIA', label: 'Culinary Trivia Quiz' },
                      { id: 'SPIN_WHEEL', label: 'Spin & Win Wheel' },
                      { id: 'MEMORY_MATCH', label: 'Memory Match' },
                    ].map((gm) => {
                      const active = gamesForm.enabledGames.includes(gm.id);
                      return (
                        <label key={gm.id} className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer ${active ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-white border-slate-200 text-slate-600'}`}>
                          <input
                            type="checkbox"
                            checked={active}
                            onChange={(e) =>
                              setGamesForm((prev) => ({
                                ...prev,
                                enabledGames: e.target.checked
                                  ? [...prev.enabledGames, gm.id]
                                  : prev.enabledGames.filter((x) => x !== gm.id),
                              }))
                            }
                          />
                          {gm.label}
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <Input
                    label="Points Per Win"
                    type="number"
                    min={1}
                    max={500}
                    value={gamesForm.pointsPerWin}
                    onChange={(e) => setGamesForm({ ...gamesForm, pointsPerWin: e.target.value })}
                  />
                  <Input
                    label="Max Pts / Table Session"
                    type="number"
                    min={10}
                    max={2000}
                    value={gamesForm.maxPointsPerSession}
                    onChange={(e) => setGamesForm({ ...gamesForm, maxPointsPerSession: e.target.value })}
                  />
                  <Input
                    label="Reward Coupon Code"
                    placeholder="WELCOME10"
                    value={gamesForm.rewardCouponCode}
                    onChange={(e) => setGamesForm({ ...gamesForm, rewardCouponCode: e.target.value.toUpperCase() })}
                  />
                </div>

                <Input
                  label="Welcome Prompt"
                  value={gamesForm.welcomeMessage}
                  onChange={(e) => setGamesForm({ ...gamesForm, welcomeMessage: e.target.value })}
                />

                {hasPermission('restaurant.manage', 'customer.manage') && (
                  <Button type="submit" disabled={saveGamesMut.isPending} className="w-full">
                    {saveGamesMut.isPending ? 'Saving Game Rules...' : 'Save Table Game Settings'}
                  </Button>
                )}
              </form>

              {(gamesData?.recentScores || []).length > 0 && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Trophy className="w-3.5 h-3.5 text-amber-500" /> Recent Table Champions
                  </p>
                  <div className="space-y-1.5 max-h-36 overflow-y-auto">
                    {gamesData.recentScores.slice(0, 6).map((sc) => (
                      <div key={sc.id} className="flex justify-between items-center text-xs px-3 py-1.5 rounded-xl bg-slate-50 border border-slate-100">
                        <span className="font-bold text-slate-800">{sc.playerName} · {sc.gameType.replace('_', ' ')}</span>
                        <span className="font-mono font-bold text-emerald-700">{sc.score} pts (+{sc.pointsAwarded} loyalty)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          </div>
        )}

        {tab === 'branches' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {branches.map((br) => {
              const isSelectedBranch = Number(activeBranchId) === Number(br.id);
              return (
                <Card
                  key={br.id}
                  className={`p-6 space-y-4 transition-all ${
                    isSelectedBranch ? 'border-brand-400 ring-2 ring-orange-100' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-md shrink-0">
                        <Building2 className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="font-display font-extrabold text-slate-900 text-lg leading-tight">
                          {br.name}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">{br.address || 'Branch address not set'}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {br.isMain && <Badge tone="orange">MAIN</Badge>}
                      <Badge tone="slate">{br.code}</Badge>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 text-slate-600 font-semibold">
                      <Clock className="w-3.5 h-3.5 text-brand-600" />
                      {br.openTime} – {br.closeTime} {br.phone ? `· ${br.phone}` : ''}
                    </span>

                    <div className="flex items-center gap-2">
                      {hasPermission('branch.manage') && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            setEditingBranchId(br.id);
                            setBranchForm({
                              code: br.code || '',
                              name: br.name || '',
                              address: br.address || '',
                              phone: br.phone || '',
                              openTime: br.openTime || '09:00',
                              closeTime: br.closeTime || '23:00',
                            });
                            setBranchModal(true);
                          }}
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </Button>
                      )}
                      {isSelectedBranch ? (
                        <Badge tone="emerald">Current Active Branch</Badge>
                      ) : (
                        <Button size="sm" variant="outline" onClick={() => setActiveBranch(br.id)}>
                          Switch Branch <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}

        {tab === 'staff' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                <h2 className="font-display font-extrabold text-slate-900">Staff Directory</h2>
                <Badge tone="orange">{staff.length} Members</Badge>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                    <tr>
                      <th className="px-5 py-3 text-left font-extrabold">Staff Member</th>
                      <th className="px-5 py-3 text-left font-extrabold">Role</th>
                      <th className="px-5 py-3 text-left font-extrabold">Branches</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {staff.map((m) => (
                      <tr key={m.id} className="hover:bg-orange-50/30 transition-colors">
                        <td className="px-5 py-3.5 flex items-center gap-3">
                          <span className="w-9 h-9 rounded-xl bg-slate-900 text-amber-300 font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                            {(m.user?.fullName || 'S').slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 truncate">{m.user?.fullName}</p>
                            <p className="text-xs text-slate-500 truncate">{m.user?.email}</p>
                          </div>
                        </td>
                        <td className="px-5 py-3.5"><Badge tone="orange">{m.role?.name}</Badge></td>
                        <td className="px-5 py-3.5 text-xs font-medium text-slate-600">
                          {m.user?.branchAssigns?.map((ba) => ba.branch?.name).join(', ') || 'All Branches'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card>

            <Card className="p-6 space-y-4">
              <div className="flex flex-wrap justify-between items-center gap-2 pb-3 border-b border-slate-100">
                <div>
                  <h2 className="font-display font-extrabold text-slate-900">Branch Staff Shifts</h2>
                  <p className="text-xs text-slate-500">{activeShiftCount} active on floor right now</p>
                </div>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="success"
                    disabled={clockInMut.isPending || Boolean(myOpenShift)}
                    title={myOpenShift ? 'You already have an active shift' : 'Clock in to current branch'}
                    onClick={() => clockInMut.mutate()}
                  >
                    <LogIn className="w-3.5 h-3.5" /> Clock In
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={clockOutMut.isPending || !myOpenShift}
                    title={!myOpenShift ? 'No active shift to clock out from' : 'End your active shift'}
                    onClick={() => clockOutMut.mutate()}
                  >
                    <LogOut className="w-3.5 h-3.5" /> Clock Out
                  </Button>
                </div>
              </div>
              <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto custom-scrollbar">
                {shifts.map((sh) => (
                  <div key={sh.id} className="py-3 flex justify-between items-center gap-2">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{sh.user?.fullName}</p>
                      <p className="text-slate-500">In: {new Date(sh.startedAt).toLocaleString()}</p>
                    </div>
                    <Badge tone={sh.endedAt ? 'slate' : 'emerald'}>
                      {!sh.endedAt && <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-ping" />}
                      {sh.endedAt ? `Out ${new Date(sh.endedAt).toLocaleTimeString()}` : 'ON SHIFT'}
                    </Badge>
                  </div>
                ))}
                {shifts.length === 0 && <p className="text-slate-400 py-6 text-center">No shifts logged yet.</p>}
              </div>
            </Card>
          </div>
        )}

        {tab === 'cash' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                <h2 className="font-display font-extrabold text-slate-900 text-base">Cash Drawer Register</h2>
                <Badge tone={openCashSession ? 'emerald' : 'slate'}>
                  {openCashSession ? 'ACTIVE SHIFT' : 'CLOSED'}
                </Badge>
              </div>
              {!canManageCash ? (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                  {openCashSession
                    ? `Register is OPEN (opened by ${openCashSession.user?.fullName || 'Staff'} with ${sym}${Number(openCashSession.openingCash).toFixed(2)}). You need payment or branch management permission to open or close the drawer.`
                    : 'Register is currently closed. You need payment or branch management permission to open a cash register session.'}
                </div>
              ) : openCashSession ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 space-y-1">
                    <p className="font-display font-extrabold text-emerald-900 text-sm flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                      Register OPEN
                    </p>
                    <p className="text-xs text-emerald-800">
                      Opened by <strong>{openCashSession.user?.fullName}</strong> · Opening Cash:{' '}
                      <strong className="tabular-nums">{sym}{Number(openCashSession.openingCash).toFixed(2)}</strong>
                    </p>
                  </div>
                  <Input
                    label={`Closing Cash Count (${sym})`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={closingCash}
                    onChange={(e) => setClosingCash(e.target.value)}
                  />
                  <Button
                    variant="danger"
                    disabled={closeCashMut.isPending}
                    onClick={() => closeCashMut.mutate({ id: openCashSession.id, amt: closingCash })}
                  >
                    {closeCashMut.isPending ? 'Closing...' : 'Close Cash Register'}
                  </Button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                    Open a cash register session with your starting float before collecting cash payments.
                  </div>
                  <Input
                    label={`Opening Cash Float (${sym})`}
                    type="number"
                    min={0}
                    step="0.01"
                    value={openingCash}
                    onChange={(e) => setOpeningCash(e.target.value)}
                  />
                  <Button disabled={openCashMut.isPending} onClick={() => openCashMut.mutate(openingCash)}>
                    {openCashMut.isPending ? 'Opening...' : 'Open Cash Register'}
                  </Button>
                </div>
              )}
            </Card>

            <Card className="p-6 space-y-3">
              <h2 className="font-display font-extrabold text-slate-900 text-base pb-3 border-b border-slate-100">
                Cash Session History
              </h2>
              <div className="divide-y divide-slate-100 text-xs max-h-96 overflow-y-auto custom-scrollbar">
                {cashSessions.map((cs) => (
                  <div key={cs.id} className="py-3 flex justify-between items-center gap-2">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{cs.user?.fullName}</p>
                      <p className="text-slate-500 tabular-nums">
                        Open: {sym}{Number(cs.openingCash).toFixed(0)} · Close:{' '}
                        {cs.closingCash != null ? `${sym}${Number(cs.closingCash).toFixed(0)}` : 'Active'}
                      </p>
                    </div>
                    <Badge tone={cs.status === 'OPEN' ? 'emerald' : 'slate'}>{cs.status}</Badge>
                  </div>
                ))}
                {cashSessions.length === 0 && (
                  <p className="text-slate-400 py-6 text-center">No cash drawer history yet.</p>
                )}
              </div>
            </Card>
          </div>
        )}

        {tab === 'roles' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {roles.map((r) => (
              <Card key={r.id} className="p-5 space-y-3 hover:border-brand-300 transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-9 h-9 rounded-xl bg-violet-100 text-violet-600 flex items-center justify-center shrink-0">
                      <Shield className="w-4 h-4" />
                    </span>
                    <h3 className="font-display font-extrabold text-slate-900">{r.name}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone="sky">{r.rolePermissions?.length || 0} perms</Badge>
                    {hasPermission('staff.manage') && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setPermSearch('');
                          setSelectedPermIds(r.rolePermissions?.map((rp) => rp.permissionId) || []);
                          setRoleEdit(r);
                        }}
                      >
                        Edit Perms
                      </Button>
                    )}
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">{r.description}</p>
              </Card>
            ))}
          </div>
        )}

        {tab === 'tickets' && (
          <Card className="p-6 space-y-4">
            <div className="flex justify-between items-center pb-3 border-b border-slate-100">
              <div>
                <h2 className="font-display font-extrabold text-slate-900 text-base">SaaS Support Tickets</h2>
                <p className="text-xs text-slate-500">Direct channel to RestaurantOS platform engineering</p>
              </div>
              <Button size="sm" onClick={() => setTicketModal(true)}>
                <Plus className="w-4 h-4" /> Raise Ticket
              </Button>
            </div>
            <div className="divide-y divide-slate-100">
              {tickets.map((tk) => (
                <div key={tk.id} className="py-3.5 flex flex-wrap justify-between items-center gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-bold text-sm text-slate-900">{tk.subject}</p>
                      {tk.priority && <Badge tone={priorityTone[tk.priority] || 'slate'}>{tk.priority}</Badge>}
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">{tk.description}</p>
                  </div>
                  <Badge tone={tk.status === 'RESOLVED' ? 'emerald' : 'amber'}>{tk.status}</Badge>
                </div>
              ))}
              {tickets.length === 0 && (
                <div className="py-10 text-center text-xs text-slate-400">
                  No support tickets raised. Need help? Click &ldquo;Raise Ticket&rdquo; above.
                </div>
              )}
            </div>
          </Card>
        )}

        {tab === 'audit' && (
          <Card className="overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
              <h2 className="font-display font-extrabold text-slate-900 text-base">Security &amp; Audit Logs</h2>
              <div className="relative w-full sm:w-64">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search user, action, entity..."
                  className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
                />
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-slate-50 uppercase text-slate-500">
                  <tr>
                    <th className="px-5 py-3 text-left font-extrabold">Timestamp</th>
                    <th className="px-5 py-3 text-left font-extrabold">User</th>
                    <th className="px-5 py-3 text-left font-extrabold">Action</th>
                    <th className="px-5 py-3 text-left font-extrabold">Entity</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredLogs.map((l) => (
                    <tr key={l.id} className="hover:bg-orange-50/30 transition-colors">
                      <td className="px-5 py-3 text-slate-500 tabular-nums">
                        {new Date(l.createdAt).toLocaleString()}
                      </td>
                      <td className="px-5 py-3 font-bold text-slate-800">{l.user?.fullName || 'System'}</td>
                      <td className="px-5 py-3">
                        <Badge
                          tone={
                            /DELETE|CANCEL|REMOVE/i.test(l.action)
                              ? 'rose'
                              : /CREATE|ADD|OPEN/i.test(l.action)
                              ? 'emerald'
                              : 'sky'
                          }
                        >
                          {l.action}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-slate-600 font-medium">
                        {l.entityType} #{l.entityId}
                      </td>
                    </tr>
                  ))}
                  {filteredLogs.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-5 py-8 text-center text-slate-400">
                        No matching audit logs found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </div>

      {/* Modals */}
      <Modal
        open={branchModal}
        onClose={() => {
          setBranchModal(false);
          setEditingBranchId(null);
        }}
        title={editingBranchId ? 'Edit Branch Details' : 'Create New Branch'}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveBranchMut.mutate({
              id: editingBranchId,
              payload: editingBranchId
                ? {
                    name: branchForm.name,
                    address: branchForm.address,
                    phone: branchForm.phone,
                    openTime: branchForm.openTime,
                    closeTime: branchForm.closeTime,
                  }
                : branchForm,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Branch Code"
            required
            minLength={2}
            maxLength={20}
            disabled={Boolean(editingBranchId)}
            placeholder="e.g. HSR"
            value={branchForm.code}
            onChange={(e) => setBranchForm({ ...branchForm, code: e.target.value.toUpperCase() })}
          />
          <Input label="Branch Name" required minLength={2} maxLength={120} value={branchForm.name} onChange={(e) => setBranchForm({ ...branchForm, name: e.target.value })} />
          <Input label="Address" value={branchForm.address} onChange={(e) => setBranchForm({ ...branchForm, address: e.target.value })} />
          <Input label="Phone" value={branchForm.phone} onChange={(e) => setBranchForm({ ...branchForm, phone: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Input label="Open Time" type="time" value={branchForm.openTime} onChange={(e) => setBranchForm({ ...branchForm, openTime: e.target.value })} />
            <Input label="Close Time" type="time" value={branchForm.closeTime} onChange={(e) => setBranchForm({ ...branchForm, closeTime: e.target.value })} />
          </div>
          <Button type="submit" disabled={saveBranchMut.isPending} className="w-full">
            {saveBranchMut.isPending
              ? editingBranchId
                ? 'Saving Changes...'
                : 'Creating Branch...'
              : editingBranchId
              ? 'Save Branch Changes'
              : 'Create Branch'}
          </Button>
        </form>
      </Modal>

      <Modal open={staffModal} onClose={() => setStaffModal(false)} title="Add Staff Member">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const resolvedRoleId = Number(staffForm.roleId || roles[0]?.id);
            const resolvedBranchId = Number(staffForm.branchId || activeBranchId || branches[0]?.id);
            addStaffMut.mutate({
              fullName: staffForm.fullName,
              email: staffForm.email,
              phone: staffForm.phone || undefined,
              password: staffForm.password,
              roleId: resolvedRoleId,
              branchIds: resolvedBranchId ? [resolvedBranchId] : [],
            });
          }}
          className="space-y-4"
        >
          <Input label="Full Name" required minLength={2} value={staffForm.fullName} onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })} />
          <Input label="Email" type="email" required value={staffForm.email} onChange={(e) => setStaffForm({ ...staffForm, email: e.target.value })} />
          <Input label="Phone (optional)" placeholder="+91 9876543210" value={staffForm.phone} onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })} />
          <Input label="Password" type="password" required minLength={6} value={staffForm.password} onChange={(e) => setStaffForm({ ...staffForm, password: e.target.value })} />
          <Select label="Role" value={staffForm.roleId} onChange={(e) => setStaffForm({ ...staffForm, roleId: e.target.value })}>
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </Select>
          <Select label="Assigned Branch" value={staffForm.branchId} onChange={(e) => setStaffForm({ ...staffForm, branchId: e.target.value })}>
            {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </Select>
          <Button type="submit" disabled={addStaffMut.isPending} className="w-full">
            {addStaffMut.isPending ? 'Adding Staff...' : 'Add Staff Member'}
          </Button>
        </form>
      </Modal>

      <Modal open={taxModal} onClose={() => setTaxModal(false)} title="Add Tax Rate">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTaxMut.mutate({ name: taxForm.name, ratePercent: Number(taxForm.ratePercent) });
          }}
          className="space-y-4"
        >
          <Input label="Tax Name (e.g. Service Tax)" required minLength={2} value={taxForm.name} onChange={(e) => setTaxForm({ ...taxForm, name: e.target.value })} />
          <Input label="Percentage (%)" type="number" min={0} step="0.1" required value={taxForm.ratePercent} onChange={(e) => setTaxForm({ ...taxForm, ratePercent: e.target.value })} />
          <Button type="submit" disabled={addTaxMut.isPending} className="w-full">
            {addTaxMut.isPending ? 'Saving...' : 'Save Tax Rate'}
          </Button>
        </form>
      </Modal>

      <Modal open={discModal} onClose={() => setDiscModal(false)} title="Add Discount Coupon">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addDiscMut.mutate({
              code: discForm.code,
              name: discForm.name,
              type: discForm.type,
              value: Number(discForm.value),
              minOrderAmt: Number(discForm.minOrderAmt),
            });
          }}
          className="space-y-4"
        >
          <Input label="Coupon Code" required minLength={2} value={discForm.code} onChange={(e) => setDiscForm({ ...discForm, code: e.target.value.toUpperCase() })} />
          <Input label="Offer Name" required minLength={2} value={discForm.name} onChange={(e) => setDiscForm({ ...discForm, name: e.target.value })} />
          <div className="grid grid-cols-2 gap-3">
            <Select label="Type" value={discForm.type} onChange={(e) => setDiscForm({ ...discForm, type: e.target.value })}>
              <option value="PERCENTAGE">Percentage (%)</option>
              <option value="FIXED">Fixed Amount ({sym})</option>
            </Select>
            <Input label="Value" type="number" min={0} step="0.01" required value={discForm.value} onChange={(e) => setDiscForm({ ...discForm, value: e.target.value })} />
          </div>
          <Input label={`Min Order (${sym})`} type="number" min={0} value={discForm.minOrderAmt} onChange={(e) => setDiscForm({ ...discForm, minOrderAmt: e.target.value })} />
          <Button type="submit" disabled={addDiscMut.isPending} className="w-full">
            {addDiscMut.isPending ? 'Saving...' : 'Save Coupon'}
          </Button>
        </form>
      </Modal>

      <Modal open={Boolean(roleEdit)} onClose={() => setRoleEdit(null)} title={`Edit Permissions — ${roleEdit?.name}`} maxWidth="max-w-2xl">
        {roleEdit && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={permSearch}
                  onChange={(e) => setPermSearch(e.target.value)}
                  placeholder="Filter permissions..."
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
                />
              </div>
              <div className="flex items-center gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedPermIds(allPermissions.map((p) => p.id))}
                >
                  Select All
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedPermIds([])}
                >
                  Clear
                </Button>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-80 overflow-y-auto custom-scrollbar">
              {filteredPerms.map((p) => {
                const checked = selectedPermIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs cursor-pointer transition-colors ${
                      checked ? 'bg-orange-50/70 border-brand-300 text-slate-900' : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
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
            <Button
              className="w-full"
              disabled={saveRolePermsMut.isPending}
              onClick={() => saveRolePermsMut.mutate({ roleId: roleEdit.id, permissionIds: selectedPermIds })}
            >
              {saveRolePermsMut.isPending ? 'Saving...' : `Save Permissions (${selectedPermIds.length} selected)`}
            </Button>
          </div>
        )}
      </Modal>

      <Modal open={ticketModal} onClose={() => setTicketModal(false)} title="Raise Support Ticket">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addTicketMut.mutate(ticketForm);
          }}
          className="space-y-4"
        >
          <Input label="Subject" required minLength={3} value={ticketForm.subject} onChange={(e) => setTicketForm({ ...ticketForm, subject: e.target.value })} />
          <Select label="Priority" value={ticketForm.priority} onChange={(e) => setTicketForm({ ...ticketForm, priority: e.target.value })}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </Select>
          <Input label="Description" required minLength={5} value={ticketForm.description} onChange={(e) => setTicketForm({ ...ticketForm, description: e.target.value })} />
          <Button type="submit" disabled={addTicketMut.isPending} className="w-full">
            {addTicketMut.isPending ? 'Submitting...' : 'Submit Ticket'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
