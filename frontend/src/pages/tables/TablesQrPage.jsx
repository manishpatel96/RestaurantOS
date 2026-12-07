import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  QrCode,
  Plus,
  ArrowRightLeft,
  Merge,
  BellRing,
  ExternalLink,
  Copy,
  RefreshCw,
  CheckCircle2,
  Utensils,
  Layers,
  Users,
  Download,
  Search,
  Droplets,
  Receipt,
  Sparkles,
  Unlink,
  Wifi,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, StatCard } from '../../components/ui/Primitives';

const STATUS_STYLE = {
  AVAILABLE: {
    tone: 'emerald',
    bar: 'bg-emerald-500',
    ring: 'hover:border-emerald-300',
    bg: 'from-emerald-50/40 to-white',
  },
  OCCUPIED: {
    tone: 'orange',
    bar: 'bg-gradient-to-r from-brand-500 to-amber-500',
    ring: 'border-orange-200 hover:border-orange-300',
    bg: 'from-orange-50/60 to-white',
  },
  RESERVED: {
    tone: 'sky',
    bar: 'bg-sky-500',
    ring: 'border-sky-200 hover:border-sky-300',
    bg: 'from-sky-50/50 to-white',
  },
  MERGED: {
    tone: 'violet',
    bar: 'bg-violet-500',
    ring: 'border-violet-200 hover:border-violet-300',
    bg: 'from-violet-50/50 to-white',
  },
};

