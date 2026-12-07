import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BarChart3,
  Plus,
  TrendingUp,
  TrendingDown,
  Receipt,
  Boxes,
  Wallet,
  CreditCard,
  Award,
  Users,
  AlertOctagon,
  Download,
  RefreshCw,
  Calendar,
  Building2,
  X,
  Clock,
  Sparkles,
  FileText,
  Flame,
  Timer,
  CheckCircle2,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, StatCard } from '../../components/ui/Primitives';

const PIE_COLORS = ['#ea580c', '#0284c7', '#10b981', '#8b5cf6', '#f59e0b', '#ec4899'];
const EXPENSE_CATEGORIES = ['Supplies', 'Ingredients', 'Utilities', 'Staff', 'Maintenance', 'Marketing'];

const VIEW_TABS = [
  { id: 'all', label: 'All Insights' },
  { id: 'revenue', label: 'Revenue & GST' },
  { id: 'menu_staff', label: 'Items & Staff' },
  { id: 'prep', label: 'Prep Time & Kitchen' },
  { id: 'ledger', label: 'Expenses & Voids' },
];

function formatCompactDate(iso) {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

function CustomChartTooltip({ active, payload, label, sym, type }) {
  if (!active || !payload?.length) return null;
  const item = payload[0];
  const raw = item?.payload || {};
  return (
    <div className="rounded-2xl bg-slate-950/95 text-white px-3.5 py-2.5 shadow-xl border border-white/10 backdrop-blur-md text-xs space-y-1">
      <p className="font-bold text-orange-200">{label || raw.method || raw.branchName}</p>
      <p className="font-display text-sm font-extrabold tabular-nums">
        {sym}
        {Number(item.value || 0).toLocaleString(undefined, { maximumFractionDigits: 2 })}
      </p>
      {type === 'branch' && raw.ordersCount !== undefined && (
        <p className="text-[11px] text-slate-300">{raw.ordersCount} orders handled</p>
      )}
    </div>
  );
}

export function ReportsPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [preset, setPreset] = useState('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [viewTab, setViewTab] = useState('all');
  const [ledgerFilter, setLedgerFilter] = useState('all');
  const [expModal, setExpModal] = useState(false);
  const [expForm, setExpForm] = useState({ category: 'Supplies', title: '', amount: '', notes: '' });

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['reports', activeTenant?.restaurantId, activeBranchId, from, to],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      const q = params.toString() ? `?${params.toString()}` : '';
      return (await api.get(`/reports/dashboard${q}`)).data.data;
    },
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const { data: prepData } = useQuery({
    queryKey: ['reports-prep-analytics', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/reports/prep-analytics?days=30')).data.data,
    enabled: Boolean(activeTenant?.restaurantId) && Boolean(activeBranchId),
  });

  const addExpenseMut = useMutation({
    mutationFn: (payload) => api.post('/reports/expenses', payload),
    onSuccess: () => {
      setExpModal(false);
      setExpForm({ category: 'Supplies', title: '', amount: '', notes: '' });
      qc.invalidateQueries({ queryKey: ['reports'] });
      showToast('Branch expense recorded!', 'success');
    },
  });

  const applyPreset = (id, days) => {
    setPreset(id);
    if (!days) {
      setFrom('');
      setTo('');
      return;
    }
    const toLocalYmd = (dt) => {
      const y = dt.getFullYear();
      const m = String(dt.getMonth() + 1).padStart(2, '0');
      const d = String(dt.getDate()).padStart(2, '0');
      return `${y}-${m}-${d}`;
    };
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - (days - 1));
    setFrom(toLocalYmd(start));
    setTo(toLocalYmd(end));
  };

  const handleDateChange = (field, val) => {
    setPreset('custom');
    if (field === 'from') setFrom(val);
    else setTo(val);
  };

  const kpis = data?.kpis || {};
  const totalSales = Number(kpis.totalSales || 0);
  const totalTax = Number(kpis.totalTax || 0);
  const totalExpenses = Number(kpis.totalExpenses || 0);
  const netProfit = Number(kpis.netProfit || 0);
  const inventoryValuation = Number(kpis.inventoryValuation || 0);

  const effectiveTaxPct = totalSales > 0 ? ((totalTax / totalSales) * 100).toFixed(1) : '0.0';
  const profitMarginPct = totalSales > 0 ? ((netProfit / totalSales) * 100).toFixed(1) : '0.0';

  const branchComparison = data?.branchComparison || [];
  const paymentMethods = data?.paymentMethods || [];
  const salesTrend = data?.salesTrend || [];
  const topItems = data?.topItems || [];
  const gstSummary = data?.gstSummary || [];
  const staffPerformance = data?.staffPerformance || [];
  const cancelledOrders = data?.cancelledOrders || [];
  const expenses = data?.expenses || [];
  const recentOrders = data?.recentOrders || [];

  const totalPaymentsAmount = useMemo(
    () => paymentMethods.reduce((s, p) => s + Number(p.amount || 0), 0),
    [paymentMethods]
  );
  const totalBranchRevenue = useMemo(
    () => branchComparison.reduce((s, b) => s + Number(b.revenue || 0), 0),
    [branchComparison]
  );
  const maxItemRevenue = useMemo(
    () => Math.max(1, ...topItems.map((i) => Number(i.revenue || 0))),
    [topItems]
  );
  const peakDay = useMemo(() => {
    if (!salesTrend.length) return null;
    return salesTrend.reduce((best, cur) => (cur.revenue > best.revenue ? cur : best), salesTrend[0]);
  }, [salesTrend]);

  const exportCsv = () => {
    if (!data) return;
    const rows = [
      ['Section', 'Label', 'Metric', 'Amount'],
      ['KPI', 'Collected Sales', `${kpis.totalOrdersCount || 0} orders`, totalSales],
      ['KPI', 'GST Collected', `${effectiveTaxPct}% of sales`, totalTax],
      ['KPI', 'Branch Expenses', `${expenses.length} entries`, totalExpenses],
      ['KPI', 'Net Profit', `${profitMarginPct}% margin`, netProfit],
      ['KPI', 'Stock Valuation', `${kpis.lowStockCount || 0} low stock`, inventoryValuation],
      ...branchComparison.map((b) => ['Branch', b.branchName, `${b.ordersCount} orders`, b.revenue]),
      ...paymentMethods.map((p) => ['Payment', p.method, 'Collected', p.amount]),
      ...topItems.map((i) => ['Top Item', i.name, `${i.quantity} sold`, i.revenue]),
      ...gstSummary.map((g) => ['GST', g.taxName, 'Collected', g.amount]),
      ...staffPerformance.map((sp) => ['Staff', sp.name, `${sp.ordersHandled} orders`, sp.salesValue]),
      ...cancelledOrders.map((co) => ['Cancellation', co.orderNumber, co.cancellationReason || 'Voided', 0]),
      ...expenses.map((e) => ['Expense', e.title, e.category, e.amount]),
      ...(prepData?.stationPerformance || []).map((st) => [
        'Kitchen SLA',
        st.name,
        `${st.ticketCount} tickets · ${st.onTimeRatePct}% on-time`,
        st.avgPrepMins,
      ]),
      ...(prepData?.itemWisePrep || []).map((ip) => [
        'Item Prep',
        ip.name,
        `${ip.orderCount} served · target ${ip.targetMins}m`,
        ip.avgActualMins,
      ]),
    ];
    const csv = rows
      .map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `restaurant-report-${from || 'all'}-to-${to || 'latest'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Analytics CSV downloaded!', 'success');
  };

  const rangeLabel =
    preset === 'all'
      ? 'ALL TIME'
      : preset === 'today'
      ? 'TODAY'
      : preset === '7d'
      ? 'LAST 7 DAYS'
      : preset === '30d'
      ? 'LAST 30 DAYS'
      : `${from || 'START'} → ${to || 'NOW'}`;

  const showRevenue = viewTab === 'all' || viewTab === 'revenue';
  const showMenuStaff = viewTab === 'all' || viewTab === 'menu_staff';
  const showPrep = viewTab === 'all' || viewTab === 'prep';
  const showLedger = viewTab === 'all' || viewTab === 'ledger';

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={BarChart3}
        accent="from-sky-500 to-indigo-600"
        title="Reports, GST, Profit & Cancellations"
        subtitle="Real-time revenue analytics, branch benchmarks, tax breakdowns, menu velocity, expenses, and audit trails"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold text-amber-200 tracking-wide">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${isFetching ? 'animate-ping' : ''}`} />
            {rangeLabel}
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={exportCsv} disabled={!data}>
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
            <Button variant="glass" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {hasPermission('expense.manage') && (
              <Button size="sm" onClick={() => setExpModal(true)}>
                <Plus className="w-4 h-4" /> Expense
              </Button>
            )}
          </>
        }
      />

      {/* Sleek Filter & Navigation Bar */}
      <Card className="p-3 sm:p-4 animate-fade-slide-up">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          {/* Date presets + custom range */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-slate-400 mr-1">
              <Calendar className="w-3.5 h-3.5 text-brand-500" /> Period
            </span>
            <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70">
              {[
                { id: 'all', label: 'All Time', days: 0 },
                { id: 'today', label: 'Today', days: 1 },
                { id: '7d', label: '7 Days', days: 7 },
                { id: '30d', label: '30 Days', days: 30 },
              ].map((p) => {
                const active = preset === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => applyPreset(p.id, p.days)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                      active
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                    }`}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <input
                type="date"
                aria-label="From date"
                value={from}
                onChange={(e) => handleDateChange('from', e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-brand-500"
              />
              <span className="text-xs text-slate-400 font-bold">to</span>
              <input
                type="date"
                aria-label="To date"
                value={to}
                onChange={(e) => handleDateChange('to', e.target.value)}
                className="px-2.5 py-1.5 text-xs font-semibold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-brand-500"
              />
              {(from || to) && (
                <button
                  type="button"
                  onClick={() => applyPreset('all', 0)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 transition-colors"
                >
                  <X className="w-3.5 h-3.5" /> Reset
                </button>
              )}
            </div>
          </div>

          {/* Section View Filter */}
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-slate-100/90 border border-slate-200/70 self-start xl:self-auto">
            {VIEW_TABS.map((t) => {
              const active = viewTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setViewTab(t.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                    active
                      ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-white/70'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
        </div>
      </Card>

      {/* KPI Strip */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          {Array.from({ length: 5 }).map((_, i) => (
            <Card key={i} className="p-5 h-28 animate-pulse bg-slate-100/80" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-5 gap-4">
          <StatCard
            title="Collected Sales"
            value={`${sym}${totalSales.toLocaleString()}`}
            subtitle={`${kpis.totalOrdersCount || 0} orders · ${kpis.activeOrdersCount || 0} live`}
            icon={Wallet}
            tone="emerald"
          />
          <StatCard
            title="GST Collected"
            value={`${sym}${totalTax.toLocaleString()}`}
            subtitle={`${effectiveTaxPct}% effective tax share`}
            icon={Receipt}
            tone="sky"
          />
          <StatCard
            title="Branch Expenses"
            value={`${sym}${totalExpenses.toLocaleString()}`}
            subtitle={`${expenses.length} recorded entries`}
            icon={TrendingDown}
            tone="rose"
          />
          <StatCard
            title="Net Profit"
            value={netProfit < 0 ? `-${sym}${Math.abs(netProfit).toLocaleString()}` : `${sym}${netProfit.toLocaleString()}`}
            subtitle={`${profitMarginPct}% operating margin`}
            icon={TrendingUp}
            tone={netProfit < 0 ? 'rose' : 'orange'}
          />
          <StatCard
            title="Stock Valuation"
            value={`${sym}${inventoryValuation.toLocaleString()}`}
            subtitle={`${kpis.lowStockCount || 0} low-stock alerts`}
            icon={Boxes}
            tone="violet"
          />
        </div>
      )}

      {/* Executive Margin & Operations Strip */}
      {!isLoading && (
        <Card className="p-4 sm:p-5 animate-fade-slide-up" style={{ animationDelay: '60ms' }}>
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex-1 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-display font-extrabold text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                  Financial Composition
                </span>
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    Net Margin ({profitMarginPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-sky-500" />
                    GST ({effectiveTaxPct}%)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-rose-500" />
                    Expenses ({totalSales > 0 ? ((totalExpenses / totalSales) * 100).toFixed(1) : '0.0'}%)
                  </span>
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-slate-100 overflow-hidden flex">
                {(() => {
                  const base = Math.max(1, Math.max(0, netProfit) + totalTax + totalExpenses);
                  const pW = (Math.max(0, netProfit) / base) * 100;
                  const tW = (totalTax / base) * 100;
                  const eW = (totalExpenses / base) * 100;
                  return (
                    <>
                      <div
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-500 transition-all duration-700"
                        style={{ width: `${pW}%` }}
                      />
                      <div
                        className="h-full bg-sky-500 transition-all duration-700"
                        style={{ width: `${tW}%` }}
                      />
                      <div
                        className="h-full bg-rose-500 transition-all duration-700"
                        style={{ width: `${eW}%` }}
                      />
                    </>
                  );
                })()}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <Badge tone="emerald">
                Tables: {kpis.occupiedTables || 0}/{kpis.totalTables || 0} occupied
              </Badge>
              <Badge tone={cancelledOrders.length > 0 ? 'rose' : 'slate'}>
                Cancellations: {cancelledOrders.length}
              </Badge>
            </div>
          </div>
        </Card>
      )}

      {/* Charts Section */}
      {showRevenue && (
        <div className="space-y-6 animate-fade-slide-up" style={{ animationDelay: '90ms' }}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Branch Comparison */}
            <Card className="lg:col-span-7 p-6 flex flex-col justify-between gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center">
                      <Building2 className="w-4 h-4" />
                    </span>
                    Branch-wise Revenue
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">Collected sales performance across restaurant locations</p>
                </div>
                <Badge tone="orange">{branchComparison.length} Branches</Badge>
              </div>

              <div className="h-64">
                {branchComparison.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={branchComparison} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
                      <defs>
                        <linearGradient id="branchBarGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#f97316" stopOpacity={1} />
                          <stop offset="100%" stopColor="#ea580c" stopOpacity={0.85} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                      <XAxis
                        dataKey="branchName"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 12, fill: '#475569', fontWeight: 600 }}
                      />
                      <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fontSize: 11, fill: '#94a3b8' }}
                        tickFormatter={(v) => `${sym}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                      />
                      <Tooltip
                        cursor={{ fill: 'rgba(249, 115, 22, 0.06)' }}
                        content={<CustomChartTooltip sym={sym} type="branch" />}
                      />
                      <Bar
                        dataKey="revenue"
                        fill="url(#branchBarGrad)"
                        radius={[10, 10, 4, 4]}
                        maxBarSize={76}
                        animationDuration={850}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400">
                    No branch revenue data available for this range.
                  </div>
                )}
              </div>

              {branchComparison.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
                  {branchComparison.map((br) => {
                    const share = totalBranchRevenue > 0 ? Math.round((br.revenue / totalBranchRevenue) * 100) : 0;
                    return (
                      <div
                        key={br.branchId}
                        className="flex items-center justify-between px-3 py-2 rounded-xl bg-slate-50/80 border border-slate-200/60 text-xs"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="font-bold text-slate-800 truncate">{br.branchName}</p>
                          <p className="text-[11px] text-slate-500">{br.ordersCount} orders · {share}% share</p>
                        </div>
                        <span className="font-display font-extrabold text-slate-900 tabular-nums shrink-0">
                          {sym}
                          {Number(br.revenue || 0).toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </Card>

            {/* Payment Methods Donut */}
            <Card className="lg:col-span-5 p-6 flex flex-col justify-between gap-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <span className="w-8 h-8 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
                      <CreditCard className="w-4 h-4" />
                    </span>
                    Payment Methods
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">Tender share across completed bills</p>
                </div>
                <Badge tone="sky">{paymentMethods.length} Channels</Badge>
              </div>

              {paymentMethods.length > 0 ? (
                <>
                  <div className="relative h-56 flex items-center justify-center">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={paymentMethods}
                          dataKey="amount"
                          nameKey="method"
                          cx="50%"
                          cy="50%"
                          innerRadius={62}
                          outerRadius={90}
                          paddingAngle={paymentMethods.length > 1 ? 4 : 0}
                          cornerRadius={6}
                          animationDuration={900}
                        >
                          {paymentMethods.map((_, idx) => (
                            <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} stroke="none" />
                          ))}
                        </Pie>
                        <Tooltip content={<CustomChartTooltip sym={sym} />} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                        Total Paid
                      </span>
                      <span className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                        {sym}
                        {totalPaymentsAmount.toLocaleString()}
                      </span>
                    </div>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    {paymentMethods.map((pm, idx) => {
                      const pct =
                        totalPaymentsAmount > 0 ? ((pm.amount / totalPaymentsAmount) * 100).toFixed(1) : '0.0';
                      const color = PIE_COLORS[idx % PIE_COLORS.length];
                      return (
                        <div key={pm.method} className="space-y-1 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="inline-flex items-center gap-2 font-bold text-slate-700">
                              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: color }} />
                              {pm.method}
                            </span>
                            <span className="font-bold text-slate-900 tabular-nums">
                              {sym}
                              {Number(pm.amount || 0).toLocaleString()}{' '}
                              <span className="text-slate-400 font-semibold">({pct}%)</span>
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-700"
                              style={{ width: `${pct}%`, backgroundColor: color }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 text-xs gap-2">
                  <CreditCard className="w-8 h-8 text-slate-300" />
                  No completed payments recorded in this date range.
                </div>
              )}
            </Card>
          </div>

          {/* Daily Sales Trajectory */}
          <Card className="p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <span className="w-8 h-8 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  Daily Sales Trajectory
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">Day-by-day paid bill collection trend</p>
              </div>
              {peakDay && (
                <div className="flex items-center gap-2">
                  <Badge tone="emerald">
                    Peak: {formatCompactDate(peakDay.date)} ({sym}
                    {Number(peakDay.revenue).toLocaleString()})
                  </Badge>
                  <Badge tone="slate">{salesTrend.length} Active {salesTrend.length === 1 ? 'Day' : 'Days'}</Badge>
                </div>
              )}
            </div>

            <div className="h-56">
              {salesTrend.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={salesTrend} margin={{ top: 10, right: 16, left: -8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="salesTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#10b981" stopOpacity={0.32} />
                        <stop offset="95%" stopColor="#10b981" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="date"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#64748b' }}
                      tickFormatter={formatCompactDate}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tick={{ fontSize: 11, fill: '#94a3b8' }}
                      tickFormatter={(v) => `${sym}${v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v}`}
                    />
                    <Tooltip
                      content={({ active, payload, label }) => (
                        <CustomChartTooltip
                          active={active}
                          payload={payload}
                          label={formatCompactDate(label)}
                          sym={sym}
                        />
                      )}
                    />
                    <Area
                      type="monotone"
                      dataKey="revenue"
                      stroke="#059669"
                      strokeWidth={3}
                      fill="url(#salesTrendGrad)"
                      dot={{ r: 4, fill: '#059669', strokeWidth: 2, stroke: '#fff' }}
                      activeDot={{ r: 6, fill: '#047857', strokeWidth: 2, stroke: '#fff' }}
                      animationDuration={950}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-xs text-slate-400">
                  No daily sales recorded yet for this range.
                </div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Breakdown Cards */}
      {(showMenuStaff || showLedger || showRevenue) && (
        <div
          className={`grid gap-6 animate-fade-slide-up ${
            viewTab === 'all'
              ? 'grid-cols-1 lg:grid-cols-3'
              : viewTab === 'menu_staff'
              ? 'grid-cols-1 lg:grid-cols-2'
              : 'grid-cols-1'
          }`}
          style={{ animationDelay: '130ms' }}
        >
          {/* Best-Selling Items */}
          {(showMenuStaff || viewTab === 'all') && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-500" /> Best-Selling Items
                </h3>
                <Badge tone="amber">{topItems.length} Ranked</Badge>
              </div>
              <div className="space-y-3">
                {topItems.map((ti, idx) => {
                  const barPct = Math.max(8, Math.round((Number(ti.revenue || 0) / maxItemRevenue) * 100));
                  const rankTone =
                    idx === 0
                      ? 'bg-amber-100 text-amber-800 border-amber-200'
                      : idx === 1
                      ? 'bg-slate-200 text-slate-700 border-slate-300'
                      : idx === 2
                      ? 'bg-orange-100 text-orange-800 border-orange-200'
                      : 'bg-slate-100 text-slate-500 border-slate-200';
                  return (
                    <div key={ti.name} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-sm">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-lg border text-[11px] font-extrabold flex items-center justify-center shrink-0 ${rankTone}`}
                          >
                            #{idx + 1}
                          </span>
                          <span className="font-semibold text-slate-800 truncate">{ti.name}</span>
                        </div>
                        <div className="text-right shrink-0">
                          <span className="font-display font-extrabold text-slate-900 tabular-nums">
                            {sym}
                            {Number(ti.revenue || 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                          </span>
                          <span className="block text-[10px] font-bold text-slate-400">
                            {ti.quantity} sold
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-400 transition-all duration-700"
                          style={{ width: `${barPct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                {topItems.length === 0 && (
                  <p className="text-xs text-slate-400 py-8 text-center">No menu item sales in this period.</p>
                )}
              </div>
            </Card>
          )}

          {/* GST & Staff Summary */}
          {(showRevenue || showMenuStaff || viewTab === 'all') && (
            <Card className="p-6 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
                    <Receipt className="w-4 h-4 text-sky-600" /> GST Breakdown
                  </h3>
                  <Badge tone="sky">
                    {sym}
                    {totalTax.toFixed(2)}
                  </Badge>
                </div>
                {gstSummary.map((g) => (
                  <div
                    key={g.taxName}
                    className="flex items-center justify-between text-xs px-3 py-2.5 rounded-xl bg-sky-50/60 border border-sky-100"
                  >
                    <span className="font-bold text-slate-800">{g.taxName}</span>
                    <span className="font-display font-extrabold text-sky-900 tabular-nums">
                      {sym}
                      {Number(g.amount).toFixed(2)}
                    </span>
                  </div>
                ))}
                {gstSummary.length === 0 && (
                  <p className="text-xs text-slate-400 py-2">No tax lines collected yet.</p>
                )}
              </div>

              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div className="flex items-center justify-between">
                  <h4 className="font-display font-extrabold text-slate-900 text-sm flex items-center gap-2">
                    <Users className="w-4 h-4 text-brand-500" /> Staff Leaderboard
                  </h4>
                  <span className="text-[11px] font-bold text-slate-400">{staffPerformance.length} Active</span>
                </div>
                <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
                  {staffPerformance.map((sp) => (
                    <div
                      key={sp.staffId}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200/60 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-slate-900 text-white text-[11px] font-extrabold flex items-center justify-center shrink-0">
                          {(sp.name || 'S').charAt(0).toUpperCase()}
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 truncate">{sp.name}</p>
                          <p className="text-[11px] text-slate-500">{sp.ordersHandled} orders handled</p>
                        </div>
                      </div>
                      <span className="font-display font-extrabold text-slate-900 tabular-nums shrink-0">
                        {sym}
                        {Number(sp.salesValue).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  ))}
                  {staffPerformance.length === 0 && (
                    <p className="text-xs text-slate-400 py-4 text-center">No attributed staff orders yet.</p>
                  )}
                </div>
              </div>
            </Card>
          )}

          {/* Order Cancellations & Branch Expenses */}
          {(showLedger || viewTab === 'all') && (
            <Card className="p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h3 className="font-display font-extrabold text-slate-900 flex items-center gap-2">
                  <AlertOctagon className="w-4 h-4 text-rose-500" /> Expenses & Voids
                </h3>
                {hasPermission('expense.manage') && (
                  <Button size="sm" variant="outline" onClick={() => setExpModal(true)}>
                    <Plus className="w-3.5 h-3.5" /> Add
                  </Button>
                )}
              </div>

              <div className="inline-flex gap-1 p-1 rounded-xl bg-slate-100 w-full">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'expenses', label: `Expenses (${expenses.length})` },
                  { id: 'voids', label: `Voids (${cancelledOrders.length})` },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLedgerFilter(f.id)}
                    className={`flex-1 py-1 px-2 rounded-lg text-[11px] font-bold transition-all ${
                      ledgerFilter === f.id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 max-h-80 overflow-y-auto custom-scrollbar">
                {(ledgerFilter === 'all' || ledgerFilter === 'voids') &&
                  cancelledOrders.slice(0, 6).map((co) => (
                    <div
                      key={`void-${co.id}`}
                      className="p-2.5 rounded-xl bg-rose-50/60 border border-rose-100 flex items-start justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-rose-800">{co.orderNumber}</p>
                        <p className="text-[11px] text-rose-700/80 truncate">
                          {co.cancellationReason || 'No reason provided'}
                        </p>
                      </div>
                      <Badge tone="rose">VOID</Badge>
                    </div>
                  ))}

                {(ledgerFilter === 'all' || ledgerFilter === 'expenses') &&
                  expenses.slice(0, 8).map((ex) => (
                    <div
                      key={`exp-${ex.id}`}
                      className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between gap-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-slate-800 truncate">{ex.title}</p>
                        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                          <span className="font-semibold text-brand-600">{ex.category}</span>
                          {ex.incurredAt && (
                            <>
                              <span>·</span>
                              <span>{new Date(ex.incurredAt).toLocaleDateString()}</span>
                            </>
                          )}
                        </p>
                      </div>
                      <span className="font-display font-extrabold text-rose-600 tabular-nums shrink-0">
                        -{sym}
                        {Number(ex.amount).toLocaleString(undefined, { maximumFractionDigits: 0 })}
                      </span>
                    </div>
                  ))}

                {((ledgerFilter === 'voids' && cancelledOrders.length === 0) ||
                  (ledgerFilter === 'expenses' && expenses.length === 0) ||
                  (ledgerFilter === 'all' && cancelledOrders.length === 0 && expenses.length === 0)) && (
                  <p className="text-xs text-slate-400 py-8 text-center">No entries found for this filter.</p>
                )}
              </div>
            </Card>
          )}
        </div>
      )}

      {/* Recent Orders Activity Table */}
      {(viewTab === 'all' || viewTab === 'revenue') && (
        <Card className="overflow-hidden animate-fade-slide-up" style={{ animationDelay: '160ms' }}>
          <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 bg-slate-50/50">
            <h3 className="font-display font-extrabold text-slate-900 text-sm flex items-center gap-2">
              <FileText className="w-4 h-4 text-indigo-600" /> Recent Order Ledger
            </h3>
            <Badge tone="slate">Latest {recentOrders.length} Orders</Badge>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3 text-left font-extrabold">Order #</th>
                  <th className="px-5 py-3 text-left font-extrabold">Channel / Table</th>
                  <th className="px-5 py-3 text-left font-extrabold">Server</th>
                  <th className="px-5 py-3 text-left font-extrabold">Status</th>
                  <th className="px-5 py-3 text-right font-extrabold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentOrders.map((ord) => {
                  const stTone =
                    ord.status === 'COMPLETED' || ord.status === 'SERVED'
                      ? 'emerald'
                      : ord.status === 'CANCELLED'
                      ? 'rose'
                      : ord.status === 'READY'
                      ? 'sky'
                      : 'amber';
                  return (
                    <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-5 py-3 font-bold text-slate-900">
                        <div>{ord.orderNumber}</div>
                        <div className="text-[10px] text-slate-400 font-medium inline-flex items-center gap-1">
                          <Clock className="w-3 h-3" /> {new Date(ord.createdAt).toLocaleString()}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-slate-600 font-semibold">
                        {ord.orderType || 'DINE_IN'}
                        {ord.table?.tableNumber ? ` · Table ${ord.table.tableNumber}` : ''}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{ord.waiter?.fullName || 'Guest QR'}</td>
                      <td className="px-5 py-3">
                        <Badge tone={stTone}>{ord.status}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right font-display font-extrabold text-slate-900 tabular-nums">
                        {sym}
                        {Number(ord.totalAmount || ord.subtotal || 0).toLocaleString(undefined, {
                          maximumFractionDigits: 2,
                        })}
                      </td>
                    </tr>
                  );
                })}
                {recentOrders.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-5 py-8 text-center text-slate-400">
                      No recent orders match the selected date filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Preparation Time & Kitchen Performance Analytics */}
      {showPrep && prepData && (
        <div className="space-y-6 animate-fade-slide-up">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display font-extrabold text-slate-900 text-lg flex items-center gap-2">
                <Timer className="w-5 h-5 text-brand-500" /> Preparation Time &amp; Kitchen SLA Analytics
              </h2>
              <p className="text-xs text-slate-500">
                Average cook times, item velocity, delayed ticket alerts, station speed &amp; peak-hour load (last 30 days)
              </p>
            </div>
            <Badge tone={prepData.summary?.onTimeRatePct >= 85 ? 'emerald' : 'amber'}>
              {prepData.summary?.onTimeRatePct ?? 100}% On-Time SLA
            </Badge>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Average Prep Time"
              value={`${prepData.summary?.avgPrepMins ?? 0} min`}
              subtitle={`Target SLA avg: ${prepData.summary?.targetAvgMins ?? 15} min`}
              icon={Timer}
              tone="orange"
            />
            <StatCard
              title="On-Time Kitchen SLA"
              value={`${prepData.summary?.onTimeRatePct ?? 100}%`}
              subtitle={`${prepData.summary?.completedCount ?? 0} completed KOT tickets`}
              icon={CheckCircle2}
              tone="emerald"
            />
            <StatCard
              title="Delayed Tickets"
              value={prepData.summary?.delayedCount ?? 0}
              subtitle="Exceeded dish SLA by >3 min"
              icon={AlertOctagon}
              tone={prepData.summary?.delayedCount > 0 ? 'rose' : 'sky'}
            />
            <StatCard
              title="Active Kitchen Load"
              value={prepData.summary?.activeInKitchenCount ?? 0}
              subtitle={`${prepData.summary?.totalTickets ?? 0} total tickets logged`}
              icon={Flame}
              tone="violet"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <Card className="lg:col-span-7 p-6 space-y-4">
              <div>
                <h3 className="font-display font-extrabold text-slate-900 text-base">
                  Peak-Hour Kitchen Volume &amp; Prep Speed
                </h3>
                <p className="text-xs text-slate-500">Hourly KOT tickets vs average cook minutes</p>
              </div>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={prepData.peakHours || []}>
                    <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="hourLabel" axisLine={false} tickLine={false} tick={{ fontSize: 11 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 11 }} allowDecimals={false} />
                    <Tooltip />
                    <Bar dataKey="ordersCount" name="Tickets" fill="#f97316" radius={[6, 6, 0, 0]} maxBarSize={32} />
                    <Bar dataKey="avgPrepMins" name="Avg Prep (min)" fill="#0ea5e9" radius={[6, 6, 0, 0]} maxBarSize={32} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            <Card className="lg:col-span-5 p-6 space-y-4">
              <div>
                <h3 className="font-display font-extrabold text-slate-900 text-base">Station Performance</h3>
                <p className="text-xs text-slate-500">Average prep speed and SLA per KDS station</p>
              </div>
              <div className="space-y-2.5">
                {(prepData.stationPerformance || []).map((st) => (
                  <div key={st.stationId} className="p-3 rounded-xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-3 h-3 rounded-full shrink-0" style={{ backgroundColor: st.color || '#f97316' }} />
                      <div>
                        <p className="font-bold text-slate-900">{st.name}</p>
                        <p className="text-[11px] text-slate-500">{st.ticketCount} tickets · {st.delayedCount} delayed</p>
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="font-display font-extrabold text-slate-900">{st.avgPrepMins} min</p>
                      <Badge tone={st.onTimeRatePct >= 85 ? 'emerald' : 'amber'}>{st.onTimeRatePct}% SLA</Badge>
                    </div>
                  </div>
                ))}
                {(!prepData.stationPerformance || prepData.stationPerformance.length === 0) && (
                  <p className="text-xs text-slate-400 py-8 text-center">No kitchen tickets recorded in range.</p>
                )}
              </div>
            </Card>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Card className="p-6 space-y-3">
              <h3 className="font-display font-extrabold text-slate-900 text-base">Item-Wise Preparation Speed</h3>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {(prepData.itemWisePrep || []).map((it) => (
                  <div key={it.menuItemId} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-800">{it.name}</p>
                      <p className="text-[11px] text-slate-500">{it.orderCount} served · Target {it.targetMins} min</p>
                    </div>
                    <Badge tone={it.avgActualMins <= it.targetMins ? 'emerald' : 'rose'}>
                      {it.avgActualMins} min actual
                    </Badge>
                  </div>
                ))}
                {(!prepData.itemWisePrep || prepData.itemWisePrep.length === 0) && (
                  <p className="text-xs text-slate-400 py-6 text-center">Complete KDS tickets to measure item prep times.</p>
                )}
              </div>
            </Card>

            <Card className="p-6 space-y-3">
              <h3 className="font-display font-extrabold text-slate-900 text-base">Delayed Orders Log</h3>
              <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto">
                {(prepData.delayedOrders || []).map((dl) => (
                  <div key={dl.ticketId} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <p className="font-bold text-slate-900">
                        {dl.orderNumber} · {dl.tableNumber}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {dl.stationName} · {dl.ticketNumber}
                      </p>
                    </div>
                    <div className="text-right">
                      <Badge tone="rose">+{dl.delayMins} min delay</Badge>
                      <p className="text-[10px] text-slate-400 mt-0.5">{dl.actualMins}m vs {dl.targetMins}m SLA</p>
                    </div>
                  </div>
                ))}
                {(!prepData.delayedOrders || prepData.delayedOrders.length === 0) && (
                  <p className="text-xs text-emerald-600 font-semibold py-6 text-center">
                    Zero delayed tickets — all kitchen orders within SLA!
                  </p>
                )}
              </div>
            </Card>
          </div>
        </div>
      )}

      {/* Record Expense Modal */}
      <Modal open={expModal} onClose={() => setExpModal(false)} title="Record Branch Expense">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addExpenseMut.mutate({
              category: expForm.category.trim(),
              title: expForm.title.trim(),
              amount: Number(expForm.amount),
              notes: expForm.notes?.trim() || undefined,
            });
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">Quick Category</label>
            <div className="flex flex-wrap gap-1.5 mb-2">
              {EXPENSE_CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setExpForm({ ...expForm, category: cat })}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold border transition-all ${
                    expForm.category === cat
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
            <Input
              label="Category"
              required
              minLength={2}
              value={expForm.category}
              onChange={(e) => setExpForm({ ...expForm, category: e.target.value })}
            />
          </div>
          <Input
            label="Title / Description"
            required
            minLength={2}
            placeholder="e.g. Fresh dairy & paneer stock"
            value={expForm.title}
            onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
          />
          <Input
            label={`Amount (${sym})`}
            type="number"
            min={0.01}
            step="0.01"
            required
            value={expForm.amount}
            onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
          />
          <Input
            label="Notes (optional)"
            placeholder="Invoice # or vendor detail"
            value={expForm.notes}
            onChange={(e) => setExpForm({ ...expForm, notes: e.target.value })}
          />
          <Button type="submit" disabled={addExpenseMut.isPending} className="w-full">
            {addExpenseMut.isPending ? 'Saving Expense...' : 'Save Expense'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
