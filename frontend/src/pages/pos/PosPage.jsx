import React, { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Search,
  Plus,
  Minus,
  Trash2,
  Send,
  Receipt,
  Ban,
  CheckCircle2,
  ShoppingCart,
  Utensils,
  ShoppingBag,
  Truck,
  Flame,
  ChefHat,
  RefreshCw,
  X,
  Clock,
  Sparkles,
  Check,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { useAuthStore } from '../../store/authStore';
import { useUiStore } from '../../store/uiStore';
import { Badge, Button, Card, Input, Modal, PageHeader, Select } from '../../components/ui/Primitives';

const CANCEL_REASONS = [
  'Customer changed mind',
  'Duplicate KOT entry',
  'Ingredient out of stock',
  'Wrong table / order type',
];

export function PosPage() {
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const { activeTenant, activeBranchId, hasPermission } = useAuthStore();
  const showToast = useUiStore((s) => s.showToast);
  const sym = activeTenant?.currencySymbol || '₹';

  const [orderType, setOrderType] = useState('DINE_IN');
  const [appendOrderId, setAppendOrderId] = useState('');
  const [tableId, setTableId] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [orderNotes, setOrderNotes] = useState('');

  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('ALL');
  const [dietFilter, setDietFilter] = useState('ALL');
  const [bestSellerOnly, setBestSellerOnly] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(36);

  const [orderStatusFilter, setOrderStatusFilter] = useState('ALL');
  const [billingOrderId, setBillingOrderId] = useState(null);
  const [cancelModalOrder, setCancelModalOrder] = useState(null);
  const [cancelReason, setCancelReason] = useState('');

  const [cart, setCart] = useState([]);
  const [customizingItem, setCustomizingItem] = useState(null);
  const [selectedVariantId, setSelectedVariantId] = useState(null);
  const [selectedAddonIds, setSelectedAddonIds] = useState([]);
  const [itemSpice, setItemSpice] = useState('');
  const [itemNote, setItemNote] = useState('');
  const [feedback, setFeedback] = useState('');

  const {
    data: menuData,
    isLoading: menuLoading,
    isFetching: menuFetching,
    refetch: refetchMenu,
  } = useQuery({
    queryKey: ['menu', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/menu')).data.data,
    enabled: Boolean(activeTenant?.restaurantId),
  });

  const { data: floors = [] } = useQuery({
    queryKey: ['floors', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/tables/floors')).data.data,
    enabled: Boolean(activeBranchId),
  });

  const {
    data: orders = [],
    isFetching: ordersFetching,
    refetch: refetchOrders,
  } = useQuery({
    queryKey: ['orders', activeTenant?.restaurantId, activeBranchId],
    queryFn: async () => (await api.get('/orders?limit=30')).data.data,
    enabled: Boolean(activeBranchId),
  });

  useEffect(() => {
    const socket = getSocket();
    const refresh = () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['floors'] });
    };
    const refreshMenu = () => qc.invalidateQueries({ queryKey: ['menu'] });
    socket.on('order:created', refresh);
    socket.on('order:updated', refresh);
    socket.on('menu:updated', refreshMenu);
    return () => {
      socket.off('order:created', refresh);
      socket.off('order:updated', refresh);
      socket.off('menu:updated', refreshMenu);
    };
  }, [qc]);

  const allTables = useMemo(() => floors.flatMap((f) => f.tables || []), [floors]);
  const allCategories = menuData?.categories || [];
  const parentCategories = useMemo(
    () => allCategories.filter((c) => !c.parentId && c.isActive !== false),
    [allCategories]
  );

  const filteredItems = useMemo(() => {
    const list = menuData?.items || [];
    const q = search.trim().toLowerCase();
    return list.filter((it) => {
      if (!it.isAvailable || it.branchAvailable === false) return false;
      if (it.category && it.category.isActive === false) return false;
      if (
        categoryId !== 'ALL' &&
        it.categoryId !== Number(categoryId) &&
        it.subcategoryId !== Number(categoryId)
      ) {
        return false;
      }
      if (dietFilter !== 'ALL' && it.dietaryType !== dietFilter) return false;
      if (bestSellerOnly && !it.isBestSeller && !it.isChefSpecial) return false;
      if (q) {
        return `${it.name} ${it.nameHi || ''} ${it.code || ''}`.toLowerCase().includes(q);
      }
      return true;
    });
  }, [menuData, categoryId, dietFilter, bestSellerOnly, search]);

  const slicedItems = filteredItems.slice(0, visibleLimit);

  const cartQtyByMenuId = useMemo(() => {
    const map = {};
    for (const c of cart) {
      map[c.menuItemId] = (map[c.menuItemId] || 0) + c.quantity;
    }
    return map;
  }, [cart]);

  const openItemPicker = (item) => {
    const hasVariants = item.variants?.length > 0;
    const hasAddons = item.addonLinks?.length > 0;
    if (!hasVariants && !hasAddons) {
      addToCart(item, null, [], '');
      return;
    }
    const defVar = item.variants?.find((v) => v.isDefault) || item.variants?.[0] || null;
    setSelectedVariantId(defVar?.id || null);
    setSelectedAddonIds([]);
    setItemSpice('');
    setItemNote('');
    setCustomizingItem(item);
  };

  const addToCart = (item, variant, addonOptions, notes, spicePref = '') => {
    const basePrice = variant ? Number(variant.price) : Number(item.effectivePrice ?? item.basePrice);
    const addonsPrice = addonOptions.reduce((s, a) => s + Number(a.price), 0);
    const unitPrice = basePrice + addonsPrice;
    const key = `${item.id}-${variant?.id || 0}-${addonOptions.map((a) => a.id).sort().join(',')}-${spicePref}-${notes}`;

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + 1 };
        return next;
      }
      return [
        ...prev,
        {
          key,
          menuItemId: item.id,
          name: i18n.language === 'hi' && item.nameHi ? item.nameHi : item.name,
          variantId: variant?.id || null,
          variantName: variant?.name || null,
          addonOptionIds: addonOptions.map((a) => a.id),
          addonNames: addonOptions.map((a) => a.name),
          unitPrice,
          quantity: 1,
          spicePreference: spicePref || '',
          notes,
        },
      ];
    });
  };

  const cartCount = useMemo(() => cart.reduce((s, c) => s + c.quantity, 0), [cart]);
  const cartTotal = useMemo(() => cart.reduce((s, c) => s + c.unitPrice * c.quantity, 0), [cart]);

  const placeOrderMut = useMutation({
    mutationFn: (payload) => api.post('/orders', payload),
    onSuccess: (res) => {
      setCart([]);
      setOrderNotes('');
      setCustomerName('');
      setCustomerPhone('');
      setTableId('');
      const msg = `Order ${res.data.data.orderNumber} sent to Kitchen!`;
      setFeedback(msg);
      setTimeout(() => setFeedback(''), 3500);
      showToast(msg, 'success');
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['floors'] });
    },
  });

  const appendItemsMut = useMutation({
    mutationFn: ({ orderId, items }) => api.post(`/orders/${orderId}/items`, { items }),
    onSuccess: (res) => {
      setCart([]);
      setAppendOrderId('');
      const msg = `Items added to ${res.data.data.orderNumber} & routed to Kitchen!`;
      setFeedback(msg);
      setTimeout(() => setFeedback(''), 3500);
      showToast(msg, 'success');
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });

  const generateBillMut = useMutation({
    mutationFn: (orderId) => {
      setBillingOrderId(orderId);
      return api.post('/billing/bills', { orderId });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['bills'] });
      navigate('/billing');
    },
    onSettled: () => setBillingOrderId(null),
  });

  const markServedMut = useMutation({
    mutationFn: (orderId) => api.patch(`/orders/${orderId}/status`, { status: 'SERVED' }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['orders'] });
      showToast('Order marked Served!', 'success');
    },
  });

  const cancelOrderMut = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/orders/${id}/cancel`, { reason }),
    onSuccess: () => {
      setCancelModalOrder(null);
      setCancelReason('');
      qc.invalidateQueries({ queryKey: ['orders'] });
      showToast('Order cancelled & KOT voided', 'success');
    },
  });

  const handleSubmitOrder = () => {
    if (!cart.length) return;
    const mappedItems = cart.map((c) => ({
      menuItemId: c.menuItemId,
      variantId: c.variantId,
      quantity: c.quantity,
      spicePreference: c.spicePreference || null,
      notes: c.notes || null,
      addonOptionIds: c.addonOptionIds,
    }));

    if (appendOrderId) {
      appendItemsMut.mutate({ orderId: Number(appendOrderId), items: mappedItems });
      return;
    }

    if (orderType === 'DINE_IN' && !tableId) {
      showToast('Please select a dining table for Dine-In order', 'error');
      return;
    }
    if (customerPhone.trim() && customerPhone.trim().length < 6) {
      showToast('Customer phone number must be at least 6 digits', 'error');
      return;
    }
    placeOrderMut.mutate({
      orderType,
      tableId: orderType === 'DINE_IN' ? Number(tableId) : null,
      customerInfo: customerPhone.trim()
        ? { name: customerName.trim() || 'Walk-in Guest', phone: customerPhone.trim() }
        : undefined,
      notes: orderNotes.trim() || null,
      items: mappedItems,
    });
  };

  const activeAppendOrder = useMemo(
    () => orders.find((o) => Number(o.id) === Number(appendOrderId)),
    [orders, appendOrderId]
  );

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'ALL') return orders;
    if (orderStatusFilter === 'ACTIVE') {
      return orders.filter((o) => ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'].includes(o.status));
    }
    return orders.filter((o) => o.status === orderStatusFilter);
  }, [orders, orderStatusFilter]);

  const pickerUnitPrice = useMemo(() => {
    if (!customizingItem) return 0;
    const variant = customizingItem.variants?.find((v) => v.id === selectedVariantId);
    const base = variant
      ? Number(variant.price)
      : Number(customizingItem.effectivePrice ?? customizingItem.basePrice);
    const allOpts = customizingItem.addonLinks?.flatMap((l) => l.addonGroup.options) || [];
    const addonsSum = allOpts
      .filter((o) => selectedAddonIds.includes(o.id))
      .reduce((s, o) => s + Number(o.price), 0);
    return base + addonsSum;
  }, [customizingItem, selectedVariantId, selectedAddonIds]);

  const isSubmitting = placeOrderMut.isPending || appendItemsMut.isPending;

  return (
    <div className="space-y-6 pb-8">
      <PageHeader
        icon={ShoppingCart}
        accent="from-brand-500 to-amber-500"
        title="Point of Sale & Quick KOT"
        subtitle="Fast dine-in, takeaway & delivery ordering with live kitchen station routing"
        badge={
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-extrabold text-amber-200 tabular-nums">
            <span className={`w-1.5 h-1.5 rounded-full bg-emerald-400 ${menuFetching || ordersFetching ? 'animate-ping' : ''}`} />
            {filteredItems.length} AVAILABLE · {orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status)).length} OPEN KOTS
          </span>
        }
        actions={
          <>
            <Button
              variant="glass"
              size="sm"
              onClick={() => {
                refetchMenu();
                refetchOrders();
              }}
              disabled={menuFetching || ordersFetching}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${menuFetching || ordersFetching ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <Link
              to="/kds"
              className="inline-flex items-center justify-center gap-1.5 font-bold transition-all duration-200 bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-3 py-1.5 text-xs rounded-xl"
            >
              <ChefHat className="w-3.5 h-3.5 text-amber-300" /> Live KDS
            </Link>
            <Link
              to="/billing"
              className="inline-flex items-center justify-center gap-1.5 font-bold transition-all duration-200 bg-white/10 hover:bg-white/20 text-white border border-white/20 backdrop-blur-sm px-3 py-1.5 text-xs rounded-xl"
            >
              <Receipt className="w-3.5 h-3.5 text-emerald-300" /> Billing
            </Link>
          </>
        }
      />

      {feedback && (
        <div className="animate-scale-pop p-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-sm font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20">
          <CheckCircle2 className="w-4 h-4" /> {feedback}
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left: Menu Selection (7 cols) */}
        <div className="xl:col-span-7 space-y-4">
          <Card className="p-4 space-y-3 animate-fade-slide-up">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative flex-1 min-w-[200px]">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setVisibleLimit(36);
                  }}
                  placeholder={t('common.search') || 'Search dishes, Hindi name, or code...'}
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-brand-500"
                />
                {search && (
                  <button
                    type="button"
                    onClick={() => setSearch('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-slate-100 border border-slate-200/70">
                {[
                  { id: 'ALL', label: 'All' },
                  { id: 'VEG', label: t('common.veg') || 'Veg' },
                  { id: 'NON_VEG', label: t('common.nonVeg') || 'Non-Veg' },
                  { id: 'EGG', label: 'Egg' },
                ].map((df) => (
                  <button
                    key={df.id}
                    type="button"
                    onClick={() => {
                      setDietFilter(df.id);
                      setVisibleLimit(36);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      dietFilter === df.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {df.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => {
                  setBestSellerOnly((b) => !b);
                  setVisibleLimit(36);
                }}
                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold border transition-all ${
                  bestSellerOnly
                    ? 'bg-amber-50 border-amber-300 text-amber-800 shadow-sm'
                    : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                <Flame className="w-3.5 h-3.5 text-amber-500" /> Bestsellers
              </button>
            </div>

            <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
              <select
                aria-label="Select category"
                value={categoryId}
                onChange={(e) => {
                  setCategoryId(e.target.value);
                  setVisibleLimit(36);
                }}
                className="px-3 py-1.5 text-xs font-bold rounded-xl border border-slate-200 bg-slate-50 text-slate-700 focus:bg-white focus:outline-none focus:border-brand-500 shrink-0 max-w-[180px]"
              >
                <option value="ALL">All Categories</option>
                {allCategories
                  .filter((c) => c.isActive !== false)
                  .map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.parentId ? `↳ ${cat.name}` : cat.name}
                    </option>
                  ))}
              </select>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar flex-1">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryId('ALL');
                    setVisibleLimit(36);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                    categoryId === 'ALL'
                      ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-sm'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                  }`}
                >
                  All ({filteredItems.length})
                </button>
                {parentCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      setCategoryId(cat.id);
                      setVisibleLimit(36);
                    }}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all ${
                      Number(categoryId) === cat.id
                        ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    {cat.icon ? `${cat.icon} ` : ''}
                    {i18n.language === 'hi' && cat.nameHi ? cat.nameHi : cat.name}
                  </button>
                ))}
              </div>
            </div>
          </Card>

          {menuLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <Card key={i} className="h-48 animate-pulse bg-slate-100/80" />
              ))}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {slicedItems.map((item) => {
                  const inCartQty = cartQtyByMenuId[item.id] || 0;
                  return (
                    <button
                      type="button"
                      key={item.id}
                      onClick={() => openItemPicker(item)}
                      className={`group relative text-left bg-white p-3.5 rounded-2xl border transition-all duration-200 flex flex-col justify-between gap-2.5 hover:shadow-lg hover:-translate-y-0.5 active:scale-[0.98] ${
                        inCartQty > 0
                          ? 'border-brand-400 ring-2 ring-orange-100'
                          : 'border-slate-200/90 hover:border-brand-400'
                      }`}
                    >
                      {inCartQty > 0 && (
                        <span className="absolute top-2.5 right-2.5 z-10 px-2 py-0.5 rounded-full bg-brand-600 text-white text-[10px] font-extrabold shadow-md tabular-nums">
                          {inCartQty} in cart
                        </span>
                      )}

                      <div>
                        {item.imageUrl ? (
                          <div className="h-24 w-full rounded-xl overflow-hidden bg-slate-100 mb-2.5">
                            <img
                              src={item.imageUrl}
                              alt={item.name}
                              loading="lazy"
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          </div>
                        ) : (
                          <div className="h-24 w-full rounded-xl bg-orange-50/70 text-brand-400 flex items-center justify-center mb-2.5">
                            <Utensils className="w-6 h-6" />
                          </div>
                        )}
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`w-3.5 h-3.5 rounded-[4px] border-2 inline-flex items-center justify-center bg-white ${
                              item.dietaryType === 'VEG' || item.dietaryType === 'VEGAN'
                                ? 'border-emerald-600'
                                : 'border-rose-600'
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                item.dietaryType === 'VEG' || item.dietaryType === 'VEGAN'
                                  ? 'bg-emerald-600'
                                  : 'bg-rose-600'
                              }`}
                            />
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">{item.code}</span>
                        </div>
                        <h3 className="font-bold text-slate-900 text-sm mt-2 leading-snug line-clamp-2">
                          {i18n.language === 'hi' && item.nameHi ? item.nameHi : item.name}
                        </h3>
                        {item.variants?.length > 0 && (
                          <p className="text-[11px] text-brand-600 font-semibold mt-0.5">
                            {item.variants.length} sizes · customizable
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                        <span className="font-display font-extrabold text-slate-900 text-sm tabular-nums">
                          {sym}
                          {Number(item.effectivePrice ?? item.basePrice).toFixed(0)}
                        </span>
                        <span className="w-7 h-7 rounded-xl bg-orange-50 text-brand-600 group-hover:bg-brand-600 group-hover:text-white flex items-center justify-center transition-colors">
                          <Plus className="w-4 h-4" />
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>

              {slicedItems.length === 0 && (
                <Card className="p-10 text-center text-xs text-slate-400">
                  No available dishes match your filters.
                </Card>
              )}

              {slicedItems.length < filteredItems.length && (
                <div className="text-center pt-1">
                  <Button size="sm" variant="outline" onClick={() => setVisibleLimit((v) => v + 36)}>
                    Show 36 More ({filteredItems.length - slicedItems.length} remaining)
                  </Button>
                </div>
              )}
            </>
          )}
        </div>

        {/* Right: Active Cart / KOT Builder (5 cols) */}
        <div className="xl:col-span-5">
          <Card className="p-5 space-y-4 sticky top-20 animate-fade-slide-up">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="font-display text-lg font-extrabold text-slate-900 flex items-center gap-2">
                <span className="w-8 h-8 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center">
                  <ShoppingCart className="w-4 h-4" />
                </span>
                Current Order
                {cartCount > 0 && <Badge tone="orange">{cartCount} items</Badge>}
              </h2>
              {cart.length > 0 && (
                <button
                  type="button"
                  onClick={() => setCart([])}
                  className="text-xs text-rose-600 font-bold hover:underline"
                >
                  {t('pos.clearCart') || 'Clear Cart'}
                </button>
              )}
            </div>

            <Select
              label="Target Order"
              value={appendOrderId}
              onChange={(e) => setAppendOrderId(e.target.value)}
            >
              <option value="">+ New Order</option>
              {orders
                .filter((o) => !['COMPLETED', 'CANCELLED'].includes(o.status))
                .map((o) => (
                  <option key={o.id} value={o.id}>
                    Add to {o.orderNumber} {o.table ? `(T-${o.table.tableNumber})` : `(${o.orderType})`}
                  </option>
                ))}
            </Select>

            {activeAppendOrder && (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs flex items-center justify-between">
                <div>
                  <p className="font-bold text-amber-950">Appending to {activeAppendOrder.orderNumber}</p>
                  <p className="text-amber-700">
                    Current: {activeAppendOrder.items?.length || 0} items · {sym}
                    {Number(activeAppendOrder.subtotal || 0).toFixed(2)}
                  </p>
                </div>
                <Badge tone="amber">{activeAppendOrder.status}</Badge>
              </div>
            )}

            {!appendOrderId && (
              <>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: 'DINE_IN', label: t('pos.dineIn') || 'Dine-In', icon: Utensils },
                    { val: 'TAKEAWAY', label: t('pos.takeaway') || 'Takeaway', icon: ShoppingBag },
                    { val: 'DELIVERY', label: t('pos.delivery') || 'Delivery', icon: Truck },
                  ].map((ot) => {
                    const Icon = ot.icon;
                    const active = orderType === ot.val;
                    return (
                      <button
                        type="button"
                        key={ot.val}
                        onClick={() => setOrderType(ot.val)}
                        className={`py-2.5 px-2 rounded-xl text-xs font-extrabold border inline-flex items-center justify-center gap-1.5 transition-all ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {ot.label}
                      </button>
                    );
                  })}
                </div>

                {orderType === 'DINE_IN' && (
                  <Select
                    label={t('pos.selectTable') || 'Select Table'}
                    value={tableId}
                    onChange={(e) => setTableId(e.target.value)}
                  >
                    <option value="">-- Choose Table --</option>
                    {allTables.map((tb) => (
                      <option key={tb.id} value={tb.id}>
                        Table {tb.tableNumber} ({tb.capacity} seats · {tb.status})
                      </option>
                    ))}
                  </Select>
                )}

                <div className="grid grid-cols-2 gap-2">
                  <Input
                    placeholder="Guest Name (optional)"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                  />
                  <Input
                    placeholder="Phone (min 6 digits)"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="max-h-64 overflow-y-auto custom-scrollbar divide-y divide-slate-100 border-y border-slate-100">
              {cart.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-400 space-y-1.5">
                  <Sparkles className="w-5 h-5 text-slate-300 mx-auto" />
                  <p>{t('pos.emptyCart') || 'Tap menu items to build an order'}</p>
                </div>
              ) : (
                cart.map((c, idx) => (
                  <div key={c.key} className="py-3 flex items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-slate-900 truncate">{c.name}</p>
                      {(c.variantName || c.addonNames?.length > 0) && (
                        <p className="text-[11px] text-slate-500">
                          {[c.variantName, ...(c.addonNames || [])].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {c.notes && <p className="text-[11px] text-amber-600">Note: {c.notes}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev
                              .map((it, i) => (i === idx ? { ...it, quantity: it.quantity - 1 } : it))
                              .filter((it) => it.quantity > 0)
                          )
                        }
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="w-5 text-center text-xs font-extrabold tabular-nums">{c.quantity}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setCart((prev) =>
                            prev.map((it, i) => (i === idx ? { ...it, quantity: it.quantity + 1 } : it))
                          )
                        }
                        className="w-6 h-6 rounded-lg bg-slate-100 hover:bg-slate-200 flex items-center justify-center transition-colors"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>
                    <div className="text-right w-16 tabular-nums">
                      <p className="text-xs font-extrabold text-slate-900">
                        {sym}
                        {(c.unitPrice * c.quantity).toFixed(0)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {!appendOrderId && (
              <Input
                placeholder={t('pos.orderNotes') || 'Kitchen instructions / notes...'}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
              />
            )}

            <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200/70 flex items-center justify-between text-base font-extrabold text-slate-900">
              <span>{t('common.subtotal') || 'Subtotal'}</span>
              <span className="font-display text-lg tabular-nums">
                {sym}
                {cartTotal.toFixed(2)}
              </span>
            </div>

            <Button
              onClick={handleSubmitOrder}
              disabled={!cart.length || isSubmitting}
              className="w-full py-3"
            >
              <Send className="w-4 h-4" />
              {isSubmitting
                ? 'Sending to Kitchen...'
                : appendOrderId
                ? `Add ${cartCount} Item(s) to ${activeAppendOrder?.orderNumber || 'Order'}`
                : t('pos.placeOrder') || 'Place Order & Send KOT'}
            </Button>
          </Card>
        </div>
      </div>

      {/* Live Branch Orders */}
      <Card className="overflow-hidden animate-fade-slide-up">
        <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-slate-50/50">
          <div className="flex items-center gap-2">
            <h2 className="font-display text-base font-extrabold text-slate-900">Live Branch Orders</h2>
            <Badge tone="orange">{filteredOrders.length}</Badge>
          </div>
          <div className="inline-flex flex-wrap gap-1 p-1 rounded-xl bg-white border border-slate-200/80 shadow-sm">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'ACTIVE', label: 'Active' },
              { id: 'READY', label: 'Ready' },
              { id: 'COMPLETED', label: 'Completed' },
              { id: 'CANCELLED', label: 'Cancelled' },
            ].map((sf) => (
              <button
                key={sf.id}
                type="button"
                onClick={() => setOrderStatusFilter(sf.id)}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                  orderStatusFilter === sf.id
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                {sf.label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-6 py-3 text-left font-extrabold">Order</th>
                <th className="px-5 py-3 text-left font-extrabold">Items</th>
                <th className="px-5 py-3 text-left font-extrabold">Status</th>
                <th className="px-5 py-3 text-right font-extrabold">Subtotal</th>
                <th className="px-6 py-3 text-right font-extrabold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((ord) => {
                const hasBill = ord.bills?.length > 0;
                return (
                  <tr key={ord.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="px-6 py-3.5">
                      <p className="font-display font-extrabold text-slate-900">{ord.orderNumber}</p>
                      <p className="text-[11px] text-slate-500 flex items-center gap-1">
                        <span>
                          {ord.orderType} {ord.table ? `· T-${ord.table.tableNumber}` : ''}
                        </span>
                        <span>·</span>
                        <Clock className="w-3 h-3" />
                        <span>
                          {new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600 max-w-md">
                      {ord.items?.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')}
                    </td>
                    <td className="px-5 py-3.5">
                      <Badge
                        tone={
                          ord.status === 'READY' || ord.status === 'COMPLETED'
                            ? 'emerald'
                            : ord.status === 'CANCELLED'
                            ? 'rose'
                            : ord.status === 'SERVED'
                            ? 'sky'
                            : 'orange'
                        }
                      >
                        {ord.status}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right font-display font-extrabold text-slate-900 tabular-nums">
                      {sym}
                      {Number(ord.subtotal).toFixed(2)}
                    </td>
                    <td className="px-6 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {ord.status === 'READY' && hasPermission('order.create', 'kitchen.update') && (
                          <Button
                            size="sm"
                            variant="success"
                            disabled={markServedMut.isPending}
                            onClick={() => markServedMut.mutate(ord.id)}
                          >
                            <Check className="w-3.5 h-3.5" /> Serve
                          </Button>
                        )}
                        {ord.status !== 'CANCELLED' && hasPermission('billing.create') && (
                          <Button
                            size="sm"
                            variant={hasBill ? 'ghost' : 'outline'}
                            disabled={billingOrderId === ord.id}
                            onClick={() => generateBillMut.mutate(ord.id)}
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            {billingOrderId === ord.id ? 'Opening...' : hasBill ? 'View Bill' : 'Bill'}
                          </Button>
                        )}
                        {!['COMPLETED', 'CANCELLED'].includes(ord.status) && hasPermission('order.cancel') && (
                          <Button
                            size="sm"
                            variant="ghost"
                            title="Cancel Order"
                            onClick={() => {
                              setCancelReason('');
                              setCancelModalOrder(ord);
                            }}
                          >
                            <Ban className="w-3.5 h-3.5 text-rose-600" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredOrders.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-xs text-slate-400">
                    No orders match this status filter.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Variant & Add-on Picker Modal */}
      <Modal
        open={Boolean(customizingItem)}
        onClose={() => setCustomizingItem(null)}
        title={customizingItem?.name || 'Customize Item'}
      >
        {customizingItem && (
          <div className="space-y-4">
            {customizingItem.variants?.length > 0 && (
              <div>
                <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                  Select Size / Variant
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {customizingItem.variants.map((v) => (
                    <button
                      type="button"
                      key={v.id}
                      onClick={() => setSelectedVariantId(v.id)}
                      className={`p-3 rounded-xl border text-left transition-all ${
                        selectedVariantId === v.id
                          ? 'border-brand-600 bg-orange-50/70 ring-1 ring-brand-500'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <p className="text-sm font-bold text-slate-900">{v.name}</p>
                      <p className="text-xs font-semibold text-brand-700 tabular-nums">
                        {sym}
                        {Number(v.price).toFixed(0)}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {customizingItem.addonLinks?.map(({ addonGroup }) => {
              const selectedInGroup = addonGroup.options.filter((o) =>
                selectedAddonIds.includes(o.id)
              ).length;
              return (
                <div key={addonGroup.id}>
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                      {addonGroup.name}
                    </p>
                    <span className="text-[11px] font-semibold text-slate-400">
                      {addonGroup.minSelect > 0 ? `Min ${addonGroup.minSelect} · ` : ''}
                      Max {addonGroup.maxSelect} ({selectedInGroup} selected)
                    </span>
                  </div>
                  <div className="space-y-2">
                    {addonGroup.options.map((opt) => {
                      const checked = selectedAddonIds.includes(opt.id);
                      const atMax = !checked && addonGroup.maxSelect && selectedInGroup >= addonGroup.maxSelect;
                      return (
                        <label
                          key={opt.id}
                          className={`flex items-center justify-between p-2.5 rounded-xl border text-sm transition-colors ${
                            checked
                              ? 'border-brand-400 bg-orange-50/50 cursor-pointer'
                              : atMax
                              ? 'border-slate-100 bg-slate-50 opacity-60 cursor-not-allowed'
                              : 'border-slate-200 hover:bg-slate-50 cursor-pointer'
                          }`}
                        >
                          <span className="flex items-center gap-2 font-medium text-slate-800">
                            <input
                              type="checkbox"
                              disabled={Boolean(atMax)}
                              checked={checked}
                              onChange={(e) => {
                                setSelectedAddonIds((prev) =>
                                  e.target.checked ? [...prev, opt.id] : prev.filter((x) => x !== opt.id)
                                );
                              }}
                            />
                            {opt.name}
                          </span>
                          <span className="text-xs font-bold text-slate-700 tabular-nums">
                            +{sym}
                            {Number(opt.price).toFixed(0)}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
                Spice Level Preference
              </p>
              <div className="flex flex-wrap gap-1.5">
                {['Default', 'No Spice / Jain', 'Mild', 'Medium', 'Spicy', 'Extra Spicy'].map((sp) => {
                  const val = sp === 'Default' ? '' : sp;
                  const active = itemSpice === val;
                  return (
                    <button
                      key={sp}
                      type="button"
                      onClick={() => setItemSpice(val)}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-all ${
                        active
                          ? 'bg-brand-600 text-white border-brand-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                      }`}
                    >
                      {sp}
                    </button>
                  );
                })}
              </div>
            </div>

            <Input
              label="Special Note"
              placeholder="e.g. Less oil, extra spicy"
              value={itemNote}
              onChange={(e) => setItemNote(e.target.value)}
            />

            <Button
              className="w-full"
              onClick={() => {
                // Validate minSelect constraints if any addon group requires minimum options
                for (const { addonGroup } of customizingItem.addonLinks || []) {
                  if (addonGroup.minSelect > 0) {
                    const count = addonGroup.options.filter((o) =>
                      selectedAddonIds.includes(o.id)
                    ).length;
                    if (count < addonGroup.minSelect) {
                      showToast(
                        `Please select at least ${addonGroup.minSelect} option(s) for ${addonGroup.name}`,
                        'error'
                      );
                      return;
                    }
                  }
                }
                const variant = customizingItem.variants?.find((v) => v.id === selectedVariantId) || null;
                const allOpts = customizingItem.addonLinks?.flatMap((l) => l.addonGroup.options) || [];
                const chosenOpts = allOpts.filter((o) => selectedAddonIds.includes(o.id));
                addToCart(customizingItem, variant, chosenOpts, itemNote, itemSpice);
                setCustomizingItem(null);
              }}
            >
              Add to Order · {sym}
              {pickerUnitPrice.toFixed(0)}
            </Button>
          </div>
        )}
      </Modal>

      {/* Cancel Order Modal (replaces native window.prompt()) */}
      <Modal
        open={Boolean(cancelModalOrder)}
        onClose={() => setCancelModalOrder(null)}
        title={`Cancel Order — ${cancelModalOrder?.orderNumber || ''}`}
      >
        {cancelModalOrder && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              cancelOrderMut.mutate({ id: cancelModalOrder.id, reason: cancelReason.trim() });
            }}
            className="space-y-4"
          >
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
              Cancelling voids all pending kitchen station tickets for this order and records an audit entry.
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">Quick Reason</label>
              <div className="flex flex-wrap gap-1.5 mb-2">
                {CANCEL_REASONS.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setCancelReason(r)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-all ${
                      cancelReason === r
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {r}
                  </button>
                ))}
              </div>
              <Input
                label="Cancellation Reason"
                required
                minLength={3}
                placeholder="Reason (min 3 characters)"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
              />
            </div>
            <Button
              type="submit"
              variant="danger"
              disabled={cancelOrderMut.isPending}
              className="w-full"
            >
              {cancelOrderMut.isPending ? 'Cancelling Order...' : 'Confirm Order Cancellation'}
            </Button>
          </form>
        )}
      </Modal>
    </div>
  );
}
