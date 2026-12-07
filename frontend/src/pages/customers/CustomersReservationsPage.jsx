import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Users,
  CalendarClock,
  Plus,
  Star,
  History,
  Search,
  Sparkles,
  Award,
  MessageSquareHeart,
  Phone,
  Mail,
  Utensils,
  CheckCircle2,
  XCircle,
  UserCheck,
  RefreshCw,
  Clock,
  Crown,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, StatCard } from '../../components/ui/Primitives';

const RES_STATUS_TONE = {
  CONFIRMED: 'sky',
  PENDING: 'amber',
  SEATED: 'emerald',
  COMPLETED: 'slate',
  CANCELLED: 'rose',
  NO_SHOW: 'rose',
};

function getLoyaltyTier(customer) {
  const spent = Number(customer?.totalSpent || 0);
  const visits = Number(customer?.totalVisits || 0);
  if (spent >= 5000 || visits >= 8) return { label: 'VIP Gold', tone: 'amber' };
  if (spent >= 1500 || visits >= 3) return { label: 'Regular', tone: 'violet' };
  return { label: 'Guest', tone: 'slate' };
}

function getDefaultDateTimeLocal() {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  d.setMinutes(0, 0, 0);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function CustomersReservationsPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [tab, setTab] = useState('directory');
  const [custSearch, setCustSearch] = useState('');
  const [custSort, setCustSort] = useState('recent');
  const [resFilter, setResFilter] = useState('active');
  const [resSearch, setResSearch] = useState('');
  const [fbRatingFilter, setFbRatingFilter] = useState('all');

  const [resModal, setResModal] = useState(false);
  const [custModal, setCustModal] = useState(false);
  const [fbModal, setFbModal] = useState(false);
  const [historyCustomer, setHistoryCustomer] = useState(null);

  const [resForm, setResForm] = useState({
    guestName: '',
    guestPhone: '',
    partySize: 4,
    reservedFor: '',
    tableId: '',
    notes: '',
  });
  const [custForm, setCustForm] = useState({ name: '', phone: '', email: '', notes: '' });
  const [fbForm, setFbForm] = useState({ guestName: '', rating: 5, comment: '' });

  const {
    data: customers = [],
    isLoading: custLoading,
    isFetching: custFetching,
    refetch: refetchCustomers,
  } = useQuery({
    queryKey: ['customers', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/customers')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const {
    data: reservations = [],
    isLoading: resLoading,
    isFetching: resFetching,
    refetch: refetchReservations,
  } = useQuery({
    queryKey: ['reservations', activeBranchId],
    queryFn: async () => (await api.get('/customers/reservations')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const {
    data: feedbacks = [],
    isFetching: fbFetching,
    refetch: refetchFeedback,
  } = useQuery({
    queryKey: ['feedbacks', activeBranchId],
    queryFn: async () => (await api.get('/customers/feedback')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const { data: customerOrders = [], isLoading: ordersLoading } = useQuery({
    queryKey: ['customer-orders', historyCustomer?.id],
    queryFn: async () => (await api.get(`/customers/${historyCustomer.id}/orders`)).data.data,
    enabled: Boolean(historyCustomer?.id),
  });

  const { data: floors = [] } = useQuery({
    queryKey: ['floors', activeBranchId],
    queryFn: async () => (await api.get('/tables/floors')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const addResMut = useMutation({
    mutationFn: (payload) => api.post('/customers/reservations', payload),
    onSuccess: () => {
      setResModal(false);
      setResForm({ guestName: '', guestPhone: '', partySize: 4, reservedFor: '', tableId: '', notes: '' });
      qc.invalidateQueries({ queryKey: ['reservations'] });
      qc.invalidateQueries({ queryKey: ['customers'] });
      showToast('Reservation confirmed!', 'success');
    },
  });

  const updateResMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/customers/reservations/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['reservations'] });
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast(`Reservation marked ${vars.status.toLowerCase()}`, 'success');
    },
  });

  const addCustMut = useMutation({
    mutationFn: (payload) => api.post('/customers', payload),
    onSuccess: () => {
      setCustModal(false);
      setCustForm({ name: '', phone: '', email: '', notes: '' });
      qc.invalidateQueries({ queryKey: ['customers'] });
      showToast('Guest profile saved!', 'success');
    },
  });

  const addFbMut = useMutation({
    mutationFn: (payload) => api.post('/customers/feedback', payload),
    onSuccess: () => {
      setFbModal(false);
      setFbForm({ guestName: '', rating: 5, comment: '' });
      qc.invalidateQueries({ queryKey: ['feedbacks'] });
      showToast('Guest feedback recorded!', 'success');
    },
  });

  const tables = floors.flatMap((f) => f.tables || []);
  const isRefreshing = custFetching || resFetching || fbFetching;

  const refreshAll = () => {
    refetchCustomers();
    refetchReservations();
    refetchFeedback();
  };

  // Metrics
  const activeReservationsCount = useMemo(
    () => reservations.filter((r) => ['CONFIRMED', 'PENDING', 'SEATED'].includes(r.status)).length,
    [reservations]
  );
  const seatedCount = useMemo(
    () => reservations.filter((r) => r.status === 'SEATED').length,
    [reservations]
  );
  const totalLoyaltyPoints = useMemo(
    () => customers.reduce((s, c) => s + Number(c.loyaltyPoints || 0), 0),
    [customers]
  );
  const totalGuestSpend = useMemo(
    () => customers.reduce((s, c) => s + Number(c.totalSpent || 0), 0),
    [customers]
  );
  const repeatGuestsCount = useMemo(
    () => customers.filter((c) => Number(c.totalVisits || 0) > 1).length,
    [customers]
  );
  const avgRating = useMemo(() => {
    if (!feedbacks.length) return '0.0';
    const sum = feedbacks.reduce((s, f) => s + Number(f.rating || 0), 0);
    return (sum / feedbacks.length).toFixed(1);
  }, [feedbacks]);

  // Filtered Reservations
  const filteredReservations = useMemo(() => {
    const q = resSearch.trim().toLowerCase();
    return reservations.filter((r) => {
      if (resFilter === 'active' && !['CONFIRMED', 'PENDING', 'SEATED'].includes(r.status)) return false;
      if (resFilter === 'seated' && r.status !== 'SEATED') return false;
      if (resFilter === 'cancelled' && !['CANCELLED', 'NO_SHOW', 'COMPLETED'].includes(r.status)) return false;
      if (!q) return true;
      return [r.guestName, r.guestPhone, r.notes, r.table?.tableNumber]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [reservations, resFilter, resSearch]);

  // Filtered & Sorted Customers
  const filteredCustomers = useMemo(() => {
    const q = custSearch.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (!q) return true;
      return [c.name, c.phone, c.email, c.notes].filter(Boolean).join(' ').toLowerCase().includes(q);
    });
    if (custSort === 'spend') {
      return [...list].sort((a, b) => Number(b.totalSpent || 0) - Number(a.totalSpent || 0));
    }
    if (custSort === 'visits') {
      return [...list].sort((a, b) => Number(b.totalVisits || 0) - Number(a.totalVisits || 0));
    }
    if (custSort === 'points') {
      return [...list].sort((a, b) => Number(b.loyaltyPoints || 0) - Number(a.loyaltyPoints || 0));
    }
    return list;
  }, [customers, custSearch, custSort]);

  // Filtered Feedback
  const filteredFeedbacks = useMemo(() => {
    return feedbacks.filter((fb) => {
      if (fbRatingFilter === '5') return fb.rating === 5;
      if (fbRatingFilter === '4') return fb.rating === 4;
      if (fbRatingFilter === 'low') return fb.rating <= 3;
      return true;
    });
  }, [feedbacks, fbRatingFilter]);

  const ratingBreakdown = useMemo(() => {
    return [5, 4, 3, 2, 1].map((stars) => {
      const count = feedbacks.filter((f) => f.rating === stars).length;
      const pct = feedbacks.length ? Math.round((count / feedbacks.length) * 100) : 0;
      return { stars, count, pct };
    });
  }, [feedbacks]);

  const canManage = hasPermission('customer.manage');

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={Users}
        accent="from-violet-500 to-purple-600"
        title="Customers, Loyalty, Reservations & Feedback"
        subtitle="Manage guest profiles, VIP loyalty points, live table bookings, order history, and dining reviews"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold text-amber-200 tabular-nums">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${isRefreshing ? 'animate-ping' : ''}`} />
            {customers.length} GUESTS · {activeReservationsCount} ACTIVE BOOKINGS
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={refreshAll} disabled={isRefreshing}>
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {canManage && (
              <>
                <Button variant="glass" size="sm" onClick={() => setCustModal(true)}>
                  <Plus className="w-4 h-4 text-amber-300" /> Add Customer
                </Button>
                <Button variant="glass" size="sm" onClick={() => setFbModal(true)}>
                  <Star className="w-4 h-4 text-amber-300" /> Record Feedback
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setResForm({
                      guestName: '',
                      guestPhone: '',
                      partySize: 4,
                      reservedFor: getDefaultDateTimeLocal(),
                      tableId: '',
                      notes: '',
                    });
                    setResModal(true);
                  }}
                >
                  <Plus className="w-4 h-4" /> New Reservation
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Executive Guest KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Guest Directory"
          value={customers.length.toLocaleString()}
          subtitle={`${repeatGuestsCount} repeat visitors`}
          icon={Users}
          tone="violet"
        />
        <StatCard
          title="Live Reservations"
          value={activeReservationsCount.toLocaleString()}
          subtitle={`${seatedCount} seated · ${reservations.length} total logged`}
          icon={CalendarClock}
          tone="sky"
        />
        <StatCard
          title="Loyalty & Spend"
          value={`${totalLoyaltyPoints.toLocaleString()} pts`}
          subtitle={`${sym}${totalGuestSpend.toLocaleString()} lifetime guest spend`}
          icon={Award}
          tone="orange"
        />
        <StatCard
          title="Dining Rating"
          value={`${avgRating} / 5`}
          subtitle={`Across ${feedbacks.length} guest ${feedbacks.length === 1 ? 'review' : 'reviews'}`}
          icon={Star}
          tone="emerald"
        />
      </div>

      {/* Animated Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap p-1.5 rounded-2xl bg-white border border-slate-200/80 shadow-sm gap-1">
          {[
            { id: 'directory', label: 'Customers & Reservations', icon: CalendarClock },
            { id: 'reservations', label: `All Bookings (${reservations.length})`, icon: Utensils },
            { id: 'guests', label: `Loyalty Directory (${customers.length})`, icon: Crown },
            { id: 'feedback', label: `Guest Feedback (${feedbacks.length})`, icon: MessageSquareHeart },
          ].map((tb) => {
            const Icon = tb.icon;
            const active = tab === tb.id;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => setTab(tb.id)}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-extrabold transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-md shadow-orange-500/20'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {tb.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Overview Tab OR Focused Reservations / Guests Tabs */}
      {(tab === 'directory' || tab === 'reservations' || tab === 'guests') && (
        <div
          className={`grid gap-6 animate-fade-slide-up ${
            tab === 'directory' ? 'grid-cols-1 lg:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {/* Reservations Panel */}
          {(tab === 'directory' || tab === 'reservations') && (
            <Card className="overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center">
                      <CalendarClock className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-display font-extrabold text-slate-900 text-base">
                        Table Reservations
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        {filteredReservations.length} showing of {reservations.length} total bookings
                      </p>
                    </div>
                  </div>
                  <div className="inline-flex gap-1 p-1 rounded-xl bg-white border border-slate-200/80">
                    {[
                      { id: 'active', label: 'Active' },
                      { id: 'seated', label: 'Seated' },
                      { id: 'cancelled', label: 'Past / Void' },
                      { id: 'all', label: 'All' },
                    ].map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setResFilter(f.id)}
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                          resFilter === f.id
                            ? 'bg-slate-900 text-white shadow-sm'
                            : 'text-slate-600 hover:text-slate-900'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={resSearch}
                    onChange={(e) => setResSearch(e.target.value)}
                    placeholder="Filter bookings by guest name, phone, table, or note..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto custom-scrollbar">
                {resLoading &&
                  Array.from({ length: 4 }).map((_, i) => (
                    <div key={i} className="p-4 h-20 animate-pulse bg-slate-50/70" />
                  ))}

                {!resLoading &&
                  filteredReservations.map((r) => {
                    const tone = RES_STATUS_TONE[r.status] || 'slate';
                    const isPendingConfirm = r.status === 'CONFIRMED' || r.status === 'PENDING';
                    return (
                      <div
                        key={r.id}
                        className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/70 transition-colors"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-950 text-white font-display font-extrabold text-sm flex items-center justify-center shrink-0">
                            {(r.guestName || 'G').charAt(0).toUpperCase()}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-display font-extrabold text-slate-900 text-sm truncate">
                                {r.guestName}
                              </p>
                              <Badge tone="orange">{r.partySize} guests</Badge>
                              {r.table && <Badge tone="violet">Table {r.table.tableNumber}</Badge>}
                            </div>
                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="w-3 h-3 text-slate-400" />
                                {new Date(r.reservedFor).toLocaleString()}
                              </span>
                              {r.guestPhone && (
                                <span className="inline-flex items-center gap-1 font-mono text-[11px]">
                                  <Phone className="w-3 h-3 text-slate-400" />
                                  {r.guestPhone}
                                </span>
                              )}
                            </div>
                            {r.notes && (
                              <p className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-100">
                                <Sparkles className="w-3 h-3 text-amber-500" />
                                {r.notes}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <Badge tone={tone}>{r.status}</Badge>
                          {isPendingConfirm && canManage && (
                            <>
                              <Button
                                size="sm"
                                variant="success"
                                disabled={updateResMut.isPending}
                                onClick={() => updateResMut.mutate({ id: r.id, status: 'SEATED' })}
                              >
                                <UserCheck className="w-3.5 h-3.5" /> Seat
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={updateResMut.isPending}
                                onClick={() => updateResMut.mutate({ id: r.id, status: 'NO_SHOW' })}
                              >
                                No-Show
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                disabled={updateResMut.isPending}
                                onClick={() => updateResMut.mutate({ id: r.id, status: 'CANCELLED' })}
                              >
                                <XCircle className="w-3.5 h-3.5 text-rose-500" /> Cancel
                              </Button>
                            </>
                          )}
                          {r.status === 'SEATED' && canManage && (
                            <Button
                              size="sm"
                              variant="success"
                              disabled={updateResMut.isPending}
                              onClick={() => updateResMut.mutate({ id: r.id, status: 'COMPLETED' })}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5" /> Complete
                            </Button>
                          )}
                        </div>
                      </div>
                    );
                  })}

                {!resLoading && filteredReservations.length === 0 && (
                  <div className="p-10 text-center space-y-2">
                    <CalendarClock className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-sm font-bold text-slate-700">No matching reservations</p>
                    <p className="text-xs text-slate-400">
                      Try switching the status filter or create a new reservation.
                    </p>
                  </div>
                )}
              </div>
            </Card>
          )}

          {/* Customer Directory Panel */}
          {(tab === 'directory' || tab === 'guests') && (
            <Card className="overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-slate-100 bg-slate-50/60 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center">
                      <Users className="w-4 h-4" />
                    </span>
                    <div>
                      <h2 className="font-display font-extrabold text-slate-900 text-base">
                        Customer Directory
                      </h2>
                      <p className="text-[11px] text-slate-500">
                        {filteredCustomers.length} guests · Click History for itemized orders
                      </p>
                    </div>
                  </div>
                  <select
                    aria-label="Sort customers"
                    value={custSort}
                    onChange={(e) => setCustSort(e.target.value)}
                    className="px-2.5 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
                  >
                    <option value="recent">Sort: Most Recent</option>
                    <option value="spend">Sort: Highest Spend</option>
                    <option value="visits">Sort: Most Visits</option>
                    <option value="points">Sort: Top Loyalty Pts</option>
                  </select>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={custSearch}
                    onChange={(e) => setCustSearch(e.target.value)}
                    placeholder="Search guest by name, phone, email, or notes..."
                    className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
                  />
                </div>
              </div>

              <div className="overflow-x-auto max-h-[540px] overflow-y-auto custom-scrollbar">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500 sticky top-0 z-10">
                    <tr>
                      <th className="px-5 py-3 text-left font-extrabold">Guest</th>
                      <th className="px-4 py-3 text-right font-extrabold">Visits</th>
                      <th className="px-4 py-3 text-right font-extrabold">Spent</th>
                      <th className="px-5 py-3 text-right font-extrabold">Loyalty / History</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {custLoading &&
                      Array.from({ length: 4 }).map((_, i) => (
                        <tr key={i}>
                          <td colSpan={4} className="px-5 py-4 h-16 animate-pulse bg-slate-50/70" />
                        </tr>
                      ))}

                    {!custLoading &&
                      filteredCustomers.map((c) => {
                        const tier = getLoyaltyTier(c);
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/80 transition-colors">
                            <td className="px-5 py-3">
                              <div className="flex items-center gap-3">
                                <span className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-purple-600 text-white font-display font-extrabold text-xs flex items-center justify-center shrink-0 shadow-sm">
                                  {(c.name || 'G').charAt(0).toUpperCase()}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="font-bold text-slate-900 truncate">{c.name}</p>
                                    <Badge tone={tier.tone} className="text-[10px] px-2 py-0">
                                      {tier.label}
                                    </Badge>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                                    <span className="font-mono">{c.phone}</span>
                                    {c.email && (
                                      <span className="inline-flex items-center gap-1 truncate">
                                        <Mail className="w-3 h-3" /> {c.email}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>
                            </td>
                            <td className="px-4 py-3 text-right font-semibold text-slate-700 tabular-nums">
                              {c.totalVisits}
                            </td>
                            <td className="px-4 py-3 text-right font-display font-extrabold text-slate-900 tabular-nums">
                              {sym}
                              {Number(c.totalSpent || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                            </td>
                            <td className="px-5 py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                <Badge tone="orange">{c.loyaltyPoints} pts</Badge>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  title="View Guest Order History"
                                  onClick={() => setHistoryCustomer(c)}
                                >
                                  <History className="w-3.5 h-3.5" />
                                  <span className="hidden sm:inline">History</span>
                                </Button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}

                    {!custLoading && filteredCustomers.length === 0 && (
                      <tr>
                        <td colSpan={4} className="px-5 py-10 text-center text-xs text-slate-400">
                          No matching customers found.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Guest Feedback Tab */}
      {tab === 'feedback' && (
        <div className="space-y-6 animate-fade-slide-up">
          {/* Rating Summary Card */}
          <Card className="p-6">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
              <div className="lg:col-span-4 flex items-center gap-4 border-b lg:border-b-0 lg:border-r border-slate-100 pb-4 lg:pb-0 lg:pr-6">
                <div className="w-20 h-20 rounded-3xl bg-gradient-to-br from-amber-400 to-orange-500 text-white flex flex-col items-center justify-center shadow-lg shadow-orange-500/20 shrink-0">
                  <span className="font-display text-2xl font-extrabold leading-none tabular-nums">
                    {avgRating}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-90 mt-1">
                    out of 5
                  </span>
                </div>
                <div className="space-y-1">
                  <div className="flex items-center gap-1 text-amber-400">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`w-4 h-4 ${
                          s <= Math.round(Number(avgRating)) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                        }`}
                      />
                    ))}
                  </div>
                  <h3 className="font-display font-extrabold text-slate-900">Guest Satisfaction</h3>
                  <p className="text-xs text-slate-500">
                    Based on {feedbacks.length} verified QR & POS reviews
                  </p>
                </div>
              </div>

              <div className="lg:col-span-5 space-y-1.5">
                {ratingBreakdown.map((rb) => (
                  <div key={rb.stars} className="flex items-center gap-2.5 text-xs">
                    <span className="w-8 font-bold text-slate-600 tabular-nums">{rb.stars} ★</span>
                    <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-500 transition-all duration-700"
                        style={{ width: `${rb.pct}%` }}
                      />
                    </div>
                    <span className="w-10 text-right font-semibold text-slate-500 tabular-nums">{rb.count}</span>
                  </div>
                ))}
              </div>

              <div className="lg:col-span-3 flex flex-wrap lg:justify-end gap-1.5">
                {[
                  { id: 'all', label: 'All Reviews' },
                  { id: '5', label: '5 ★' },
                  { id: '4', label: '4 ★' },
                  { id: 'low', label: '≤ 3 ★' },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFbRatingFilter(f.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${
                      fbRatingFilter === f.id
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredFeedbacks.map((fb, idx) => (
              <Card
                key={fb.id}
                className="p-5 flex flex-col justify-between gap-3 hover:-translate-y-0.5 transition-all"
                style={{ animationDelay: `${Math.min(idx * 40, 240)}ms` }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-9 h-9 rounded-full bg-amber-50 border border-amber-200 text-amber-800 font-display font-extrabold text-xs flex items-center justify-center shrink-0">
                        {(fb.guestName || 'G').charAt(0).toUpperCase()}
                      </span>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 text-sm truncate">{fb.guestName}</p>
                        <p className="text-[11px] text-slate-400">
                          {new Date(fb.createdAt).toLocaleString()}
                        </p>
                      </div>
                    </div>
                    <Badge tone={fb.rating >= 4 ? 'emerald' : fb.rating === 3 ? 'amber' : 'rose'}>
                      {fb.rating} ★
                    </Badge>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {fb.comment || 'Guest left a star rating without a written comment.'}
                  </p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400 font-semibold">
                  <span>Channel: {fb.source}</span>
                  {fb.order?.orderNumber && (
                    <span className="font-mono text-slate-600">{fb.order.orderNumber}</span>
                  )}
                </div>
              </Card>
            ))}

            {filteredFeedbacks.length === 0 && (
              <Card className="p-10 text-center text-slate-400 col-span-full space-y-2">
                <MessageSquareHeart className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-600">No guest feedback matches this filter</p>
                <p className="text-xs">Guests can submit reviews from the QR Menu or staff can record one above.</p>
              </Card>
            )}
          </div>
        </div>
      )}

      {/* Book Table Reservation Modal */}
      <Modal open={resModal} onClose={() => setResModal(false)} title="Book Table Reservation">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addResMut.mutate({
              ...resForm,
              partySize: Number(resForm.partySize) || 1,
              reservedFor: new Date(resForm.reservedFor).toISOString(),
              tableId: resForm.tableId ? Number(resForm.tableId) : null,
              notes: resForm.notes?.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <Input
            label="Guest Name"
            required
            minLength={2}
            placeholder="e.g. Ananya Mehta"
            value={resForm.guestName}
            onChange={(e) => setResForm({ ...resForm, guestName: e.target.value })}
          />
          <Input
            label="Phone Number"
            required
            minLength={6}
            placeholder="+91 9876543210"
            value={resForm.guestPhone}
            onChange={(e) => setResForm({ ...resForm, guestPhone: e.target.value })}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Party Size"
              type="number"
              min={1}
              max={50}
              required
              value={resForm.partySize}
              onChange={(e) => setResForm({ ...resForm, partySize: e.target.value })}
            />
            <Input
              label="Date & Time"
              type="datetime-local"
              required
              value={resForm.reservedFor}
              onChange={(e) => setResForm({ ...resForm, reservedFor: e.target.value })}
            />
          </div>
          <Select
            label="Assign Table (optional)"
            value={resForm.tableId}
            onChange={(e) => setResForm({ ...resForm, tableId: e.target.value })}
          >
            <option value="">Any Available Table</option>
            {tables.map((t) => (
              <option key={t.id} value={t.id}>
                Table {t.tableNumber} ({t.capacity} seats · {t.status})
              </option>
            ))}
          </Select>
          <Input
            label="Special Requests"
            placeholder="Birthday table, window seat, dietary note..."
            value={resForm.notes}
            onChange={(e) => setResForm({ ...resForm, notes: e.target.value })}
          />
          <Button type="submit" disabled={addResMut.isPending} className="w-full">
            {addResMut.isPending ? 'Confirming...' : 'Confirm Reservation'}
          </Button>
        </form>
      </Modal>

      {/* Record Customer Feedback Modal */}
      <Modal open={fbModal} onClose={() => setFbModal(false)} title="Record Customer Feedback">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addFbMut.mutate({ ...fbForm, rating: Number(fbForm.rating) });
          }}
          className="space-y-4"
        >
          <Input
            label="Guest Name"
            required
            minLength={1}
            placeholder="e.g. Rohan Kapoor"
            value={fbForm.guestName}
            onChange={(e) => setFbForm({ ...fbForm, guestName: e.target.value })}
          />
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Dining Rating</label>
            <div className="flex items-center gap-2">
              {[1, 2, 3, 4, 5].map((star) => {
                const active = star <= Number(fbForm.rating);
                return (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setFbForm({ ...fbForm, rating: star })}
                    className={`flex-1 py-2 rounded-xl border flex items-center justify-center gap-1 text-xs font-bold transition-all ${
                      active
                        ? 'bg-amber-50 border-amber-300 text-amber-700 shadow-sm'
                        : 'bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100'
                    }`}
                  >
                    <Star className={`w-4 h-4 ${active ? 'fill-amber-400 text-amber-400' : ''}`} />
                    {star}
                  </button>
                );
              })}
            </div>
          </div>
          <Input
            label="Comment"
            placeholder="Food quality, hospitality, ambience..."
            value={fbForm.comment}
            onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
          />
          <Button type="submit" disabled={addFbMut.isPending} className="w-full">
            {addFbMut.isPending ? 'Submitting...' : 'Submit Feedback'}
          </Button>
        </form>
      </Modal>

      {/* Add Customer Modal */}
      <Modal open={custModal} onClose={() => setCustModal(false)} title="Add Customer Profile">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addCustMut.mutate(custForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Customer Name"
            required
            minLength={2}
            placeholder="e.g. Priya Nair"
            value={custForm.name}
            onChange={(e) => setCustForm({ ...custForm, name: e.target.value })}
          />
          <Input
            label="Phone Number"
            required
            minLength={6}
            placeholder="+91 9876543210"
            value={custForm.phone}
            onChange={(e) => setCustForm({ ...custForm, phone: e.target.value })}
          />
          <Input
            label="Email (optional)"
            type="email"
            placeholder="priya@example.com"
            value={custForm.email}
            onChange={(e) => setCustForm({ ...custForm, email: e.target.value })}
          />
          <Input
            label="Guest Notes (optional)"
            placeholder="Allergies, favorite table, preferences..."
            value={custForm.notes}
            onChange={(e) => setCustForm({ ...custForm, notes: e.target.value })}
          />
          <Button type="submit" disabled={addCustMut.isPending} className="w-full">
            {addCustMut.isPending ? 'Saving...' : 'Save Customer'}
          </Button>
        </form>
      </Modal>

      {/* Order History Modal */}
      <Modal
        open={Boolean(historyCustomer)}
        onClose={() => setHistoryCustomer(null)}
        title={`Guest Profile & Orders — ${historyCustomer?.name || ''}`}
      >
        {historyCustomer && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <p className="font-bold text-slate-900">{historyCustomer.phone}</p>
                {historyCustomer.email && <p className="text-slate-500">{historyCustomer.email}</p>}
                {historyCustomer.notes && <p className="text-amber-700 mt-1">{historyCustomer.notes}</p>}
              </div>
              <div className="flex items-center gap-2">
                <Badge tone="orange">{historyCustomer.loyaltyPoints || 0} pts</Badge>
                <Badge tone="emerald">
                  {sym}
                  {Number(historyCustomer.totalSpent || 0).toLocaleString()} spent
                </Badge>
              </div>
            </div>

            <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
              {ordersLoading && (
                <div className="p-6 text-center text-xs text-slate-400">Loading order history...</div>
              )}
              {!ordersLoading &&
                customerOrders.map((ord) => (
                  <div key={ord.id} className="p-3.5 rounded-2xl border border-slate-200/80 text-xs space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display font-extrabold text-slate-900">
                        {ord.orderNumber}
                        {ord.branch?.name ? ` · ${ord.branch.name}` : ''}
                      </span>
                      <div className="flex items-center gap-2">
                        <Badge tone={ord.status === 'CANCELLED' ? 'rose' : 'emerald'}>{ord.status}</Badge>
                        <span className="font-display font-extrabold text-slate-900 tabular-nums">
                          {sym}
                          {Number(ord.totalAmount || ord.subtotal || 0).toFixed(2)}
                        </span>
                      </div>
                    </div>
                    <p className="text-slate-600">
                      {ord.items?.map((i) => `${i.quantity}× ${i.itemName}`).join(', ') || 'No line items'}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(ord.createdAt).toLocaleString()}
                      {ord.table?.tableNumber ? ` · Table ${ord.table.tableNumber}` : ''}
                    </p>
                  </div>
                ))}
              {!ordersLoading && customerOrders.length === 0 && (
                <p className="text-xs text-slate-400 py-6 text-center">No orders found for this customer.</p>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
