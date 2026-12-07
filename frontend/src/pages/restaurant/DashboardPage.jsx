import React, { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  IndianRupee,
  ShoppingBag,
  Utensils,
  AlertTriangle,
  ArrowUpRight,
  ChefHat,
  QrCode,
  Receipt,
  Package,
  RefreshCw,
  Clock,
  Flame,
  TrendingUp,
  CreditCard,
  Sparkles,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from 'recharts';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { Badge, Button, Card, PageHeader, StatCard } from '../../components/ui/Primitives';

function formatRelativeAge(isoDate) {
  if (!isoDate) return 'Just now';
  const mins = Math.max(0, Math.floor((Date.now() - new Date(isoDate).getTime()) / 60000));
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ${mins % 60}m ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function DashboardTooltip({ active, payload, label, sym }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-2xl bg-slate-950/95 text-white border border-white/15 px-3.5 py-2.5 shadow-xl text-xs space-y-1 backdrop-blur-md">
      <p className="font-bold text-orange-200">{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} className="font-extrabold text-sm tabular-nums text-white">
          {sym}{Number(entry.value || 0).toLocaleString()}
          {entry.payload?.quantity ? (
            <span className="ml-2 text-[11px] font-semibold text-amber-300">
              ({entry.payload.quantity} sold)
            </span>
          ) : null}
        </p>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId } = useAuthStore();
  const sym = activeTenant?.currencySymbol || '₹';

  const { data, isLoading, isFetching, refetch } = useQuery({
    queryKey: ['dashboard', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/reports/dashboard')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
    refetchInterval: 30000,
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => qc.invalidateQueries({ queryKey: ['dashboard'] });
    socket.on('order:created', refresh);
    socket.on('order:updated', refresh);
    socket.on('billing:updated', refresh);
    socket.on('table:updated', refresh);
    socket.on('service:created', refresh);
    return () => {
      socket.off('order:created', refresh);
      socket.off('order:updated', refresh);
      socket.off('billing:updated', refresh);
      socket.off('table:updated', refresh);
      socket.off('service:created', refresh);
    };
  }, [qc]);

  if (isLoading) {
    return (
      <div className="space-y-6 animate-fade-in">
        <div className="h-28 rounded-3xl bg-slate-900/90 animate-pulse" />
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="h-80 rounded-2xl bg-white border border-slate-200 lg:col-span-2 animate-pulse" />
          <div className="h-80 rounded-2xl bg-white border border-slate-200 animate-pulse" />
        </div>
      </div>
    );
  }

  const kpis = data?.kpis || {};
  const recentOrders = data?.recentOrders || [];
  const salesTrend = data?.salesTrend?.length
    ? data.salesTrend
    : [{ date: 'Today', revenue: kpis.totalSales || 0 }];
  const topItems = (data?.topItems || []).slice(0, 5);
  const paymentMethods = data?.paymentMethods || [];
  const gstSummary = data?.gstSummary || [];

  const totalTables = Number(kpis.totalTables || 0);
  const occupiedTables = Number(kpis.occupiedTables || 0);
  const occupancyPct = totalTables > 0 ? Math.round((occupiedTables / totalTables) * 100) : 0;

  const peakRevenue = Math.max(0, ...salesTrend.map((d) => Number(d.revenue || 0)));
  const totalPayVolume = paymentMethods.reduce((s, p) => s + Number(p.amount || 0), 0);

  const channelCounts = recentOrders.reduce((acc, ord) => {
    const key = ord.orderType || 'DINE_IN';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const statusTone = {
    PENDING: 'amber',
    CONFIRMED: 'sky',
    PREPARING: 'orange',
    READY: 'emerald',
    SERVED: 'violet',
    COMPLETED: 'slate',
    CANCELLED: 'rose',
  };

  const payColors = {
    UPI: 'from-emerald-500 to-teal-500',
    CARD: 'from-sky-500 to-blue-600',
    CASH: 'from-amber-500 to-orange-500',
  };

  const quickActions = [
    {
      to: '/pos',
      label: 'New POS Order',
      sub: 'Walk-in, Dine-In & KOT',
      icon: ShoppingBag,
      tone: 'from-orange-500 to-amber-500',
    },
    {
      to: '/kds',
      label: 'Kitchen Display',
      sub: `${kpis.activeOrdersCount || 0} active orders`,
      icon: ChefHat,
      tone: 'from-rose-500 to-orange-500',
    },
    {
      to: '/billing',
      label: 'GST Billing & Pay',
      sub: 'Invoices, splits & UPI',
      icon: Receipt,
      tone: 'from-emerald-500 to-teal-600',
    },
    {
      to: '/inventory',
      label: 'Inventory & PO',
      sub: kpis.lowStockCount > 0 ? `${kpis.lowStockCount} low stock alert(s)` : 'Stock levels healthy',
      icon: Package,
      tone: 'from-sky-500 to-blue-600',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Branded Operations Header */}
      <PageHeader
        icon={Utensils}
        title={`${activeTenant?.name || 'Restaurant'} — Operations Hub`}
        subtitle="Live branch performance, active kitchen orders, floor status, and financial overview"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
            LIVE SYNC
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <Link to="/pos">
              <Button size="sm">
                <ShoppingBag className="w-4 h-4" /> Open POS
              </Button>
            </Link>
            <Link to="/kds">
              <Button variant="glass" size="sm">
                <ChefHat className="w-4 h-4 text-amber-300" /> Live KDS
              </Button>
            </Link>
            <Link to="/tables">
              <Button variant="glass" size="sm">
                <QrCode className="w-4 h-4 text-emerald-300" /> Tables &amp; QR
              </Button>
            </Link>
          </>
        }
      />

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Collected Sales"
          value={`${sym}${Number(kpis.totalSales || 0).toLocaleString()}`}
          subtitle={`Net profit: ${sym}${Number(kpis.netProfit || 0).toLocaleString()} · Tax ${sym}${Number(kpis.totalTax || 0).toLocaleString()}`}
          icon={IndianRupee}
          tone="emerald"
        />
        <StatCard
          title="Active Orders"
          value={kpis.activeOrdersCount || 0}
          subtitle={`${kpis.totalOrdersCount || 0} total orders tracked`}
          icon={ShoppingBag}
          tone="orange"
        />
        <StatCard
          title="Occupied Tables"
          value={`${occupiedTables} / ${totalTables}`}
          subtitle={`${occupancyPct}% floor capacity active`}
          icon={Utensils}
          tone="sky"
        />
        <StatCard
          title="Low Stock Alerts"
          value={kpis.lowStockCount || 0}
          subtitle={kpis.lowStockCount > 0 ? 'Reorder recommended soon' : 'All stock levels healthy'}
          icon={AlertTriangle}
          tone={kpis.lowStockCount > 0 ? 'rose' : 'emerald'}
        />
      </div>

      {/* Quick Operations Command Dock */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {quickActions.map((qa, idx) => {
          const Icon = qa.icon;
          return (
            <Link
              key={qa.to}
              to={qa.to}
              style={{ animationDelay: `${idx * 55}ms` }}
              className="group animate-fade-slide-up bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm hover:shadow-lg hover:border-brand-300 hover:-translate-y-0.5 transition-all flex items-center gap-3.5"
            >
              <span
                className={`w-11 h-11 rounded-2xl bg-gradient-to-br ${qa.tone} text-white flex items-center justify-center shadow-md shrink-0 group-hover:scale-110 transition-transform`}
              >
                <Icon className="w-5 h-5" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="font-display font-extrabold text-sm text-slate-900 truncate group-hover:text-brand-600 transition-colors">
                  {qa.label}
                </p>
                <p className="text-[11px] text-slate-500 truncate">{qa.sub}</p>
              </div>
              <ArrowUpRight className="w-4 h-4 text-slate-300 group-hover:text-brand-600 shrink-0 transition-colors" />
            </Link>
          );
        })}
      </div>

      {/* Interactive Analytics Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="p-6 lg:col-span-2 animate-fade-slide-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-brand-600" />
                Revenue Trend
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Daily collected invoice revenue across selected branch
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200 text-[11px] font-extrabold text-brand-700 tabular-nums">
                Peak: {sym}{peakRevenue.toLocaleString()}
              </span>
              <Link
                to="/reports"
                className="px-3 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-xs font-extrabold text-slate-700 flex items-center gap-1 transition-colors"
              >
                Full Analytics <ArrowUpRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={salesTrend}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <Tooltip content={<DashboardTooltip sym={sym} />} />
                <Area
                  type="monotone"
                  dataKey="revenue"
                  stroke="#ea580c"
                  strokeWidth={3}
                  fill="url(#revGrad)"
                  activeDot={{ r: 6, fill: '#ea580c', stroke: '#ffffff', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 animate-fade-slide-up">
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Flame className="w-4 h-4 text-amber-500" />
                Top Selling Dishes
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Ranked by dish revenue</p>
            </div>
            <Badge tone="orange">{topItems.length} Top</Badge>
          </div>

          {topItems.length === 0 ? (
            <div className="h-64 flex flex-col items-center justify-center text-center text-slate-400 text-xs">
              <Sparkles className="w-8 h-8 text-orange-300 mb-2" />
              Place an order to populate top dishes.
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={topItems} layout="vertical" margin={{ left: 0, right: 12 }}>
                  <defs>
                    <linearGradient id="topDishGrad" x1="0" y1="0" x2="1" y2="0">
                      <stop offset="0%" stopColor="#ea580c" />
                      <stop offset="100%" stopColor="#f59e0b" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis
                    dataKey="name"
                    type="category"
                    width={108}
                    tick={{ fontSize: 11, fill: '#334155', fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<DashboardTooltip sym={sym} />} />
                  <Bar dataKey="revenue" fill="url(#topDishGrad)" radius={[0, 8, 8, 0]} barSize={20} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>
      </div>

      {/* Live Floor Occupancy, Payment Breakdown & Channel Mix */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 space-y-4 animate-fade-slide-up">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-emerald-600" />
              Payment Methods &amp; GST Mix
            </h2>
            <span className="text-xs font-bold text-slate-500 tabular-nums">
              Total: {sym}{totalPayVolume.toLocaleString()}
            </span>
          </div>

          {paymentMethods.length === 0 ? (
            <p className="text-xs text-slate-400 py-4">No completed payments recorded yet.</p>
          ) : (
            <div className="space-y-3">
              {paymentMethods.map((pm) => {
                const pct = totalPayVolume > 0 ? Math.round((Number(pm.amount) / totalPayVolume) * 100) : 0;
                const barCls = payColors[pm.method] || 'from-violet-500 to-purple-600';
                return (
                  <div key={pm.method} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-extrabold text-slate-800">{pm.method}</span>
                      <span className="font-bold text-slate-600 tabular-nums">
                        {sym}{Number(pm.amount).toLocaleString()} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barCls} transition-all duration-700`}
                        style={{ width: `${Math.max(4, pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {gstSummary.length > 0 && (
            <div className="pt-3 border-t border-slate-100 flex flex-wrap gap-2">
              {gstSummary.map((gst) => (
                <span
                  key={gst.taxName}
                  className="px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 tabular-nums"
                >
                  {gst.taxName}: {sym}{Number(gst.amount).toLocaleString()}
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 space-y-4 animate-fade-slide-up">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
              <QrCode className="w-4 h-4 text-brand-600" />
              Floor Occupancy &amp; Order Channels
            </h2>
            <Link to="/tables" className="text-xs font-extrabold text-brand-600 hover:underline">
              Floor Map →
            </Link>
          </div>

          <div className="p-4 rounded-2xl bg-gradient-to-r from-slate-50 to-orange-50/50 border border-slate-200/80 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold text-slate-800">
              <span>Live Table Utilization</span>
              <span className="tabular-nums text-brand-700">
                {occupiedTables} / {totalTables} Tables ({occupancyPct}%)
              </span>
            </div>
            <div className="h-3 rounded-full bg-white border border-slate-200 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-brand-500 to-amber-500 transition-all duration-700"
                style={{ width: `${occupancyPct}%` }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            {[
              { key: 'QR_ORDER', label: 'QR Table', tone: 'bg-orange-50 text-brand-700 border-orange-200' },
              { key: 'DINE_IN', label: 'POS Dine-In', tone: 'bg-sky-50 text-sky-700 border-sky-200' },
              { key: 'TAKEAWAY', label: 'Takeaway', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
              { key: 'DELIVERY', label: 'Delivery', tone: 'bg-violet-50 text-violet-700 border-violet-200' },
            ].map((ch) => (
              <div key={ch.key} className={`p-3 rounded-2xl border text-center ${ch.tone}`}>
                <p className="font-display text-xl font-extrabold tabular-nums">
                  {channelCounts[ch.key] || 0}
                </p>
                <p className="text-[11px] font-bold mt-0.5">{ch.label}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* Upgraded Live Recent Orders Feed */}
      <Card className="overflow-hidden animate-fade-slide-up">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-slate-50/50">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-orange-100 text-brand-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
            <div>
              <h2 className="font-display text-base font-extrabold text-slate-900">Recent Branch Orders</h2>
              <p className="text-[11px] text-slate-500">Latest KOTs across QR dining, POS, and takeaway</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link to="/billing">
              <Button size="sm" variant="outline">
                <Receipt className="w-3.5 h-3.5" /> Billing
              </Button>
            </Link>
            <Link to="/pos">
              <Button size="sm">
                <ShoppingBag className="w-3.5 h-3.5" /> New Order
              </Button>
            </Link>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3 text-left font-extrabold">Order #</th>
                <th className="px-6 py-3 text-left font-extrabold">Channel / Table</th>
                <th className="px-6 py-3 text-left font-extrabold">Time</th>
                <th className="px-6 py-3 text-left font-extrabold">Status</th>
                <th className="px-6 py-3 text-right font-extrabold">Subtotal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentOrders.map((ord) => {
                const isLive = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY'].includes(ord.status);
                return (
                  <tr key={ord.id} className="hover:bg-orange-50/35 transition-colors">
                    <td className="px-6 py-3.5 font-display font-extrabold text-slate-900">
                      {ord.orderNumber}
                    </td>
                    <td className="px-6 py-3.5 text-slate-600">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-slate-100 text-slate-700 text-xs font-bold">
                        {ord.orderType?.replace(/_/g, ' ')}
                      </span>
                      {ord.table && (
                        <span className="ml-2 text-xs font-bold text-brand-700">
                          Table {ord.table.tableNumber}
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-3.5 text-xs text-slate-500 tabular-nums">
                      {formatRelativeAge(ord.createdAt)}
                    </td>
                    <td className="px-6 py-3.5">
                      <Badge tone={statusTone[ord.status] || 'slate'}>
                        {isLive && <span className="w-1.5 h-1.5 rounded-full bg-current animate-ping" />}
                        {ord.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-3.5 text-right font-display font-extrabold text-slate-900 tabular-nums">
                      {sym}{Number(ord.subtotal).toFixed(2)}
                    </td>
                  </tr>
                );
              })}
              {recentOrders.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-slate-400 text-sm">
                    No orders yet for this branch. Open POS to place your first order!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
