import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  ChefHat,
  Clock,
  Flame,
  CheckCircle2,
  Search,
  RefreshCw,
  Volume2,
  VolumeX,
  Check,
  Sparkles,
  Utensils,
  LayoutGrid,
  Columns3,
  ArrowUpDown,
  Layers,
  Plus,
  History,
  X,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader } from '../../components/ui/Primitives';

function formatElapsed(createdAt, nowMs) {
  const secs = Math.max(0, Math.floor((nowMs - new Date(createdAt).getTime()) / 1000));
  const mins = Math.floor(secs / 60);
  if (mins < 60) {
    return {
      text: `${String(mins).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`,
      mins,
    };
  }
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) {
    return { text: `${hrs}h ${mins % 60}m`, mins };
  }
  const days = Math.floor(hrs / 24);
  return { text: `${days}d ${hrs % 24}h`, mins };
}

function playSoftKitchenChime() {
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(1174.66, ctx.currentTime + 0.14);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.36);
  } catch {
    // ignore browser autoplay blocks
  }
}

export function KdsPage() {
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);

  const [stationId, setStationId] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | NEW | PREPARING | READY
  const [channelFilter, setChannelFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [includeServed, setIncludeServed] = useState(false);
  const [viewMode, setViewMode] = useState('grid'); // grid | board
  const [sortOrder, setSortOrder] = useState('FIFO'); // FIFO (oldest first) | NEWEST
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [stationModal, setStationModal] = useState(false);
  const [stationForm, setStationForm] = useState({ code: '', name: '', color: '#ea580c' });
  const soundRef = useRef(false);
  soundRef.current = soundEnabled;

  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const { data: stations = [] } = useQuery({
    queryKey: ['kds-stations', activeBranchId],
    queryFn: async () => (await api.get('/kitchen/stations')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: tickets = [], isLoading, isFetching, refetch } = useQuery({
    queryKey: ['kds-tickets', activeBranchId, stationId, includeServed],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (stationId !== 'ALL') params.set('stationId', String(stationId));
      if (includeServed) params.set('includeServed', 'true');
      const qs = params.toString() ? `?${params.toString()}` : '';
      return (await api.get(`/kitchen/tickets${qs}`)).data.data;
    },
    enabled: Boolean(activeBranchId),
    refetchInterval: 20000,
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => qc.invalidateQueries({ queryKey: ['kds-tickets'] });
    const onNewOrder = () => {
      if (soundRef.current) playSoftKitchenChime();
      refresh();
    };
    socket.on('kds:updated', refresh);
    socket.on('order:created', onNewOrder);
    return () => {
      socket.off('kds:updated', refresh);
      socket.off('order:created', onNewOrder);
    };
  }, [qc]);

  const updateItemMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/kitchen/ticket-items/${id}/status`, { status }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['kds-tickets'] }),
  });

  // Sequential updates avoid concurrent MySQL transaction lock contention on the same ticket/order row
  const bumpTicketMut = useMutation({
    mutationFn: async ({ itemIds, status }) => {
      for (const id of itemIds) {
        await api.patch(`/kitchen/ticket-items/${id}/status`, { status });
      }
    },
    onSuccess: (_res, vars) => {
      qc.invalidateQueries({ queryKey: ['kds-tickets'] });
      showToast(`Updated ${vars.itemIds.length} ticket item(s) to ${vars.status}`, 'success');
    },
  });

  const addStationMut = useMutation({
    mutationFn: (payload) => api.post('/kitchen/stations', payload),
    onSuccess: () => {
      setStationModal(false);
      setStationForm({ code: '', name: '', color: '#ea580c' });
      qc.invalidateQueries({ queryKey: ['kds-stations'] });
      showToast('Kitchen station created!', 'success');
    },
  });

  const statusTone = {
    NEW: 'amber',
    PREPARING: 'orange',
    READY: 'emerald',
    SERVED: 'slate',
  };

  const ticketStats = useMemo(() => {
    let queued = 0;
    let cooking = 0;
    let ready = 0;
    for (const tk of tickets) {
      const statuses = (tk.items || []).map((i) => i.status);
      if (statuses.includes('NEW')) queued += 1;
      if (statuses.includes('PREPARING')) cooking += 1;
      if (statuses.length > 0 && statuses.every((s) => s === 'READY' || s === 'SERVED') && statuses.includes('READY')) {
        ready += 1;
      }
    }
    return { queued, cooking, ready, total: tickets.length };
  }, [tickets]);

  const filteredTickets = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = tickets.filter((tk) => {
      if (channelFilter !== 'ALL' && tk.order?.orderType !== channelFilter) return false;
      if (statusFilter !== 'ALL') {
        const hasStatus = (tk.items || []).some((ti) => ti.status === statusFilter);
        if (!hasStatus) return false;
      }
      if (q) {
        const hay = [
          tk.order?.orderNumber,
          tk.order?.table?.tableNumber ? `t${tk.order.table.tableNumber} table ${tk.order.table.tableNumber}` : '',
          tk.station?.name,
          ...(tk.items || []).map((ti) => ti.orderItem?.itemName || ''),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    return [...list].sort((a, b) => {
      const diff = new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      return sortOrder === 'FIFO' ? diff : -diff;
    });
  }, [tickets, channelFilter, statusFilter, search, sortOrder]);

  const allDayCounts = useMemo(() => {
    const map = new Map();
    for (const tk of filteredTickets) {
      for (const ti of tk.items || []) {
        if (ti.status === 'NEW' || ti.status === 'PREPARING') {
          const name = ti.orderItem?.itemName;
          if (!name) continue;
          map.set(name, (map.get(name) || 0) + Number(ti.orderItem?.quantity || 1));
        }
      }
    }
    return Array.from(map.entries())
      .map(([name, qty]) => ({ name, qty }))
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 10);
  }, [filteredTickets]);

  const hasActiveFilters =
    stationId !== 'ALL' || statusFilter !== 'ALL' || channelFilter !== 'ALL' || search.trim() !== '';

  const resetFilters = () => {
    setStationId('ALL');
    setStatusFilter('ALL');
    setChannelFilter('ALL');
    setSearch('');
  };

  const liveClockStr = new Date(nowMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const renderTicketCard = (tk, idx) => {
    const elapsed = formatElapsed(tk.createdAt, nowMs);
    const stationColor = tk.station?.color || '#ea580c';
    const totalItems = tk.items?.length || 0;
    const doneItems = (tk.items || []).filter((i) => i.status === 'READY' || i.status === 'SERVED').length;
    const pctDone = totalItems > 0 ? Math.round((doneItems / totalItems) * 100) : 0;

    const newIds = (tk.items || []).filter((i) => i.status === 'NEW').map((i) => i.id);
    const prepIds = (tk.items || []).filter((i) => i.status === 'PREPARING').map((i) => i.id);
    const readyIds = (tk.items || []).filter((i) => i.status === 'READY').map((i) => i.id);

    const timerBadgeCls =
      elapsed.mins < 10
        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/30'
        : elapsed.mins < 20
        ? 'bg-amber-500/20 text-amber-200 border-amber-400/30'
        : 'bg-rose-500/25 text-rose-200 border-rose-400/40';

    const canBumpMulti =
      hasPermission('kitchen.update') &&
      (newIds.length > 1 ||
        (newIds.length === 0 && prepIds.length > 1) ||
        (newIds.length === 0 && prepIds.length === 0 && readyIds.length > 1));

    return (
      <Card
        key={tk.id}
        style={{ animationDelay: `${Math.min(idx, 8) * 35}ms` }}
        className="animate-fade-slide-up overflow-hidden border border-slate-200/90 flex flex-col hover:-translate-y-0.5 hover:shadow-xl transition-all"
      >
        <div className="h-1.5 w-full" style={{ backgroundColor: stationColor }} />

        <div className="px-4 py-3 bg-gradient-to-r from-slate-950 via-[#1a1310] to-slate-900 text-white flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-display font-extrabold text-base tracking-tight text-white">
                {tk.order?.orderNumber}
              </span>
              <span className="inline-flex items-center gap-1.5 text-[11px] px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 font-bold text-slate-100">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: stationColor }} />
                {tk.station?.name}
              </span>
            </div>
            <p className="text-[11px] text-orange-200/75 font-semibold mt-0.5 flex items-center gap-1.5">
              <span>{tk.order?.orderType?.replace(/_/g, ' ')}</span>
              {tk.order?.table && (
                <>
                  <span>·</span>
                  <span className="text-amber-300 font-bold">Table {tk.order.table.tableNumber}</span>
                </>
              )}
            </p>
          </div>

          <span
            className={`inline-flex items-center gap-1 text-xs font-extrabold px-2.5 py-1 rounded-xl border tabular-nums shrink-0 ${timerBadgeCls}`}
          >
            <Clock className="w-3.5 h-3.5" />
            {elapsed.text}
          </span>
        </div>

        <div className="h-1 w-full bg-slate-100 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-500 via-amber-500 to-emerald-500 transition-all duration-500"
            style={{ width: `${pctDone}%` }}
          />
        </div>

        {tk.order?.notes && (
          <div className="px-4 py-2 bg-amber-50/90 border-b border-amber-200/80 text-xs text-amber-900 font-bold flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span>Note: {tk.order.notes}</span>
          </div>
        )}

        <div className="p-4 flex-1 divide-y divide-slate-100 space-y-2.5">
          {tk.items.map((ti) => (
            <div key={ti.id} className="pt-2.5 first:pt-0 flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="font-bold text-slate-900 text-sm flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded-md bg-orange-50 text-brand-700 font-extrabold text-xs tabular-nums shrink-0">
                    {ti.orderItem?.quantity}×
                  </span>
                  <span className="truncate">{ti.orderItem?.itemName}</span>
                </p>
                {ti.orderItem?.variantName && (
                  <p className="text-[11px] text-slate-500 mt-0.5 ml-7">{ti.orderItem.variantName}</p>
                )}
                {ti.orderItem?.spicePreference && (
                  <p className="text-[11px] text-rose-600 font-bold mt-0.5 ml-7">
                    🌶️ Spice: {ti.orderItem.spicePreference}
                  </p>
                )}
                {ti.orderItem?.addons?.length > 0 && (
                  <p className="text-[11px] text-sky-700 font-semibold mt-0.5 ml-7">
                    + {ti.orderItem.addons.map((a) => a.addonName).join(', ')}
                  </p>
                )}
                {ti.orderItem?.notes && (
                  <p className="text-[11px] text-amber-700 font-semibold mt-0.5 ml-7">
                    📝 {ti.orderItem.notes}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <Badge tone={statusTone[ti.status] || 'slate'}>{ti.status}</Badge>
                {hasPermission('kitchen.update') && (
                  <>
                    {ti.status === 'NEW' && (
                      <Button
                        size="sm"
                        disabled={updateItemMut.isPending}
                        onClick={() => updateItemMut.mutate({ id: ti.id, status: 'PREPARING' })}
                      >
                        <Flame className="w-3.5 h-3.5" /> {t('kds.startCooking')}
                      </Button>
                    )}
                    {ti.status === 'PREPARING' && (
                      <Button
                        size="sm"
                        variant="success"
                        disabled={updateItemMut.isPending}
                        onClick={() => updateItemMut.mutate({ id: ti.id, status: 'READY' })}
                      >
                        {t('kds.markReady')}
                      </Button>
                    )}
                    {ti.status === 'READY' && (
                      <Button
                        size="sm"
                        variant="secondary"
                        disabled={updateItemMut.isPending}
                        onClick={() => updateItemMut.mutate({ id: ti.id, status: 'SERVED' })}
                      >
                        {t('kds.markServed')}
                      </Button>
                    )}
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="px-4 py-2.5 bg-slate-50/80 border-t border-slate-100 flex items-center justify-between gap-2 min-h-[42px]">
          <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1.5 tabular-nums">
            <Utensils className="w-3.5 h-3.5 text-slate-400" />
            {doneItems}/{totalItems} ready ({pctDone}%)
          </span>

          {canBumpMulti ? (
            <div className="flex items-center gap-1.5">
              {newIds.length > 1 && (
                <Button
                  size="sm"
                  disabled={bumpTicketMut.isPending}
                  onClick={() => bumpTicketMut.mutate({ itemIds: newIds, status: 'PREPARING' })}
                >
                  <Flame className="w-3.5 h-3.5" /> Start All ({newIds.length})
                </Button>
              )}
              {newIds.length === 0 && prepIds.length > 1 && (
                <Button
                  size="sm"
                  variant="success"
                  disabled={bumpTicketMut.isPending}
                  onClick={() => bumpTicketMut.mutate({ itemIds: prepIds, status: 'READY' })}
                >
                  <Check className="w-3.5 h-3.5" /> Ready All ({prepIds.length})
                </Button>
              )}
              {newIds.length === 0 && prepIds.length === 0 && readyIds.length > 1 && (
                <Button
                  size="sm"
                  variant="secondary"
                  disabled={bumpTicketMut.isPending}
                  onClick={() => bumpTicketMut.mutate({ itemIds: readyIds, status: 'SERVED' })}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Bump All ({readyIds.length})
                </Button>
              )}
            </div>
          ) : (
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
              {doneItems === totalItems && totalItems > 0 && readyIds.length === 0
                ? 'Served Complete'
                : readyIds.length === totalItems && totalItems > 0
                ? 'Ready for Pickup'
                : prepIds.length > 0
                ? 'Cooking in Station'
                : 'Awaiting Fire'}
            </span>
          )}
        </div>
      </Card>
    );
  };

  const boardColumns = [
    {
      id: 'NEW',
      title: 'Queued / New',
      dot: 'bg-amber-500',
      items: filteredTickets.filter((tk) => (tk.items || []).some((i) => i.status === 'NEW')),
    },
    {
      id: 'PREPARING',
      title: 'Cooking Now',
      dot: 'bg-brand-500',
      items: filteredTickets.filter(
        (tk) =>
          !(tk.items || []).some((i) => i.status === 'NEW') &&
          (tk.items || []).some((i) => i.status === 'PREPARING')
      ),
    },
    {
      id: 'READY',
      title: 'Ready to Serve',
      dot: 'bg-emerald-500',
      items: filteredTickets.filter(
        (tk) =>
          (tk.items || []).length > 0 &&
          (tk.items || []).every((i) => i.status === 'READY' || i.status === 'SERVED') &&
          (tk.items || []).some((i) => i.status === 'READY')
      ),
    },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        icon={ChefHat}
        accent="from-amber-500 to-rose-600"
        title={`${t('nav.kds')} — ${activeTenant?.name || ''}`}
        subtitle="Real-time station routing. Orders turn READY automatically when all station items finish."
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-500/20 border border-orange-400/30 text-[10px] font-extrabold text-amber-200">
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />
            {tickets.length} ACTIVE KOT
          </span>
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-xs font-extrabold text-amber-200 tabular-nums">
              <Clock className="w-3.5 h-3.5" />
              {liveClockStr}
            </span>
            <Button
              variant="glass"
              size="sm"
              onClick={() => setViewMode((v) => (v === 'grid' ? 'board' : 'grid'))}
            >
              {viewMode === 'grid' ? <Columns3 className="w-3.5 h-3.5 text-amber-300" /> : <LayoutGrid className="w-3.5 h-3.5 text-amber-300" />}
              {viewMode === 'grid' ? 'Board View' : 'Grid View'}
            </Button>
            <Button
              variant="glass"
              size="sm"
              onClick={() => setIncludeServed((v) => !v)}
            >
              <History className={`w-3.5 h-3.5 ${includeServed ? 'text-emerald-300' : 'text-slate-300'}`} />
              {includeServed ? 'Served Shown' : 'Show Served'}
            </Button>
            <Button
              variant="glass"
              size="sm"
              onClick={() => setSoundEnabled((v) => !v)}
              title="Toggle kitchen bell chime on new orders"
            >
              {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-300" />}
              {soundEnabled ? 'Bell On' : 'Bell Off'}
            </Button>
            {hasPermission('kitchen.config') && (
              <Button variant="glass" size="sm" onClick={() => setStationModal(true)}>
                <Plus className="w-3.5 h-3.5 text-amber-300" /> Station
              </Button>
            )}
            <Button variant="glass" size="sm" onClick={() => refetch()} disabled={isFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? 'animate-spin' : ''}`} />
              Sync
            </Button>
          </div>
        }
      />

      {/* Station Status KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        {[
          { key: 'ALL', label: 'All Active KOTs', count: ticketStats.total, tone: 'bg-white border-slate-200 text-slate-900', pill: 'bg-slate-900 text-white' },
          { key: 'NEW', label: 'Queued (New)', count: ticketStats.queued, tone: 'bg-amber-50/70 border-amber-200 text-amber-900', pill: 'bg-amber-500 text-white' },
          { key: 'PREPARING', label: 'Cooking Now', count: ticketStats.cooking, tone: 'bg-orange-50/80 border-orange-200 text-brand-900', pill: 'bg-brand-600 text-white' },
          { key: 'READY', label: 'Ready to Serve', count: ticketStats.ready, tone: 'bg-emerald-50/70 border-emerald-200 text-emerald-900', pill: 'bg-emerald-600 text-white' },
        ].map((box, idx) => {
          const isSel = statusFilter === box.key;
          return (
            <button
              key={box.key}
              type="button"
              onClick={() => setStatusFilter(box.key)}
              style={{ animationDelay: `${idx * 45}ms` }}
              className={`animate-fade-slide-up text-left p-4 rounded-2xl border transition-all hover:-translate-y-0.5 flex items-center justify-between gap-3 ${box.tone} ${
                isSel ? 'ring-2 ring-brand-500 shadow-md' : 'shadow-sm'
              }`}
            >
              <div>
                <p className="text-[11px] font-extrabold uppercase tracking-wider opacity-75">{box.label}</p>
                <p className="font-display text-2xl font-extrabold mt-0.5 tabular-nums">{box.count}</p>
              </div>
              <span className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold ${box.pill}`}>
                {isSel ? 'Active' : 'Filter'}
              </span>
            </button>
          );
        })}
      </div>

      {/* All-Day Dish Prep Queue Summary Strip */}
      {allDayCounts.length > 0 && (
        <div className="animate-fade-slide-up rounded-2xl bg-gradient-to-r from-slate-950 via-[#1f130d] to-slate-900 text-white px-4 py-3 flex items-center gap-3 overflow-x-auto no-scrollbar shadow-md">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-300 shrink-0">
            <Layers className="w-3.5 h-3.5" /> All-Day Prep:
          </span>
          <div className="flex items-center gap-2">
            {allDayCounts.map((dc) => (
              <button
                key={dc.name}
                type="button"
                onClick={() => setSearch((prev) => (prev === dc.name ? '' : dc.name))}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border whitespace-nowrap transition-all ${
                  search === dc.name
                    ? 'bg-brand-500 border-brand-400 text-white'
                    : 'bg-white/10 border-white/15 text-slate-100 hover:bg-white/20'
                }`}
              >
                <span className="font-extrabold text-amber-300 tabular-nums">{dc.qty}×</span>
                <span>{dc.name}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Station Filter Pills + Search, Channel & Sort */}
      <Card className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex gap-1.5 overflow-x-auto pb-1 lg:pb-0 no-scrollbar">
          <button
            type="button"
            onClick={() => setStationId('ALL')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border whitespace-nowrap transition-all ${
              stationId === 'ALL'
                ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white border-transparent shadow-sm'
                : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
            }`}
          >
            {t('kds.allStations')}
          </button>
          {stations.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStationId(st.id)}
              className={`px-3.5 py-2 rounded-xl text-xs font-extrabold border flex items-center gap-2 whitespace-nowrap transition-all ${
                stationId === st.id
                  ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: st.color }} />
              {st.name}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-52">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order #, table, dish..."
              className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-4 focus:ring-brand-500/12 focus:border-brand-500 transition-all"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear KDS search"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
          <select
            value={channelFilter}
            onChange={(e) => setChannelFilter(e.target.value)}
            className="px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50/70 text-slate-700 focus:outline-none focus:border-brand-500"
          >
            <option value="ALL">All Channels</option>
            <option value="QR_ORDER">QR Table</option>
            <option value="DINE_IN">Dine-In</option>
            <option value="TAKEAWAY">Takeaway</option>
            <option value="DELIVERY">Delivery</option>
          </select>
          <button
            type="button"
            onClick={() => setSortOrder((s) => (s === 'FIFO' ? 'NEWEST' : 'FIFO'))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <ArrowUpDown className="w-3.5 h-3.5 text-brand-600" />
            {sortOrder === 'FIFO' ? 'Oldest First' : 'Newest First'}
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-extrabold rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 transition-colors"
            >
              Reset
            </button>
          )}
        </div>
      </Card>

      {/* Tickets Area */}
      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <div key={n} className="h-56 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : filteredTickets.length === 0 ? (
        <Card className="p-14 text-center text-slate-400 animate-scale-pop">
          <div className="w-16 h-16 rounded-full bg-emerald-50 text-emerald-500 flex items-center justify-center mx-auto mb-3">
            <CheckCircle2 className="w-9 h-9" />
          </div>
          <p className="font-display text-lg font-extrabold text-slate-800">
            {tickets.length === 0 ? 'All caught up!' : 'No matching kitchen tickets'}
          </p>
          <p className="text-sm text-slate-500 mt-1">
            {tickets.length === 0
              ? 'No pending kitchen tickets right now.'
              : 'Clear or adjust your station/status filters to see all active KOTs.'}
          </p>
          {hasActiveFilters && (
            <Button size="sm" variant="outline" className="mt-4" onClick={resetFilters}>
              Reset All Filters
            </Button>
          )}
        </Card>
      ) : viewMode === 'board' ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-start">
          {boardColumns.map((col) => (
            <div key={col.id} className="rounded-3xl bg-slate-100/80 border border-slate-200/80 p-3.5 space-y-3">
              <div className="flex items-center justify-between px-2 py-1">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${col.dot}`} />
                  <h3 className="font-display font-extrabold text-sm text-slate-900">{col.title}</h3>
                </div>
                <Badge tone="slate">{col.items.length}</Badge>
              </div>
              {col.items.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-400 rounded-2xl border border-dashed border-slate-300 bg-white/50">
                  No tickets in {col.title}
                </div>
              ) : (
                <div className="space-y-3">{col.items.map((tk, i) => renderTicketCard(tk, i))}</div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredTickets.map((tk, idx) => renderTicketCard(tk, idx))}
        </div>
      )}

      {/* Add Kitchen Station Modal */}
      <Modal open={stationModal} onClose={() => setStationModal(false)} title="Add Kitchen Prep Station">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            addStationMut.mutate(stationForm);
          }}
          className="space-y-4"
        >
          <Input
            label="Station Code (e.g. GRILL, DESSERT)"
            required
            value={stationForm.code}
            onChange={(e) => setStationForm({ ...stationForm, code: e.target.value })}
          />
          <Input
            label="Station Display Name"
            required
            placeholder="e.g. Tandoor & Grill"
            value={stationForm.name}
            onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })}
          />
          <div className="space-y-1.5">
            <label className="block text-xs font-bold text-slate-700">Accent Color</label>
            <div className="flex items-center gap-2">
              {['#ea580c', '#d97706', '#059669', '#0284c7', '#7c3aed', '#e11d48'].map((clr) => (
                <button
                  key={clr}
                  type="button"
                  onClick={() => setStationForm({ ...stationForm, color: clr })}
                  className={`w-8 h-8 rounded-xl border-2 transition-transform ${
                    stationForm.color === clr ? 'scale-110 border-slate-900 ring-2 ring-slate-300' : 'border-white'
                  }`}
                  style={{ backgroundColor: clr }}
                />
              ))}
            </div>
          </div>
          <Button type="submit" disabled={addStationMut.isPending} className="w-full">
            {addStationMut.isPending ? 'Creating Station...' : 'Create Kitchen Station'}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