export function TablesQrPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [floorFilter, setFloorFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [qrLoadingId, setQrLoadingId] = useState(null);

  const [qrModal, setQrModal] = useState(null);
  const [addTableModal, setAddTableModal] = useState(false);
  const [addFloorModal, setAddFloorModal] = useState(false);
  const [mergeModal, setMergeModal] = useState(false);
  const [transferModal, setTransferModal] = useState(false);

  const [newFloor, setNewFloor] = useState({ name: '', sortOrder: 1 });
  const [newTable, setNewTable] = useState({ floorId: '', tableNumber: '', capacity: 4 });
  const [mergeForm, setMergeForm] = useState({ primaryTableId: '', secondaryTableId: '' });
  const [transferForm, setTransferForm] = useState({ sourceTableId: '', targetTableId: '' });

  const {
    data: floors = [],
    isLoading: floorsLoading,
    isFetching: floorsFetching,
    refetch: refetchFloors,
  } = useQuery({
    queryKey: ['floors', activeBranchId],
    queryFn: async () => (await api.get('/tables/floors')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const {
    data: serviceRequests = [],
    isFetching: reqFetching,
    refetch: refetchRequests,
  } = useQuery({
    queryKey: ['service-requests', activeBranchId],
    queryFn: async () => (await api.get('/tables/service-requests')).data.data,
    enabled: Boolean(activeBranchId),
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['floors'] });
      qc.invalidateQueries({ queryKey: ['service-requests'] });
    };
    socket.on('table:updated', refresh);
    socket.on('service:created', refresh);
    socket.on('service:updated', refresh);
    return () => {
      socket.off('table:updated', refresh);
      socket.off('service:created', refresh);
      socket.off('service:updated', refresh);
    };
  }, [qc]);

  const allTables = useMemo(() => floors.flatMap((f) => f.tables || []), [floors]);

  const [qrTab, setQrTab] = useState('menu');

  const openQr = async (table) => {
    setQrLoadingId(table.id);
    setQrTab('menu');
    try {
      const [menuRes, wifiRes] = await Promise.all([
        api.get(`/tables/${table.id}/qr`),
        api.get(`/tables/${table.id}/wifi-qr`).catch(() => ({ data: { data: null } })),
      ]);
      setQrModal({ table, ...menuRes.data.data, wifiData: wifiRes.data?.data || null });
    } catch (err) {
      showToast(err?.response?.data?.message || 'Unable to load table QR code', 'error');
    } finally {
      setQrLoadingId(null);
    }
  };

  const rotateQrMut = useMutation({
    mutationFn: (tableId) => api.post(`/tables/${tableId}/qr/rotate`),
    onSuccess: (res) => {
      setQrModal((prev) =>
        prev ? { ...prev, ...res.data.data, scanCount: res.data.data.scanCount ?? 0 } : prev
      );
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast('Cryptographic QR token rotated! Previous printed link invalidated.', 'success');
    },
  });

  const addFloorMut = useMutation({
    mutationFn: (payload) => api.post('/tables/floors', payload),
    onSuccess: () => {
      setAddFloorModal(false);
      setNewFloor({ name: '', sortOrder: floors.length + 2 });
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast('Floor zone created!', 'success');
    },
  });

  const addTableMut = useMutation({
    mutationFn: (payload) => api.post('/tables', payload),
    onSuccess: () => {
      setAddTableModal(false);
      setNewTable({ floorId: floors[0]?.id || '', tableNumber: '', capacity: 4 });
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast('Table & secure QR created!', 'success');
    },
  });

  const statusMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/tables/${id}/status`, { status }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast(`Table marked ${vars.status}`, 'success');
    },
  });

  const mergeMut = useMutation({
    mutationFn: (payload) => api.post('/tables/merge', payload),
    onSuccess: () => {
      setMergeModal(false);
      setMergeForm({ primaryTableId: '', secondaryTableId: '' });
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast('Tables merged successfully!', 'success');
    },
  });

  const transferMut = useMutation({
    mutationFn: (payload) => api.post('/tables/transfer', payload),
    onSuccess: () => {
      setTransferModal(false);
      setTransferForm({ sourceTableId: '', targetTableId: '' });
      qc.invalidateQueries({ queryKey: ['floors'] });
      showToast('Table orders transferred!', 'success');
    },
  });

  const resolveServiceMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/tables/service-requests/${id}`, { status }),
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['service-requests'] });
      showToast(vars.status === 'ACKNOWLEDGED' ? 'Guest notified waiter is on the way' : 'Request marked done', 'success');
    },
  });

  const stats = useMemo(() => {
    let available = 0;
    let availableSeats = 0;
    let occupied = 0;
    let reserved = 0;
    let merged = 0;
    let liveOrders = 0;

    for (const tb of allTables) {
      const orders = tb.sessions?.[0]?.orders || [];
      liveOrders += orders.length;
      if (tb.status === 'AVAILABLE') {
        available += 1;
        availableSeats += Number(tb.capacity || 0);
      } else if (tb.status === 'OCCUPIED') occupied += 1;
      else if (tb.status === 'RESERVED') reserved += 1;
      else if (tb.status === 'MERGED') merged += 1;
    }
    return { available, availableSeats, occupied, reserved, merged, liveOrders };
  }, [allTables]);

  const filteredFloors = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return floors
      .filter((fl) => floorFilter === 'ALL' || Number(fl.id) === Number(floorFilter))
      .map((fl) => {
        const filteredTables = (fl.tables || []).filter((tb) => {
          if (statusFilter !== 'ALL' && tb.status !== statusFilter) return false;
          if (!q) return true;
          const orderStr = (tb.sessions?.[0]?.orders || []).map((o) => o.orderNumber).join(' ');
          return `table ${tb.tableNumber} ${orderStr}`.toLowerCase().includes(q);
        });
        return { ...fl, tables: filteredTables };
      })
      .filter((fl) => fl.tables.length > 0 || (floorFilter !== 'ALL' && Number(fl.id) === Number(floorFilter)));
  }, [floors, floorFilter, statusFilter, searchQuery]);

  const canManageTables = hasPermission('table.manage');
  const canUpdateStatus = hasPermission('table.manage', 'order.create');
  const isRefreshing = floorsFetching || reqFetching;
  const primaryMergeTable = allTables.find((tb) => Number(tb.id) === Number(mergeForm.primaryTableId));
  const secondaryMergeTable = allTables.find((tb) => Number(tb.id) === Number(mergeForm.secondaryTableId));
  const combinedMergeCapacity =
    Number(primaryMergeTable?.capacity || 0) + Number(secondaryMergeTable?.capacity || 0);
  const sourceTransferTable = allTables.find((tb) => Number(tb.id) === Number(transferForm.sourceTableId));
  const targetTransferTable = allTables.find((tb) => Number(tb.id) === Number(transferForm.targetTableId));
  const sourceTransferOrders = sourceTransferTable?.sessions?.[0]?.orders || [];
  const sourceTransferSubtotal = sourceTransferOrders.reduce(
    (sum, order) => sum + Number(order.subtotal || 0),
    0
  );
  const targetTransferOrders = targetTransferTable?.sessions?.[0]?.orders || [];

  const refreshAll = () => {
    refetchFloors();
    refetchRequests();
  };

  const copyQrUrl = async (url) => {
    try {
      await navigator.clipboard.writeText(url);
      showToast('QR menu URL copied to clipboard!', 'success');
    } catch {
      showToast('Clipboard blocked by browser settings', 'error');
    }
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={QrCode}
        accent="from-orange-500 to-amber-500"
        title="Floor Plan, Tables & Secure QR"
        subtitle="Cryptographic QR tokens per table, live guest alerts, occupancy status, table merge & order transfer"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold text-amber-200 tabular-nums">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${isRefreshing ? 'animate-ping' : ''}`} />
            {allTables.length} TABLES · {floors.length} {floors.length === 1 ? 'FLOOR' : 'FLOORS'}
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={refreshAll} disabled={isRefreshing}>
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {canManageTables && (
              <>
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setMergeForm({
                      primaryTableId: allTables[0]?.id || '',
                      secondaryTableId: allTables[1]?.id || '',
                    });
                    setMergeModal(true);
                  }}
                >
                  <Merge className="w-4 h-4 text-amber-300" /> Merge
                </Button>
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    const occupiedTbl = allTables.find((t) => t.status === 'OCCUPIED') || allTables[0];
                    const freeTbl = allTables.find((t) => t.id !== occupiedTbl?.id && t.status === 'AVAILABLE') || allTables[1];
                    setTransferForm({
                      sourceTableId: occupiedTbl?.id || '',
                      targetTableId: freeTbl?.id || '',
                    });
                    setTransferModal(true);
                  }}
                >
                  <ArrowRightLeft className="w-4 h-4 text-amber-300" /> Transfer
                </Button>
                <Button
                  variant="glass"
                  size="sm"
                  onClick={() => {
                    setNewFloor({ name: '', sortOrder: floors.length + 1 });
                    setAddFloorModal(true);
                  }}
                >
                  <Plus className="w-4 h-4 text-amber-300" /> Floor
                </Button>
                <Button
                  size="sm"
                  onClick={() => {
                    setNewTable({ floorId: floors[0]?.id || '', tableNumber: '', capacity: 4 });
                    setAddTableModal(true);
                  }}
                >
                  <Plus className="w-4 h-4" /> Add Table
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Executive Floor KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Available Tables"
          value={`${stats.available} / ${allTables.length}`}
          subtitle={`${stats.availableSeats} open seats right now`}
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Occupied Tables"
          value={stats.occupied.toLocaleString()}
          subtitle={`${stats.liveOrders} active orders on tables`}
          icon={Utensils}
          tone="orange"
        />
        <StatCard
          title="Reserved & Merged"
          value={`${stats.reserved + stats.merged}`}
          subtitle={`${stats.reserved} reserved · ${stats.merged} merged`}
          icon={Layers}
          tone="violet"
        />
        <StatCard
          title="Guest Requests"
          value={serviceRequests.length.toLocaleString()}
          subtitle={`Across ${floors.length} dining zones`}
          icon={BellRing}
          tone={serviceRequests.length > 0 ? 'rose' : 'sky'}
        />
      </div>

      {/* Live Waiter / Service Requests Queue */}
      {serviceRequests.length > 0 && (
        <Card className="p-5 bg-gradient-to-r from-amber-50/90 via-orange-50/50 to-white border-amber-200/90 animate-fade-slide-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shadow-sm">
                <BellRing className="w-4 h-4 animate-bounce" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-amber-950 text-sm">
                  Active Guest Requests ({serviceRequests.length})
                </h2>
                <p className="text-[11px] text-amber-800">Real-time bell, refill, and check requests from QR diners</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              {serviceRequests.length > 3 && (
                <button
                  type="button"
                  onClick={() => setAlertsExpanded((v) => !v)}
                  className="px-3 py-1 rounded-full bg-white border border-amber-200 hover:border-amber-400 text-[11px] font-extrabold text-amber-900 shadow-sm transition-colors"
                >
                  {alertsExpanded ? 'Show Less' : `Show All (${serviceRequests.length})`}
                </button>
              )}
              <Badge tone="amber">LIVE FLOOR ALERTS</Badge>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 pr-1">
            {(alertsExpanded ? serviceRequests : serviceRequests.slice(0, 3)).map((sr) => {
              const Icon =
                sr.requestType === 'REQUEST_BILL'
                  ? Receipt
                  : sr.requestType === 'WATER_REFILL'
                  ? Droplets
                  : BellRing;
              return (
                <div
                  key={sr.id}
                  className="bg-white p-3.5 rounded-2xl border border-amber-200/90 shadow-sm flex items-center justify-between gap-3 hover:border-amber-300 transition-all"
                >
                  <div className="flex items-start gap-2.5 min-w-0">
                    <span className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <p className="text-xs font-extrabold text-slate-900">
                          Table {sr.table?.tableNumber} · {sr.requestType.replace(/_/g, ' ')}
                        </p>
                        <Badge tone={sr.status === 'ACKNOWLEDGED' ? 'sky' : 'amber'}>{sr.status}</Badge>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {sr.message || 'Table requested assistance'}
                        {sr.createdAt
                          ? ` · ${new Date(sr.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
                          : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {sr.status === 'PENDING' && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={resolveServiceMut.isPending}
                        onClick={() => resolveServiceMut.mutate({ id: sr.id, status: 'ACKNOWLEDGED' })}
                      >
                        On Way
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="success"
                      disabled={resolveServiceMut.isPending}
                      onClick={() => resolveServiceMut.mutate({ id: sr.id, status: 'RESOLVED' })}
                    >
                      Done
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Floor & Status Filter Toolbar */}
      <Card className="p-3.5 sm:p-4 animate-fade-slide-up space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] sm:max-w-xs">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search table # or order #..."
                className="w-full pl-8 pr-3 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
              />
            </div>

            <select
              aria-label="Filter by floor"
              value={floorFilter}
              onChange={(e) => setFloorFilter(e.target.value)}
              className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-brand-500 max-w-[220px]"
            >
              <option value="ALL">All Floors ({allTables.length} tables)</option>
              {floors.map((fl) => (
                <option key={fl.id} value={fl.id}>
                  {fl.name} ({(fl.tables || []).length})
                </option>
              ))}
            </select>
          </div>

          <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70 overflow-x-auto no-scrollbar max-w-full shrink-0">
            {[
              { id: 'ALL', label: `All (${allTables.length})` },
              { id: 'AVAILABLE', label: `Available (${stats.available})` },
              { id: 'OCCUPIED', label: `Occupied (${stats.occupied})` },
              { id: 'RESERVED', label: `Reserved (${stats.reserved})` },
              { id: 'MERGED', label: `Merged (${stats.merged})` },
            ].map((sf) => (
              <button
                key={sf.id}
                type="button"
                onClick={() => setStatusFilter(sf.id)}
                className={`px-3 py-1.5 rounded-lg text-[11px] font-bold whitespace-nowrap transition-all ${
                  statusFilter === sf.id
                    ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>

        {/* Quick Single-Line Scrollable Floor Pills (populated zones only) */}
        {floors.some((fl) => (fl.tables || []).length > 0) && (
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pt-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setFloorFilter('ALL')}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all ${
                floorFilter === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
              }`}
            >
              All Zones
            </button>
            {floors
              .filter((fl) => (fl.tables || []).length > 0)
              .map((fl) => (
                <button
                  key={fl.id}
                  type="button"
                  onClick={() => setFloorFilter(fl.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all ${
                    Number(floorFilter) === fl.id
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                  }`}
                >
                  {fl.name} ({fl.tables.length})
                </button>
              ))}
          </div>
        )}
      </Card>

      {/* Loading Skeleton */}
      {floorsLoading && (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <Card key={i} className="h-44 animate-pulse bg-slate-100/80" />
          ))}
        </div>
      )}

      {/* Floors & Visual Table Grid */}
      {!floorsLoading &&
        filteredFloors.map((floor) => (
          <div key={floor.id} className="space-y-3 animate-fade-slide-up">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-base font-extrabold text-slate-900 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-brand-500" />
                {floor.name}
              </h2>
              <Badge tone="slate">{floor.tables.length} Tables</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {floor.tables.map((tb) => {
                const activeOrders = tb.sessions?.[0]?.orders || [];
                const activeSubtotal = activeOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
                const st = STATUS_STYLE[tb.status] || STATUS_STYLE.AVAILABLE;
                const qrObj = tb.qrCodes?.[0];
                const hasAlert = serviceRequests.some((sr) => Number(sr.tableId) === Number(tb.id));
                const mergedHost = tb.mergedIntoId
                  ? allTables.find((t) => t.id === tb.mergedIntoId)
                  : null;

                return (
                  <Card
                    key={tb.id}
                    className={`relative overflow-hidden p-5 flex flex-col justify-between gap-4 bg-gradient-to-b ${st.bg} ${st.ring} hover:-translate-y-0.5 transition-all`}
                  >
                    <div className={`absolute top-0 inset-x-0 h-1 ${st.bar}`} />

                    <div className="flex items-start justify-between gap-2 pt-0.5">
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="font-display text-xl font-extrabold text-slate-900">
                            Table {tb.tableNumber}
                          </h3>
                          {hasAlert && (
                            <span
                              className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-ping"
                              title="Active guest request on this table"
                            />
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2 mt-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1 font-semibold">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            {tb.capacity} Seats
                          </span>
                          {qrObj && Number(qrObj.scanCount || 0) > 0 && (
                            <span className="text-[11px] font-semibold text-slate-400">
                              · {qrObj.scanCount} QR scans
                            </span>
                          )}
                        </div>
                      </div>
                      <Badge tone={st.tone}>{tb.status}</Badge>
                    </div>

                    {mergedHost && (
                      <div className="p-2.5 rounded-xl bg-violet-50 border border-violet-200 text-xs flex items-center justify-between gap-2">
                        <span className="font-semibold text-violet-800">
                          Merged into Table {mergedHost.tableNumber}
                        </span>
                        {canManageTables && (
                          <button
                            type="button"
                            onClick={() => statusMut.mutate({ id: tb.id, status: 'AVAILABLE' })}
                            className="inline-flex items-center gap-1 text-[11px] font-bold text-violet-700 hover:underline"
                          >
                            <Unlink className="w-3 h-3" /> Unmerge
                          </button>
                        )}
                      </div>
                    )}

                    {activeOrders.length > 0 ? (
                      <div className="p-2.5 rounded-xl bg-orange-50/70 border border-orange-200/70 text-xs space-y-1">
                        <div className="flex items-center justify-between font-bold text-slate-800">
                          <span>{activeOrders.length} active order(s)</span>
                          <span className="font-display text-brand-700 tabular-nums">
                            {sym}
                            {activeSubtotal.toLocaleString()}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-600 truncate">
                          {activeOrders.map((o) => `${o.orderNumber} (${o.status})`).join(', ')}
                        </p>
                      </div>
                    ) : (
                      !mergedHost && (
                        <div className="p-2.5 rounded-xl bg-slate-50/80 border border-slate-100 text-[11px] text-slate-400 flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-slate-300" />
                          {tb.status === 'RESERVED' ? 'Reserved for upcoming guest' : 'Ready for walk-in or QR guests'}
                        </div>
                      )
                    )}

                    <div className="flex items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={qrLoadingId === tb.id}
                        onClick={() => openQr(tb)}
                      >
                        <QrCode className="w-3.5 h-3.5" />
                        {qrLoadingId === tb.id ? 'Loading...' : 'QR Code'}
                      </Button>
                      {canUpdateStatus && (
                        <select
                          aria-label={`Status for Table ${tb.tableNumber}`}
                          disabled={statusMut.isPending}
                          value={tb.status}
                          onChange={(e) => statusMut.mutate({ id: tb.id, status: e.target.value })}
                          className="text-xs font-bold border border-slate-200 rounded-xl px-2.5 py-1.5 bg-white text-slate-700 focus:outline-none focus:border-brand-500"
                        >
                          <option value="AVAILABLE">Available</option>
                          <option value="OCCUPIED">Occupied</option>
                          <option value="RESERVED">Reserved</option>
                          <option value="MERGED" disabled>
                            Merged
                          </option>
                        </select>
                      )}
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        ))}

      {!floorsLoading && filteredFloors.length === 0 && (
        <Card className="p-10 text-center text-xs text-slate-400 space-y-2">
          <QrCode className="w-8 h-8 text-slate-300 mx-auto" />
          <p className="text-sm font-bold text-slate-600">No tables match the current filter</p>
          <p>Try clearing search or creating a dining floor and table above.</p>
        </Card>
      )}

      {/* QR Code Modal */}
      <Modal
        open={Boolean(qrModal)}
        onClose={() => setQrModal(null)}
        title={`Table ${qrModal?.table?.tableNumber || ''} — Secure QR Standee`}
        placement="top"
        maxWidth="max-w-xl"
      >
        {qrModal && (
          <div className="space-y-4 text-center">
            <div className="inline-flex p-1 rounded-2xl bg-slate-100 border border-slate-200 gap-1">
              <button
                type="button"
                onClick={() => setQrTab('menu')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                  qrTab === 'menu' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <QrCode className="w-3.5 h-3.5 text-brand-500" /> Order Menu QR
              </button>
              <button
                type="button"
                onClick={() => setQrTab('wifi')}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 transition-all ${
                  qrTab === 'wifi' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Wifi className="w-3.5 h-3.5 text-sky-500" /> Table Wi-Fi QR
              </button>
            </div>

            {qrTab === 'menu' ? (
              <>
                <div className="inline-block p-3 rounded-3xl bg-gradient-to-br from-orange-50 to-amber-50 border border-orange-200/80 shadow-inner">
                  <img
                    src={qrModal.dataUrl}
                    alt={`Table ${qrModal.table?.tableNumber} QR`}
                    className="w-56 h-56 rounded-2xl bg-white p-2 shadow-sm"
                  />
                </div>

                {qrModal.scanCount !== undefined && (
                  <p className="text-xs font-bold text-slate-500">
                    Total Scans: <span className="text-slate-900">{qrModal.scanCount}</span>
                  </p>
                )}

                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs break-all font-mono text-slate-700">
                  {qrModal.qrUrl}
                </div>

                <div className="flex flex-wrap justify-center gap-2">
                  <Button size="sm" variant="outline" onClick={() => copyQrUrl(qrModal.qrUrl)}>
                    <Copy className="w-3.5 h-3.5" /> Copy URL
                  </Button>
                  <a
                    href={qrModal.dataUrl}
                    download={`table-${qrModal.table?.tableNumber || 'qr'}-qr.png`}
                    className="inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 active:scale-[0.98] bg-white border border-slate-200 hover:border-brand-300 hover:bg-orange-50/40 text-slate-700 shadow-sm px-3 py-1.5 text-xs rounded-xl"
                  >
                    <Download className="w-3.5 h-3.5" /> Download PNG
                  </a>
                  <a
                    href={`/qr/${qrModal.token}`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center justify-center gap-2 font-bold transition-all duration-200 active:scale-[0.98] bg-gradient-to-r from-brand-600 via-orange-500 to-amber-500 hover:from-brand-700 hover:to-amber-600 text-white shadow-md shadow-brand-600/25 px-3 py-1.5 text-xs rounded-xl"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Open Customer Menu
                  </a>
                  {canManageTables && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={rotateQrMut.isPending}
                      onClick={() => rotateQrMut.mutate(qrModal.table.id)}
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${rotateQrMut.isPending ? 'animate-spin' : ''}`} />
                      {rotateQrMut.isPending ? 'Rotating...' : 'Rotate Token'}
                    </Button>
                  )}
                </div>
              </>
            ) : qrModal.wifiData?.configured && qrModal.wifiData?.wifi ? (
              <div className="space-y-4">
                <div className="inline-block p-3 rounded-3xl bg-gradient-to-br from-sky-50 to-indigo-50 border border-sky-200 shadow-inner">
                  <img
                    src={qrModal.wifiData.wifi.qrDataUrl}
                    alt={`Table ${qrModal.table?.tableNumber} Wi-Fi QR`}
                    className="w-56 h-56 rounded-2xl bg-white p-2 shadow-sm"
                  />
                </div>
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs space-y-1 text-left">
                  <p><span className="font-bold text-slate-500">SSID:</span> <span className="font-mono font-bold text-slate-900">{qrModal.wifiData.wifi.ssid}</span></p>
                  {qrModal.wifiData.wifi.password && (
                    <p><span className="font-bold text-slate-500">Password:</span> <span className="font-mono font-bold text-slate-900">{qrModal.wifiData.wifi.password}</span></p>
                  )}
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  <a
                    href={qrModal.wifiData.wifi.qrDataUrl}
                    download={`table-${qrModal.table?.tableNumber || 'wifi'}-wifi-qr.png`}
                    className="inline-flex items-center justify-center gap-2 font-bold bg-sky-600 hover:bg-sky-700 text-white px-4 py-2 text-xs rounded-xl shadow-sm"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Table Wi-Fi QR
                  </a>
                </div>
              </div>
            ) : (
              <div className="p-6 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-500 space-y-2">
                <Wifi className="w-7 h-7 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">Guest Wi-Fi not configured yet</p>
                <p>Configure SSID &amp; password under Settings → Wi-Fi &amp; Games to enable table Wi-Fi QR tents.</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Add Floor Modal */}
      <Modal
        open={addFloorModal}
        onClose={() => setAddFloorModal(false)}
        title="Add Restaurant Floor"
        placement="top"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newFloor.name.trim()) return;
            addFloorMut.mutate({ name: newFloor.name.trim(), sortOrder: Number(newFloor.sortOrder) || 0 });
          }}
          className="space-y-5"
        >
          <div className="flex items-start gap-3 rounded-2xl border border-violet-100 bg-gradient-to-r from-violet-50 via-white to-fuchsia-50 p-4 animate-fade-slide-up">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-500 to-fuchsia-500 text-white shadow-md shadow-violet-500/20">
              <Layers className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Create a new dining zone</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Organize tables into areas like the patio, rooftop, or main dining room.
              </p>
            </div>
          </div>
          <Input
            label="Floor Name"
            required
            placeholder="e.g. Garden Patio / Rooftop"
            value={newFloor.name}
            onChange={(e) => setNewFloor({ ...newFloor, name: e.target.value })}
          />
          <Input
            label="Sort Order"
            type="number"
            min={0}
            value={newFloor.sortOrder}
            onChange={(e) => setNewFloor({ ...newFloor, sortOrder: e.target.value })}
          />
          <Button type="submit" disabled={addFloorMut.isPending} className="w-full py-3 shadow-lg shadow-orange-500/20">
            {addFloorMut.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Creating floor...
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                Create floor
              </>
            )}
          </Button>
        </form>
      </Modal>

      {/* Add Table Modal */}
      <Modal
        open={addTableModal}
        onClose={() => setAddTableModal(false)}
        title="Add Dining Table"
        placement="top"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!newTable.tableNumber.trim()) return;
            addTableMut.mutate({
              floorId: Number(newTable.floorId || floors[0]?.id),
              tableNumber: newTable.tableNumber.trim(),
              capacity: Math.max(1, Number(newTable.capacity) || 4),
            });
          }}
          className="space-y-5"
        >
          <div className="flex items-start gap-3 rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 via-white to-amber-50 p-4 animate-fade-slide-up">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-md shadow-orange-500/20">
              <QrCode className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Set up a guest-ready table</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Choose its dining zone and seating capacity. A secure QR code is created automatically.
              </p>
            </div>
          </div>
          <Select
            label="Floor Zone"
            required
            value={newTable.floorId}
            onChange={(e) => setNewTable({ ...newTable, floorId: e.target.value })}
          >
            {floors.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </Select>
          {floors.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              Create a dining floor first before adding tables.
            </div>
          )}
          <Input
            label="Table Number / Label"
            required
            placeholder="e.g. T15 or P1"
            value={newTable.tableNumber}
            onChange={(e) => setNewTable({ ...newTable, tableNumber: e.target.value })}
          />
          <Input
            label="Seat Capacity"
            type="number"
            min={1}
            max={40}
            required
            value={newTable.capacity}
            onChange={(e) => setNewTable({ ...newTable, capacity: e.target.value })}
          />
          <Button
            type="submit"
            disabled={addTableMut.isPending || floors.length === 0}
            className="w-full py-3 shadow-lg shadow-orange-500/20"
          >
            {addTableMut.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Creating table...
              </>
            ) : (
              <>
                <QrCode className="h-4 w-4" />
                Create table &amp; QR
              </>
            )}
          </Button>
        </form>
      </Modal>

      {/* Merge Tables Modal */}
      <Modal
        open={mergeModal}
        onClose={() => setMergeModal(false)}
        title="Merge Tables"
        placement="top"
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (Number(mergeForm.primaryTableId) === Number(mergeForm.secondaryTableId)) {
              showToast('Please select two different tables to merge', 'error');
              return;
            }
            mergeMut.mutate({
              primaryTableId: Number(mergeForm.primaryTableId),
              secondaryTableId: Number(mergeForm.secondaryTableId),
            });
          }}
          className="space-y-5"
        >
          <div className="flex items-start gap-3 rounded-2xl border border-orange-100 bg-gradient-to-r from-orange-50 via-white to-amber-50 p-4 animate-fade-slide-up">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-md shadow-orange-500/20">
              <Merge className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Make room for a larger party</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Choose a host table, then select the table to join it. The host remains the primary table.
              </p>
            </div>
          </div>

          {allTables.length < 2 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Add at least two tables before you can merge them.
            </div>
          ) : (
            <>
              <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="min-w-0 space-y-2">
                  <Select
                    label="1. Host table"
                    required
                    value={mergeForm.primaryTableId}
                    onChange={(e) => {
                      const nextPrimary = e.target.value;
                      setMergeForm((prev) => ({
                        primaryTableId: nextPrimary,
                        secondaryTableId:
                          String(prev.secondaryTableId) === String(nextPrimary) ? '' : prev.secondaryTableId,
                      }));
                    }}
                    className="bg-white"
                  >
                    <option value="">Choose a host</option>
                    {allTables.map((tb) => (
                      <option key={tb.id} value={tb.id}>
                        Table {tb.tableNumber} ({tb.status})
                      </option>
                    ))}
                  </Select>
                  <div
                    className={`rounded-xl border p-3 transition-all duration-300 ${
                      primaryMergeTable
                        ? 'border-orange-200 bg-orange-50/80 shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Host</p>
                    <p className="mt-1 truncate font-display text-lg font-extrabold text-slate-900">
                      {primaryMergeTable ? `Table ${primaryMergeTable.tableNumber}` : 'Select a table'}
                    </p>
                    {primaryMergeTable && (
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {primaryMergeTable.capacity} seats · {primaryMergeTable.status.toLowerCase()}
                      </p>
                    )}
                  </div>
                </div>

                <span className="mx-auto mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-orange-600 shadow-sm sm:mt-5">
                  <Merge className="h-4 w-4" />
                </span>

                <div className="min-w-0 space-y-2">
                  <Select
                    label="2. Join this table"
                    required
                    value={mergeForm.secondaryTableId}
                    onChange={(e) => setMergeForm({ ...mergeForm, secondaryTableId: e.target.value })}
                    className="bg-white"
                  >
                    <option value="">Choose a table</option>
                    {allTables
                      .filter((tb) => Number(tb.id) !== Number(mergeForm.primaryTableId))
                      .map((tb) => (
                        <option key={tb.id} value={tb.id}>
                          Table {tb.tableNumber} ({tb.status})
                        </option>
                      ))}
                  </Select>
                  <div
                    className={`rounded-xl border p-3 transition-all duration-300 ${
                      secondaryMergeTable
                        ? 'border-violet-200 bg-violet-50/80 shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Joining table</p>
                    <p className="mt-1 truncate font-display text-lg font-extrabold text-slate-900">
                      {secondaryMergeTable ? `Table ${secondaryMergeTable.tableNumber}` : 'Select a table'}
                    </p>
                    {secondaryMergeTable && (
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {secondaryMergeTable.capacity} seats · {secondaryMergeTable.status.toLowerCase()}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {primaryMergeTable && secondaryMergeTable && (
                <div
                  aria-live="polite"
                  className="flex animate-scale-pop items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">Combined seating</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Table {primaryMergeTable.tableNumber} will remain the host
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-center text-white">
                    <p className="font-display text-lg font-extrabold leading-none">{combinedMergeCapacity}</p>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-white/60">Seats</p>
                  </div>
                </div>
              )}
            </>
          )}

          <Button
            type="submit"
            disabled={
              mergeMut.isPending ||
              allTables.length < 2 ||
              !mergeForm.primaryTableId ||
              !mergeForm.secondaryTableId
            }
            className="w-full py-3 shadow-lg shadow-orange-500/20 hover:-translate-y-0.5"
          >
            {mergeMut.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Merging tables...
              </>
            ) : (
              <>
                <Merge className="h-4 w-4" />
                Merge tables
              </>
            )}
          </Button>
        </form>
      </Modal>

      {/* Transfer Order Modal */}
      <Modal
        open={transferModal}
        onClose={() => setTransferModal(false)}
        title="Transfer Table Orders"
        placement="top"
        maxWidth="max-w-xl"
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (Number(transferForm.sourceTableId) === Number(transferForm.targetTableId)) {
              showToast('Source and target tables must be different', 'error');
              return;
            }
            transferMut.mutate({
              sourceTableId: Number(transferForm.sourceTableId),
              targetTableId: Number(transferForm.targetTableId),
            });
          }}
          className="space-y-5"
        >
          <div className="flex items-start gap-3 rounded-2xl border border-sky-100 bg-gradient-to-r from-sky-50 via-white to-indigo-50 p-4 animate-fade-slide-up">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-sky-500 to-indigo-500 text-white shadow-md shadow-sky-500/20">
              <ArrowRightLeft className="h-5 w-5" />
            </span>
            <div>
              <p className="text-sm font-extrabold text-slate-900">Move an order to another table</p>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Pick the table with the order, then choose where the guest will continue dining.
              </p>
            </div>
          </div>

          {allTables.length < 2 ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              Add at least two tables before transferring orders.
            </div>
          ) : (
            <>
              <div className="grid items-start gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="min-w-0 space-y-2">
                  <Select
                    label="1. From this table"
                    required
                    value={transferForm.sourceTableId}
                    onChange={(e) => {
                      const nextSource = e.target.value;
                      setTransferForm((prev) => ({
                        sourceTableId: nextSource,
                        targetTableId:
                          String(prev.targetTableId) === String(nextSource) ? '' : prev.targetTableId,
                      }));
                    }}
                    className="bg-white"
                  >
                    <option value="">Choose source</option>
                    {allTables.map((tb) => (
                      <option key={tb.id} value={tb.id}>
                        Table {tb.tableNumber} ({tb.status})
                      </option>
                    ))}
                  </Select>
                  <div
                    className={`rounded-xl border p-3 transition-all duration-300 ${
                      sourceTransferTable
                        ? 'border-sky-200 bg-sky-50/80 shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Source</p>
                    <p className="mt-1 truncate font-display text-lg font-extrabold text-slate-900">
                      {sourceTransferTable ? `Table ${sourceTransferTable.tableNumber}` : 'Select a table'}
                    </p>
                    {sourceTransferTable && (
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {sourceTransferOrders.length} active orders · {sym}{sourceTransferSubtotal.toLocaleString()}
                      </p>
                    )}
                  </div>
                </div>

                <span className="mx-auto mt-1 flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-sky-600 shadow-sm sm:mt-5">
                  <ArrowRightLeft className="h-4 w-4" />
                </span>

                <div className="min-w-0 space-y-2">
                  <Select
                    label="2. Move orders to"
                    required
                    value={transferForm.targetTableId}
                    onChange={(e) => setTransferForm({ ...transferForm, targetTableId: e.target.value })}
                    className="bg-white"
                  >
                    <option value="">Choose destination</option>
                    {allTables
                      .filter((tb) => Number(tb.id) !== Number(transferForm.sourceTableId))
                      .map((tb) => (
                        <option key={tb.id} value={tb.id}>
                          Table {tb.tableNumber} ({tb.status})
                        </option>
                      ))}
                  </Select>
                  <div
                    className={`rounded-xl border p-3 transition-all duration-300 ${
                      targetTransferTable
                        ? 'border-emerald-200 bg-emerald-50/80 shadow-sm'
                        : 'border-dashed border-slate-200 bg-slate-50/70'
                    }`}
                  >
                    <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Destination</p>
                    <p className="mt-1 truncate font-display text-lg font-extrabold text-slate-900">
                      {targetTransferTable ? `Table ${targetTransferTable.tableNumber}` : 'Select a table'}
                    </p>
                    {targetTransferTable && (
                      <p className="mt-0.5 text-xs font-semibold text-slate-600">
                        {targetTransferOrders.length} active orders · {String(targetTransferTable.status || '').toLowerCase()}
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {sourceTransferTable && targetTransferTable && (
                <div
                  aria-live="polite"
                  className="flex animate-scale-pop items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-extrabold text-slate-900">Transfer summary</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      Table {sourceTransferTable.tableNumber} → Table {targetTransferTable.tableNumber}
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-slate-900 px-3 py-2 text-center text-white">
                    <p className="font-display text-lg font-extrabold leading-none">{sourceTransferOrders.length}</p>
                    <p className="mt-1 text-[9px] uppercase tracking-wider text-white/60">Orders</p>
                  </div>
                </div>
              )}
            </>
          )}

          <Button
            type="submit"
            disabled={
              transferMut.isPending ||
              allTables.length < 2 ||
              !transferForm.sourceTableId ||
              !transferForm.targetTableId
            }
            className="w-full py-3 shadow-lg shadow-orange-500/20 hover:-translate-y-0.5"
          >
            {transferMut.isPending ? (
              <>
                <RefreshCw className="h-4 w-4 animate-spin" />
                Transferring orders...
              </>
            ) : (
              <>
                <ArrowRightLeft className="h-4 w-4" />
                Transfer orders
              </>
            )}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
