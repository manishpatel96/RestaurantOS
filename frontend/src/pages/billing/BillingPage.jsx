import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Receipt,
  CreditCard,
  Split,
  Printer,
  RotateCcw,
  Plus,
  Wallet,
  Clock,
  CheckCircle2,
  Search,
  RefreshCw,
  Download,
  BellRing,
  Banknote,
  Smartphone,
  ShieldCheck,
  Tag,
  Sparkles,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select, StatCard } from '../../components/ui/Primitives';
import { resolveAssetUrl } from '../../utils/brandingTheme';

const PAYMENT_METHODS = [
  { id: 'UPI', label: 'UPI / QR', icon: Smartphone },
  { id: 'CASH', label: 'Cash', icon: Banknote },
  { id: 'CARD', label: 'Card', icon: CreditCard },
  { id: 'RAZORPAY', label: 'Razorpay', icon: ShieldCheck },
  { id: 'WALLET', label: 'Wallet', icon: Wallet },
];

const REFUND_REASONS = [
  'Order item cancelled / unavailable',
  'Customer billed twice',
  'Quality issue / Kitchen delay',
  'Wrong payment method applied',
];

export function BillingPage() {
  const qc = useQueryClient();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [genModal, setGenModal] = useState(false);
  const [payModal, setPayModal] = useState(null);
  const [splitModal, setSplitModal] = useState(null);
  const [invoiceModal, setInvoiceModal] = useState(null);
  const [refundModal, setRefundModal] = useState(null);

  const [billForm, setBillForm] = useState({
    orderId: '',
    discountCode: '',
    manualDiscountAmount: '',
    serviceChargePercent: 0,
  });
  const [payForm, setPayForm] = useState({ method: 'UPI', amount: 0, referenceNo: '', billSplitId: '' });
  const [splitMode, setSplitMode] = useState('AMOUNT');
  const [splitCount, setSplitCount] = useState(2);
  const [itemAssign, setItemAssign] = useState({});
  const [refundForm, setRefundForm] = useState({ paymentId: '', amount: '', reason: '' });

  const {
    data: bills = [],
    isLoading: billsLoading,
    isFetching: billsFetching,
    refetch: refetchBills,
  } = useQuery({
    queryKey: ['bills', activeBranchId],
    queryFn: async () => (await api.get('/billing/bills')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: orders = [], refetch: refetchOrders } = useQuery({
    queryKey: ['orders-unbilled', activeBranchId],
    queryFn: async () => (await api.get('/orders?limit=50')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: serviceRequests = [], refetch: refetchServiceRequests } = useQuery({
    queryKey: ['billing-service-requests', activeBranchId],
    queryFn: async () => (await api.get('/tables/service-requests')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const { data: discounts = [] } = useQuery({
    queryKey: ['billing-discounts-list', activeTenant?.restaurantId],
    queryFn: async () => (await api.get('/billing/discounts')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['orders-unbilled'] });
    };
    const refreshService = () => qc.invalidateQueries({ queryKey: ['billing-service-requests'] });
    socket.on('billing:updated', refresh);
    socket.on('service:created', refreshService);
    socket.on('service:updated', refreshService);
    return () => {
      socket.off('billing:updated', refresh);
      socket.off('service:created', refreshService);
      socket.off('service:updated', refreshService);
    };
  }, [qc]);

  const billRequests = serviceRequests.filter((sr) => sr.requestType === 'REQUEST_BILL');

  const unbilledOrders = useMemo(
    () => orders.filter((o) => o.status !== 'CANCELLED' && (!o.bills || o.bills.length === 0)),
    [orders]
  );

  const resolveServiceMut = useMutation({
    mutationFn: ({ id, status }) => api.patch(`/tables/service-requests/${id}`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['billing-service-requests'] });
      showToast('Bill request marked resolved', 'success');
    },
  });

  const createBillMut = useMutation({
    mutationFn: (payload) => api.post('/billing/bills', payload),
    onSuccess: (res) => {
      setGenModal(false);
      setBillForm({ orderId: '', discountCode: '', manualDiscountAmount: '', serviceChargePercent: 0 });
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['orders-unbilled'] });
      const created = res?.data?.data;
      showToast(`Invoice ${created?.billNumber || ''} generated!`, 'success');
    },
  });

  const payMut = useMutation({
    mutationFn: ({ billId, payload }) => api.post(`/billing/bills/${billId}/payments`, payload),
    onSuccess: (res) => {
      setPayModal(null);
      qc.invalidateQueries({ queryKey: ['bills'] });
      qc.invalidateQueries({ queryKey: ['floors'] });
      const updated = res?.data?.data?.bill;
      showToast(
        updated?.status === 'PAID'
          ? `Invoice ${updated.billNumber} fully paid!`
          : 'Partial payment recorded!',
        'success'
      );
    },
  });

  const splitMut = useMutation({
    mutationFn: ({ billId, payload }) => api.post(`/billing/bills/${billId}/split`, payload),
    onSuccess: () => {
      setSplitModal(null);
      qc.invalidateQueries({ queryKey: ['bills'] });
      showToast('Bill split created!', 'success');
    },
  });

  const refundMut = useMutation({
    mutationFn: (payload) => api.post('/billing/refunds', payload),
    onSuccess: () => {
      setRefundModal(null);
      setRefundForm({ paymentId: '', amount: '', reason: '' });
      qc.invalidateQueries({ queryKey: ['bills'] });
      showToast('Refund processed successfully!', 'success');
    },
  });

  const openSplit = (bill) => {
    setSplitMode('AMOUNT');
    setSplitCount(2);
    const initAssign = {};
    (bill.items || []).forEach((bi, i) => {
      initAssign[bi.id] = i % 2;
    });
    setItemAssign(initAssign);
    setSplitModal(bill);
  };

  const openRefund = (bill) => {
    const activePayment =
      bill.payments?.find((p) => p.status !== 'REFUNDED') || bill.payments?.[0];
    if (!activePayment) return;
    setRefundForm({
      paymentId: activePayment.id,
      amount: Number(activePayment.amount),
      reason: '',
    });
    setRefundModal(bill);
  };

  const refreshAll = () => {
    refetchBills();
    refetchOrders();
    refetchServiceRequests();
  };

  // Metrics
  const stats = useMemo(() => {
    let collected = 0;
    let pending = 0;
    let gst = 0;
    let paidCount = 0;
    let unpaidCount = 0;
    let splitCountBills = 0;
    let refundedCount = 0;

    for (const b of bills) {
      if (b.status !== 'REFUNDED') {
        collected += Number(b.paidAmount || 0);
        gst += Number(b.taxTotal || 0);
      }
      if (b.status === 'PAID') paidCount += 1;
      else if (b.status === 'OPEN' || b.status === 'PARTIAL') {
        unpaidCount += 1;
        pending += Math.max(0, Number(b.grandTotal || 0) - Number(b.paidAmount || 0));
      } else if (b.status === 'REFUNDED') refundedCount += 1;
      if (b.splits?.length > 0) splitCountBills += 1;
    }
    return { collected, pending, gst, paidCount, unpaidCount, splitCountBills, refundedCount };
  }, [bills]);

  const statusCounts = useMemo(() => {
    const counts = { ALL: bills.length, OPEN: 0, PARTIAL: 0, PAID: 0, REFUNDED: 0 };
    for (const b of bills) {
      if (counts[b.status] !== undefined) counts[b.status] += 1;
    }
    return counts;
  }, [bills]);

  const filteredBills = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bills.filter((b) => {
      if (statusFilter !== 'ALL' && b.status !== statusFilter) return false;
      if (!q) return true;
      return [
        b.billNumber,
        b.order?.orderNumber,
        b.order?.table?.tableNumber,
        b.order?.customer?.name,
        b.order?.customer?.phone,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase()
        .includes(q);
    });
  }, [bills, statusFilter, searchQuery]);

  const selectedUnbilledOrder = useMemo(
    () => unbilledOrders.find((o) => Number(o.id) === Number(billForm.orderId)),
    [unbilledOrders, billForm.orderId]
  );

  // Item split breakdown live preview
  const itemSplitSummary = useMemo(() => {
    if (!splitModal || splitMode !== 'ITEM') return [];
    const totalSub = Number(splitModal.subtotal || 0);
    const grand = Number(splitModal.grandTotal || 0);
    return Array.from({ length: splitCount }, (_, gIdx) => {
      const items = (splitModal.items || []).filter(
        (bi) => Math.min(itemAssign[bi.id] ?? 0, splitCount - 1) === gIdx
      );
      const sub = items.reduce((s, it) => s + Number(it.totalPrice || 0), 0);
      const estShare = totalSub > 0 ? (grand * (sub / totalSub)).toFixed(2) : '0.00';
      return { label: `Guest ${gIdx + 1}`, itemCount: items.length, estShare };
    });
  }, [splitModal, splitMode, splitCount, itemAssign]);

  const exportCsv = () => {
    const rows = [
      ['Invoice #', 'Order #', 'Table', 'Status', 'Subtotal', 'Discount', 'GST', 'Grand Total', 'Paid'],
      ...filteredBills.map((b) => [
        b.billNumber,
        b.order?.orderNumber || '',
        b.order?.table?.tableNumber || '',
        b.status,
        Number(b.subtotal || 0).toFixed(2),
        Number(b.discountTotal || 0).toFixed(2),
        Number(b.taxTotal || 0).toFixed(2),
        Number(b.grandTotal || 0).toFixed(2),
        Number(b.paidAmount || 0).toFixed(2),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `invoices-${statusFilter.toLowerCase()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Invoices CSV downloaded!', 'success');
  };

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={Receipt}
        accent="from-emerald-500 to-teal-600"
        title="GST Billing, Split Bills & Payments"
        subtitle="Cash, UPI, Card, Razorpay verification, split by amount or item, partial payments & refunds"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-extrabold text-emerald-200 tabular-nums">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${billsFetching ? 'animate-ping' : ''}`} />
            {bills.length} INVOICES · {unbilledOrders.length} UNBILLED
          </span>
        }
        actions={
          <>
            <Button variant="glass" size="sm" onClick={exportCsv} disabled={filteredBills.length === 0}>
              <Download className="w-3.5 h-3.5" /> Export CSV
            </Button>
            <Button variant="glass" size="sm" onClick={refreshAll} disabled={billsFetching}>
              <RefreshCw className={`w-3.5 h-3.5 ${billsFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            {hasPermission('billing.create') && (
              <Button
                size="sm"
                onClick={() => {
                  setBillForm({
                    orderId: unbilledOrders[0]?.id || '',
                    discountCode: '',
                    manualDiscountAmount: '',
                    serviceChargePercent: 0,
                  });
                  setGenModal(true);
                }}
              >
                <Plus className="w-4 h-4" /> Generate Bill
                {unbilledOrders.length > 0 && (
                  <span className="px-1.5 py-0.5 rounded-full bg-white/20 text-[10px] font-extrabold tabular-nums">
                    {unbilledOrders.length}
                  </span>
                )}
              </Button>
            )}
          </>
        }
      />

      {/* Executive Billing KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Collected Revenue"
          value={`${sym}${stats.collected.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          subtitle={`${stats.paidCount} settled invoices`}
          icon={Wallet}
          tone="emerald"
        />
        <StatCard
          title="Balance Pending"
          value={`${sym}${stats.pending.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          subtitle={`${stats.unpaidCount} open / partial bills`}
          icon={Clock}
          tone="orange"
        />
        <StatCard
          title="GST Billed"
          value={`${sym}${stats.gst.toLocaleString(undefined, { maximumFractionDigits: 2 })}`}
          subtitle={`${unbilledOrders.length} orders awaiting bill`}
          icon={Receipt}
          tone="sky"
        />
        <StatCard
          title="Splits & Refunds"
          value={`${stats.splitCountBills} Splits`}
          subtitle={`${stats.refundedCount} refunded invoices`}
          icon={Split}
          tone="violet"
        />
      </div>

      {/* Live Table Bill Requests Queue */}
      {billRequests.length > 0 && (
        <Card className="p-5 bg-gradient-to-r from-emerald-50/90 via-teal-50/60 to-white border-emerald-200/80 animate-fade-slide-up">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <BellRing className="w-4 h-4 animate-pulse" />
              </span>
              <div>
                <h2 className="font-display font-extrabold text-emerald-950 text-sm">
                  Live Table Bill Requests ({billRequests.length})
                </h2>
                <p className="text-[11px] text-emerald-700">
                  Guests waiting for invoice generation from QR Menu
                </p>
              </div>
            </div>
            <Badge tone="emerald">REAL-TIME QUEUE</Badge>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {billRequests.map((sr) => {
              const tableOrder = unbilledOrders.find((o) => Number(o.tableId) === Number(sr.tableId));
              const openTableBill = bills.find(
                (b) =>
                  b.status !== 'PAID' &&
                  b.status !== 'REFUNDED' &&
                  Number(b.order?.table?.id ?? b.order?.tableId) === Number(sr.tableId)
              );
              return (
                <div
                  key={sr.id}
                  className="bg-white p-3.5 rounded-2xl border border-emerald-200/90 shadow-sm flex items-center justify-between gap-3 hover:border-emerald-300 transition-all"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <Badge tone="emerald">Table {sr.table?.tableNumber || sr.tableId}</Badge>
                      {sr.createdAt && (
                        <span className="text-[10px] font-semibold text-slate-400">
                          {new Date(sr.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800 truncate">
                      {sr.message || 'Requested check at table'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {tableOrder && hasPermission('billing.create') && (
                      <Button
                        size="sm"
                        onClick={() => {
                          setBillForm({
                            orderId: tableOrder.id,
                            discountCode: '',
                            manualDiscountAmount: '',
                            serviceChargePercent: 0,
                          });
                          setGenModal(true);
                        }}
                      >
                        Generate
                      </Button>
                    )}
                    {!tableOrder && openTableBill && hasPermission('payment.collect') && (
                      <Button
                        size="sm"
                        variant="success"
                        onClick={() => {
                          const rem = Math.max(
                            0,
                            Number(openTableBill.grandTotal) - Number(openTableBill.paidAmount)
                          );
                          setPayForm({ method: 'UPI', amount: rem, referenceNo: '', billSplitId: '' });
                          setPayModal(openTableBill);
                        }}
                      >
                        Collect Pay
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={resolveServiceMut.isPending}
                      onClick={() => resolveServiceMut.mutate({ id: sr.id, status: 'RESOLVED' })}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Done
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Filter & Search Bar + Invoice Ledger */}
      <Card className="overflow-hidden animate-fade-slide-up">
        <div className="p-4 sm:px-6 border-b border-slate-100 bg-slate-50/60 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-2xl bg-white border border-slate-200/80 shadow-sm">
            {[
              { id: 'ALL', label: `All (${statusCounts.ALL})` },
              { id: 'OPEN', label: `Open (${statusCounts.OPEN})` },
              { id: 'PARTIAL', label: `Partial (${statusCounts.PARTIAL})` },
              { id: 'PAID', label: `Paid (${statusCounts.PAID})` },
              { id: 'REFUNDED', label: `Refunded (${statusCounts.REFUNDED})` },
            ].map((st) => {
              const active = statusFilter === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setStatusFilter(st.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all ${
                    active
                      ? 'bg-slate-900 text-white shadow-sm'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  {st.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full lg:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search invoice #, order #, table, guest..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-brand-500"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3 text-left font-extrabold">Invoice #</th>
                <th className="px-5 py-3 text-left font-extrabold">Order / Guest</th>
                <th className="px-5 py-3 text-right font-extrabold">Subtotal / GST</th>
                <th className="px-5 py-3 text-right font-extrabold">Grand Total</th>
                <th className="px-5 py-3 text-right font-extrabold">Paid</th>
                <th className="px-5 py-3 text-left font-extrabold">Status</th>
                <th className="px-6 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {billsLoading &&
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-6 py-4 h-16 animate-pulse bg-slate-50/70" />
                  </tr>
                ))}

              {!billsLoading &&
                filteredBills.map((b) => {
                  const remaining = Math.max(0, Number(b.grandTotal) - Number(b.paidAmount));
                  const statusTone =
                    b.status === 'PAID'
                      ? 'emerald'
                      : b.status === 'PARTIAL'
                      ? 'amber'
                      : b.status === 'REFUNDED'
                      ? 'rose'
                      : 'sky';
                  const paidPct =
                    Number(b.grandTotal) > 0
                      ? Math.min(100, Math.round((Number(b.paidAmount) / Number(b.grandTotal)) * 100))
                      : 0;
                  const refundablePayment =
                    b.payments?.find((p) => p.status !== 'REFUNDED') || b.payments?.[0];

                  return (
                    <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="px-6 py-3.5">
                        <p className="font-display font-extrabold text-slate-900">{b.billNumber}</p>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] text-slate-400">
                            {new Date(b.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                          {b.splits?.length > 0 && (
                            <Badge tone="orange" className="text-[10px] px-2 py-0">
                              {b.splits.length} splits
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 text-xs">
                        <p className="font-bold text-slate-800">
                          {b.order?.orderNumber}
                          {b.order?.table ? ` · Table ${b.order.table.tableNumber}` : ''}
                        </p>
                        {b.order?.customer?.name && (
                          <p className="text-[11px] text-slate-500">{b.order.customer.name}</p>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right text-xs text-slate-500 tabular-nums">
                        <div>
                          {sym}
                          {Number(b.subtotal).toFixed(2)} + {sym}
                          {Number(b.taxTotal).toFixed(2)} tax
                        </div>
                        {Number(b.discountTotal) > 0 && (
                          <span className="text-[10px] font-semibold text-emerald-700">
                            -{sym}
                            {Number(b.discountTotal).toFixed(2)} disc
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-display font-extrabold text-slate-900 tabular-nums">
                        {sym}
                        {Number(b.grandTotal).toFixed(2)}
                      </td>
                      <td className="px-5 py-3.5 text-right tabular-nums">
                        <p className="font-bold text-emerald-700 text-xs">
                          {sym}
                          {Number(b.paidAmount).toFixed(2)}
                        </p>
                        {b.status === 'PARTIAL' && (
                          <div className="w-16 ml-auto h-1.5 rounded-full bg-slate-100 mt-1 overflow-hidden">
                            <div className="h-full bg-amber-500 rounded-full" style={{ width: `${paidPct}%` }} />
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex flex-col items-start gap-1">
                          <Badge tone={statusTone}>{b.status}</Badge>
                          {b.payments?.length > 0 && (
                            <span className="text-[10px] font-bold text-slate-400">
                              {[...new Set(b.payments.map((p) => p.method))].join(' / ')}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {b.status !== 'PAID' && b.status !== 'REFUNDED' && hasPermission('payment.collect') && (
                            <Button
                              size="sm"
                              onClick={() => {
                                setPayForm({ method: 'UPI', amount: remaining, referenceNo: '', billSplitId: '' });
                                setPayModal(b);
                              }}
                            >
                              <CreditCard className="w-3.5 h-3.5" /> Pay
                            </Button>
                          )}
                          {b.status === 'OPEN' && hasPermission('billing.create') && (
                            <Button size="sm" variant="outline" onClick={() => openSplit(b)}>
                              <Split className="w-3.5 h-3.5" /> Split
                            </Button>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            title="View & Print Tax Invoice"
                            onClick={() => setInvoiceModal(b)}
                          >
                            <Printer className="w-3.5 h-3.5" />
                          </Button>
                          {b.status === 'PAID' && hasPermission('payment.refund') && refundablePayment && (
                            <Button
                              size="sm"
                              variant="ghost"
                              title="Process Refund"
                              onClick={() => openRefund(b)}
                            >
                              <RotateCcw className="w-3.5 h-3.5 text-rose-600" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}

              {!billsLoading && filteredBills.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-xs text-slate-400">
                    No invoices match the current filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Generate Bill Modal */}
      <Modal open={genModal} onClose={() => setGenModal(false)} title="Generate GST Bill">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            createBillMut.mutate({
              orderId: Number(billForm.orderId),
              discountCode: billForm.discountCode?.trim() || null,
              manualDiscountAmount: Number(billForm.manualDiscountAmount || 0),
              serviceChargePercent: Number(billForm.serviceChargePercent || 0),
            });
          }}
          className="space-y-4"
        >
          <Select
            label="Select Unbilled Order"
            required
            value={billForm.orderId}
            onChange={(e) => setBillForm({ ...billForm, orderId: e.target.value })}
          >
            <option value="">-- Choose Order --</option>
            {unbilledOrders.map((o) => (
              <option key={o.id} value={o.id}>
                {o.orderNumber} ({o.orderType}
                {o.table?.tableNumber ? ` · T-${o.table.tableNumber}` : ''}) — {sym}
                {Number(o.subtotal).toFixed(2)}
              </option>
            ))}
          </Select>

          {unbilledOrders.length === 0 && (
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
              All non-cancelled orders currently have an invoice generated.
            </div>
          )}

          {discounts.filter((d) => d.isActive !== false).length > 0 && (
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                <Tag className="w-3.5 h-3.5 text-brand-500" /> Quick Promo Codes
              </label>
              <div className="flex flex-wrap gap-1.5">
                {discounts
                  .filter((d) => d.isActive !== false)
                  .map((d) => {
                    const active = billForm.discountCode?.toUpperCase() === d.code;
                    return (
                      <button
                        key={d.id}
                        type="button"
                        onClick={() =>
                          setBillForm({ ...billForm, discountCode: active ? '' : d.code })
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        {d.code} · {d.type === 'PERCENTAGE' ? `${d.value}%` : `${sym}${d.value}`}
                      </button>
                    );
                  })}
              </div>
            </div>
          )}

          <Input
            label="Coupon Code (optional)"
            placeholder="e.g. WELCOME10"
            value={billForm.discountCode}
            onChange={(e) => setBillForm({ ...billForm, discountCode: e.target.value.toUpperCase() })}
          />

          <div className="grid grid-cols-2 gap-3">
            <Input
              label={`Manual Discount (${sym})`}
              type="number"
              min={0}
              step="0.01"
              value={billForm.manualDiscountAmount}
              onChange={(e) => setBillForm({ ...billForm, manualDiscountAmount: e.target.value })}
            />
            <Input
              label="Service Charge (%)"
              type="number"
              min={0}
              max={30}
              step="0.5"
              value={billForm.serviceChargePercent}
              onChange={(e) => setBillForm({ ...billForm, serviceChargePercent: e.target.value })}
            />
          </div>

          {selectedUnbilledOrder && (
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between text-xs">
              <span className="font-semibold text-slate-600 inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-brand-500" />
                Order Base Subtotal
              </span>
              <span className="font-display font-extrabold text-slate-900 tabular-nums">
                {sym}
                {Number(selectedUnbilledOrder.subtotal || 0).toFixed(2)} + GST
              </span>
            </div>
          )}

          <Button
            type="submit"
            disabled={createBillMut.isPending || !billForm.orderId}
            className="w-full"
          >
            {createBillMut.isPending ? 'Generating Bill...' : 'Calculate Taxes & Generate Bill'}
          </Button>
        </form>
      </Modal>

      {/* Collect Payment Modal */}
      <Modal
        open={Boolean(payModal)}
        onClose={() => setPayModal(null)}
        title={`Collect Payment — ${payModal?.billNumber || ''}`}
      >
        {payModal && (() => {
          const remaining = Math.max(0, Number(payModal.grandTotal) - Number(payModal.paidAmount));
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                payMut.mutate({
                  billId: payModal.id,
                  payload: {
                    method: payForm.method,
                    amount: Number(payForm.amount),
                    referenceNo: payForm.referenceNo?.trim() || null,
                    billSplitId: payForm.billSplitId ? Number(payForm.billSplitId) : null,
                  },
                });
              }}
              className="space-y-4"
            >
              <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 border border-emerald-200 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">Balance Due</p>
                  <p className="font-display text-xl font-extrabold text-emerald-950 tabular-nums">
                    {sym}
                    {remaining.toFixed(2)}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setPayForm({ ...payForm, amount: Number((remaining / 2).toFixed(2)) })}
                  >
                    50%
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() =>
                      setPayForm({ ...payForm, billSplitId: '', amount: Number(remaining.toFixed(2)) })
                    }
                  >
                    Full
                  </Button>
                </div>
              </div>

              {payModal.splits?.length > 0 && (
                <Select
                  label="Pay Specific Split (optional)"
                  value={payForm.billSplitId}
                  onChange={(e) => {
                    const sp = payModal.splits.find((s) => s.id === Number(e.target.value));
                    setPayForm({
                      ...payForm,
                      billSplitId: e.target.value,
                      amount: sp ? Number(sp.amount) : remaining,
                    });
                  }}
                >
                  <option value="">Full / Custom Amount</option>
                  {payModal.splits
                    .filter((s) => s.status !== 'PAID')
                    .map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.splitLabel} — {sym}
                        {Number(s.amount).toFixed(2)}
                      </option>
                    ))}
                </Select>
              )}

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Payment Method</label>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5">
                  {PAYMENT_METHODS.map((pm) => {
                    const Icon = pm.icon;
                    const active = payForm.method === pm.id;
                    return (
                      <button
                        key={pm.id}
                        type="button"
                        onClick={() => setPayForm({ ...payForm, method: pm.id })}
                        className={`p-2 rounded-xl border flex flex-col items-center justify-center gap-1 text-[11px] font-bold transition-all ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {pm.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Input
                label={`Amount (${sym})`}
                type="number"
                min={0.01}
                max={Number((remaining + 0.01).toFixed(2))}
                step="0.01"
                required
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
              />
              <Input
                label="Reference / UTR (optional)"
                placeholder="UPI ref, card last 4, or gateway txn ID"
                value={payForm.referenceNo}
                onChange={(e) => setPayForm({ ...payForm, referenceNo: e.target.value })}
              />
              <Button type="submit" variant="success" disabled={payMut.isPending} className="w-full">
                {payMut.isPending ? 'Recording Payment...' : 'Confirm Payment'}
              </Button>
            </form>
          );
        })()}
      </Modal>

      {/* Split Bill Modal (By Amount OR By Item) */}
      <Modal
        open={Boolean(splitModal)}
        onClose={() => setSplitModal(null)}
        title={`Split Bill — ${splitModal?.billNumber || ''}`}
        maxWidth="max-w-xl"
      >
        {splitModal && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (splitMode === 'AMOUNT') {
                const total = Number(splitModal.grandTotal);
                const perPerson = Number((total / splitCount).toFixed(2));
                const parts = Array.from({ length: splitCount }, (_, i) => ({
                  label: `Guest ${i + 1}`,
                  amount:
                    i === splitCount - 1
                      ? Number((total - perPerson * (splitCount - 1)).toFixed(2))
                      : perPerson,
                }));
                splitMut.mutate({ billId: splitModal.id, payload: { splitType: 'AMOUNT', parts } });
              } else {
                const parts = Array.from({ length: splitCount }, (_, gIdx) => ({
                  label: `Guest ${gIdx + 1}`,
                  billItemIds: (splitModal.items || [])
                    .filter((bi) => Math.min(itemAssign[bi.id] ?? 0, splitCount - 1) === gIdx)
                    .map((bi) => bi.id),
                })).filter((p) => p.billItemIds.length > 0);
                if (parts.length < 2) {
                  showToast('Assign items across at least 2 guests to split by item', 'error');
                  return;
                }
                splitMut.mutate({ billId: splitModal.id, payload: { splitType: 'ITEM', parts } });
              }
            }}
            className="space-y-4"
          >
            <div className="grid grid-cols-2 gap-2">
              {['AMOUNT', 'ITEM'].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => setSplitMode(m)}
                  className={`py-2.5 rounded-xl text-xs font-extrabold border transition-all ${
                    splitMode === m
                      ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {m === 'AMOUNT' ? 'Split by Equal Amount' : 'Split by Item'}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-4 p-3 rounded-2xl bg-slate-50 border border-slate-200/80 text-sm">
              <div>
                <p className="text-[11px] font-bold uppercase text-slate-500">Total Bill</p>
                <p className="font-display text-lg font-extrabold text-slate-900 tabular-nums">
                  {sym}
                  {Number(splitModal.grandTotal).toFixed(2)}
                </p>
              </div>
              <div className="w-32">
                <Input
                  label="Guests (2-8)"
                  type="number"
                  min={2}
                  max={8}
                  value={splitCount}
                  onChange={(e) => setSplitCount(Math.min(8, Math.max(2, Number(e.target.value) || 2)))}
                />
              </div>
            </div>

            {splitMode === 'AMOUNT' ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {Array.from({ length: splitCount }, (_, i) => {
                  const total = Number(splitModal.grandTotal);
                  const perPerson = Number((total / splitCount).toFixed(2));
                  const amt =
                    i === splitCount - 1
                      ? Number((total - perPerson * (splitCount - 1)).toFixed(2))
                      : perPerson;
                  return (
                    <div key={i} className="p-2.5 rounded-xl bg-orange-50/60 border border-orange-100 text-center text-xs">
                      <p className="font-bold text-slate-700">Guest {i + 1}</p>
                      <p className="font-display font-extrabold text-brand-700 tabular-nums mt-0.5">
                        {sym}
                        {amt.toFixed(2)}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl p-3 max-h-56 overflow-y-auto custom-scrollbar">
                  {(splitModal.items || []).map((bi) => (
                    <div key={bi.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-bold text-slate-900">
                          {bi.quantity}× {bi.description}
                        </p>
                        <p className="text-slate-500 tabular-nums">
                          {sym}
                          {Number(bi.totalPrice).toFixed(2)}
                        </p>
                      </div>
                      <select
                        value={Math.min(itemAssign[bi.id] ?? 0, splitCount - 1)}
                        onChange={(e) =>
                          setItemAssign({ ...itemAssign, [bi.id]: Number(e.target.value) })
                        }
                        className="border border-slate-200 rounded-xl px-2.5 py-1.5 font-semibold bg-white"
                      >
                        {Array.from({ length: splitCount }, (_, gIdx) => (
                          <option key={gIdx} value={gIdx}>
                            Guest {gIdx + 1}
                          </option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {itemSplitSummary.map((gs) => (
                    <div
                      key={gs.label}
                      className={`p-2 rounded-xl border text-center text-xs ${
                        gs.itemCount > 0
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50 border-slate-200 text-slate-400'
                      }`}
                    >
                      <p className="font-bold">{gs.label}</p>
                      <p className="text-[11px]">{gs.itemCount} items · {sym}{gs.estShare}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <Button type="submit" disabled={splitMut.isPending} className="w-full">
              {splitMut.isPending
                ? 'Creating Splits...'
                : splitMode === 'AMOUNT'
                ? `Split Equally (${splitCount} Parts)`
                : 'Confirm Item-Wise Split'}
            </Button>
          </form>
        )}
      </Modal>

      {/* Process Refund Modal */}
      <Modal
        open={Boolean(refundModal)}
        onClose={() => setRefundModal(null)}
        title={`Process Refund — ${refundModal?.billNumber || ''}`}
      >
        {refundModal && (() => {
          const activePayment =
            refundModal.payments?.find((p) => p.id === Number(refundForm.paymentId)) ||
            refundModal.payments?.find((p) => p.status !== 'REFUNDED') ||
            refundModal.payments?.[0];
          const maxRefund = Number(activePayment?.amount || 0);
          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                refundMut.mutate({
                  billId: refundModal.id,
                  paymentId: Number(activePayment.id),
                  amount: Number(refundForm.amount),
                  reason: refundForm.reason.trim(),
                });
              }}
              className="space-y-4"
            >
              <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs space-y-1">
                <p className="font-bold text-rose-900">
                  Original Payment ({activePayment?.method}): {sym}
                  {maxRefund.toFixed(2)}
                </p>
                <p className="text-rose-700">
                  Refunding marks this payment and invoice as REFUNDED in audit logs.
                </p>
              </div>

              {(refundModal.payments || []).filter((p) => p.status !== 'REFUNDED').length > 1 && (
                <Select
                  label="Select Payment to Refund"
                  value={activePayment?.id || ''}
                  onChange={(e) => {
                    const chosen = refundModal.payments.find((p) => p.id === Number(e.target.value));
                    setRefundForm({
                      ...refundForm,
                      paymentId: e.target.value,
                      amount: chosen ? Number(chosen.amount) : refundForm.amount,
                    });
                  }}
                >
                  {refundModal.payments
                    .filter((p) => p.status !== 'REFUNDED')
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.method} · {sym}
                        {Number(p.amount).toFixed(2)} {p.referenceNo ? `(${p.referenceNo})` : ''}
                      </option>
                    ))}
                </Select>
              )}

              <Input
                label={`Refund Amount (${sym})`}
                type="number"
                min={0.01}
                max={maxRefund}
                step="0.01"
                required
                value={refundForm.amount}
                onChange={(e) => setRefundForm({ ...refundForm, amount: e.target.value })}
              />

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Quick Reason</label>
                <div className="flex flex-wrap gap-1.5 mb-2">
                  {REFUND_REASONS.map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setRefundForm({ ...refundForm, reason: r })}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                        refundForm.reason === r
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {r}
                    </button>
                  ))}
                </div>
                <Input
                  label="Refund Reason"
                  required
                  minLength={3}
                  placeholder="Enter reason (min 3 characters)"
                  value={refundForm.reason}
                  onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                />
              </div>

              <Button type="submit" variant="danger" disabled={refundMut.isPending} className="w-full">
                {refundMut.isPending ? 'Processing Refund...' : 'Approve & Process Refund'}
              </Button>
            </form>
          );
        })()}
      </Modal>

      {/* Printable Tax Invoice Modal */}
      <Modal
        open={Boolean(invoiceModal)}
        onClose={() => setInvoiceModal(null)}
        title={`Tax Invoice ${invoiceModal?.billNumber || ''}`}
      >
        {invoiceModal && (() => {
          const branding = activeTenant?.branding || {};
          const invoiceBranch = activeTenant?.branches?.find((b) => b.id === Number(invoiceModal.branchId || activeBranchId));
          const useCustomBrand = Boolean(branding.customInvoiceBranding && activeTenant?.whiteLabelEnabled !== false);
          const logoSrc = useCustomBrand ? resolveAssetUrl(invoiceBranch?.logoUrl || branding.logoUrl || activeTenant?.logoUrl) : '';
          const accentColor = useCustomBrand ? (branding.primaryColor || '#F97316') : '#0F172A';
          const effectiveGst = invoiceBranch?.gstNumber || activeTenant?.gstNumber;
          return (
          <div className="space-y-4 text-sm">
            {useCustomBrand && (
              <div className="h-1.5 rounded-full" style={{ backgroundColor: accentColor }} />
            )}
            <div className="text-center border-b border-slate-200 pb-3 space-y-1">
              {logoSrc && (
                <img
                  src={logoSrc}
                  alt={activeTenant?.name || 'Logo'}
                  className="w-12 h-12 rounded-xl object-cover mx-auto border border-slate-200 mb-1"
                />
              )}
              <h3 className="font-display text-lg font-extrabold text-slate-900">
                {activeTenant?.legalBusinessName || activeTenant?.name || 'RestaurantOS'}
              </h3>
              {activeTenant?.legalBusinessName && activeTenant?.legalBusinessName !== activeTenant?.name && (
                <p className="text-xs font-semibold text-slate-600">Trading as {activeTenant.name}</p>
              )}
              {(invoiceBranch?.address || activeTenant?.address) && (
                <p className="text-[11px] text-slate-500">
                  {invoiceBranch?.address || activeTenant.address}
                  {(invoiceBranch?.phone || activeTenant?.phone) ? ` · ${invoiceBranch?.phone || activeTenant.phone}` : ''}
                </p>
              )}
              {(effectiveGst || activeTenant?.panNumber) && (
                <p className="text-[11px] font-mono text-slate-500">
                  {effectiveGst ? `GSTIN: ${effectiveGst}` : ''}
                  {effectiveGst && activeTenant?.panNumber ? ' · ' : ''}
                  {activeTenant?.panNumber ? `PAN: ${activeTenant.panNumber}` : ''}
                </p>
              )}
              <p className="text-xs text-slate-500">
                Invoice: <strong>{invoiceModal.billNumber}</strong> · Order: {invoiceModal.order?.orderNumber}
              </p>
            </div>

            <div className="divide-y divide-slate-100">
              {invoiceModal.items?.map((it) => (
                <div key={it.id} className="py-1.5 flex justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    {it.quantity}× {it.description}
                  </span>
                  <span className="font-bold text-slate-900 tabular-nums">
                    {sym}
                    {Number(it.totalPrice).toFixed(2)}
                  </span>
                </div>
              ))}
            </div>

            <div className="border-t border-slate-200 pt-3 space-y-1 text-xs">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="tabular-nums">{sym}{Number(invoiceModal.subtotal).toFixed(2)}</span>
              </div>
              {Number(invoiceModal.discountTotal) > 0 && (
                <div className="flex justify-between text-emerald-700 font-semibold">
                  <span>Discount</span>
                  <span className="tabular-nums">-{sym}{Number(invoiceModal.discountTotal).toFixed(2)}</span>
                </div>
              )}
              {Number(invoiceModal.serviceCharge) > 0 && (
                <div className="flex justify-between text-slate-600">
                  <span>Service Charge</span>
                  <span className="tabular-nums">{sym}{Number(invoiceModal.serviceCharge).toFixed(2)}</span>
                </div>
              )}
              {invoiceModal.taxLines?.map((tl) => (
                <div key={tl.id} className="flex justify-between text-slate-600">
                  <span>
                    {tl.taxName} ({tl.ratePercent}%)
                  </span>
                  <span className="tabular-nums">{sym}{Number(tl.taxAmount).toFixed(2)}</span>
                </div>
              ))}
              <div className="flex justify-between text-base font-extrabold pt-2 border-t border-slate-200 text-slate-900">
                <span>Grand Total</span>
                <span className="tabular-nums">{sym}{Number(invoiceModal.grandTotal).toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-emerald-700">
                <span>Paid ({invoiceModal.status})</span>
                <span className="tabular-nums">{sym}{Number(invoiceModal.paidAmount).toFixed(2)}</span>
              </div>
            </div>

            {invoiceModal.payments?.length > 0 && (
              <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[11px] space-y-1">
                <p className="font-bold text-slate-600 uppercase tracking-wider">Payments Recorded</p>
                {invoiceModal.payments.map((p) => (
                  <div key={p.id} className="flex justify-between text-slate-700">
                    <span>
                      {p.method} {p.referenceNo ? `(${p.referenceNo})` : ''}
                    </span>
                    <span className="font-bold tabular-nums">
                      {sym}
                      {Number(p.amount).toFixed(2)} · {p.status}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Button className="w-full no-print" onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print Invoice
            </Button>
            {!branding.hidePlatformBranding && (
              <p className="text-[10px] text-center text-slate-400">Powered by RestaurantOS</p>
            )}
          </div>
          );
        })()}
      </Modal>
    </div>
  );
}
