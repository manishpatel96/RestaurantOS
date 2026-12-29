import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import {
  Bell,
  Receipt,
  ShoppingBag,
  Plus,
  Minus,
  Globe,
  CheckCircle2,
  Star,
  Search,
  Clock,
  Flame,
  Sparkles,
  Utensils,
  ChevronRight,
  ChevronLeft,
  Crown,
  Heart,
  Leaf,
  Play,
  User,
  MapPin,
  Trash2,
  SlidersHorizontal,
  X,
  ArrowUp,
  Phone,
  ChefHat,
  Check,
  ChevronDown,
  ChevronUp,
  Timer,
  Droplets,
  Smartphone,
  CreditCard,
  Banknote,
  MessageSquare,
  Wifi,
  Gamepad2,
  Copy,
  Eye,
  EyeOff,
  Gift,
  Tag,
} from 'lucide-react';
import { api } from '../../services/api';
import { getSocket } from '../../services/socket';
import { Badge, Button, Card, Input, Modal, Select } from '../../components/ui/Primitives';
import { applyTenantBrandingTheme, resolveAssetUrl } from '../../utils/brandingTheme';
import { TableGamesHubModal } from '../../components/qr/TableGamesHubModal';

const ORDER_STEPS = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'SERVED'];

const ORDER_STAGE_CONFIG = {
  PENDING: {
    label: 'Received',
    headline: 'Order received at restaurant',
    sub: 'Routing to kitchen station',
    pillCls: 'bg-sky-50 text-sky-800 border-sky-200',
    dotCls: 'bg-sky-500',
    barGradient: 'from-sky-400 to-amber-500',
    ringStart: '#0ea5e9',
    ringEnd: '#f59e0b',
    minPct: 12,
    Icon: Clock,
  },
  CONFIRMED: {
    label: 'Confirmed',
    headline: 'Kitchen received your KOT',
    sub: 'Queued for your chef station',
    pillCls: 'bg-amber-50 text-amber-800 border-amber-200',
    dotCls: 'bg-amber-500',
    barGradient: 'from-amber-400 via-orange-500 to-brand-500',
    ringStart: '#f59e0b',
    ringEnd: '#ea580c',
    minPct: 18,
    Icon: CheckCircle2,
  },
  PREPARING: {
    label: 'Preparing',
    headline: 'Freshly cooking in kitchen',
    sub: 'Flames & garnish underway',
    pillCls: 'bg-orange-50 text-brand-700 border-orange-200',
    dotCls: 'bg-brand-500',
    barGradient: 'from-orange-500 via-amber-500 to-rose-500',
    ringStart: '#f97316',
    ringEnd: '#e11d48',
    minPct: 54,
    Icon: ChefHat,
  },
  READY: {
    label: 'Ready',
    headline: 'Plated & ready to serve',
    sub: 'Heading to your table now',
    pillCls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    dotCls: 'bg-emerald-500',
    barGradient: 'from-emerald-400 to-teal-500',
    ringStart: '#10b981',
    ringEnd: '#0d9488',
    minPct: 100,
    Icon: Sparkles,
  },
  SERVED: {
    label: 'Served',
    headline: 'Delivered to your table',
    sub: 'Bon appétit! Enjoy your meal',
    pillCls: 'bg-teal-50 text-teal-800 border-teal-200',
    dotCls: 'bg-teal-500',
    barGradient: 'from-emerald-500 to-teal-500',
    ringStart: '#10b981',
    ringEnd: '#0f766e',
    minPct: 100,
    Icon: Utensils,
  },
};

function formatClockMmSs(secs) {
  const safe = Math.max(0, Math.floor(secs));
  const m = String(Math.floor(safe / 60)).padStart(2, '0');
  const s = String(safe % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function LiveOrderCard({ ord, idx, sym, nowMs, menuItemById }) {
  const stepIdx = Math.max(0, ORDER_STEPS.indexOf(ord.status));
  const stageCfg = ORDER_STAGE_CONFIG[ord.status] || ORDER_STAGE_CONFIG.CONFIRMED;
  const isDone = ord.status === 'READY' || ord.status === 'SERVED';

  const maxPrepMins = (ord.items || []).reduce((acc, it) => {
    const matched = menuItemById.get(it.menuItemId);
    const prep = Number(matched?.prepTimeMins || 12);
    return Math.max(acc, prep);
  }, 12);
  const estPrepMins = ord.estimatedPrepMins
    ? Number(ord.estimatedPrepMins)
    : Math.min(45, Math.max(8, maxPrepMins + ((ord.items?.length || 0) > 2 ? 3 : 0)));

  const createdMs = ord.createdAt ? new Date(ord.createdAt).getTime() : nowMs;
  const totalSecs = estPrepMins * 60;
  const elapsedSecs = Math.max(0, Math.floor((nowMs - createdMs) / 1000));
  const remainingSecs = Math.max(0, totalSecs - elapsedSecs);
  const isOvertime = !isDone && remainingSecs === 0;
  const overtimeSecs = Math.max(0, elapsedSecs - totalSecs);

  const elapsedPct = Math.min(96, Math.round((elapsedSecs / totalSecs) * 100));
  const ringPct = isDone ? 100 : isOvertime ? 96 : Math.max(stageCfg.minPct, elapsedPct);

  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - ringPct / 100);
  const angleRad = ((ringPct / 100) * 360 - 90) * (Math.PI / 180);
  const tipX = 60 + radius * Math.cos(angleRad);
  const tipY = 60 + radius * Math.sin(angleRad);

  const placedTimeStr = ord.createdAt
    ? new Date(ord.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : 'Just now';
  const elapsedMinStr = `${Math.floor(elapsedSecs / 60)}m ${String(elapsedSecs % 60).padStart(2, '0')}s`;
  const gradId = `orderRingGrad-${ord.id}`;

  return (
    <div
      style={{ animationDelay: `${idx * 65}ms` }}
      className="animate-fade-slide-up relative overflow-hidden rounded-2xl bg-white border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow"
    >
      {/* Subtle top accent progress strip */}
      <div className="h-1 w-full bg-slate-100 overflow-hidden">
        <div
          className={`h-full bg-gradient-to-r ${stageCfg.barGradient} transition-all duration-700`}
          style={{ width: `${ringPct}%` }}
        />
      </div>

      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4">
          {/* Animated Graphic Countdown Timer Ring */}
          <div className="flex items-center gap-4 flex-1 min-w-0">
            <div className="relative w-24 h-24 sm:w-[104px] sm:h-[104px] shrink-0 flex items-center justify-center">
              {/* Soft outer ambient glow */}
              <div
                className={`absolute inset-2 rounded-full blur-md opacity-30 transition-colors duration-500 ${
                  isDone ? 'bg-emerald-400' : 'bg-orange-400'
                } ${!isDone ? 'animate-pulse' : ''}`}
              />
              <svg viewBox="0 0 120 120" className="w-full h-full relative z-10 overflow-visible">
                <defs>
                  <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor={stageCfg.ringStart} />
                    <stop offset="100%" stopColor={stageCfg.ringEnd} />
                  </linearGradient>
                </defs>

                {/* Rotating orbital tick dial when active */}
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="none"
                  stroke={isDone ? '#a7f3d0' : '#fed7aa'}
                  strokeWidth="1.5"
                  strokeDasharray="2.5 5.5"
                  className={!isDone ? 'origin-center animate-[spin_22s_linear_infinite]' : ''}
                />

                {/* Inner dial backdrop */}
                <circle cx="60" cy="60" r="44" fill="#ffffff" stroke="#f1f5f9" strokeWidth="8.5" />

                {/* Animated Progress Arc */}
                <circle
                  cx="60"
                  cy="60"
                  r={radius}
                  fill="none"
                  stroke={`url(#${gradId})`}
                  strokeWidth="8.5"
                  strokeLinecap="round"
                  strokeDasharray={circumference}
                  strokeDashoffset={dashOffset}
                  transform="rotate(-90 60 60)"
                  className="transition-all duration-700 ease-out"
                />

                {/* Live Glowing Orbiting Tip Marker */}
                {!isDone && (
                  <g>
                    <circle cx={tipX} cy={tipY} r="7" fill={stageCfg.ringEnd} fillOpacity="0.25" />
                    <circle cx={tipX} cy={tipY} r="4.2" fill="#ffffff" stroke={stageCfg.ringEnd} strokeWidth="2.5" />
                  </g>
                )}
              </svg>

              {/* Center Digital Readout */}
              <div className="absolute inset-0 flex flex-col items-center justify-center z-20 text-center pointer-events-none">
                <span
                  className={`text-[9px] font-extrabold uppercase tracking-wider ${
                    isDone ? 'text-emerald-600' : isOvertime ? 'text-rose-600' : 'text-slate-400'
                  }`}
                >
                  {ord.status === 'SERVED'
                    ? 'Served'
                    : ord.status === 'READY'
                    ? 'Ready!'
                    : isOvertime
                    ? 'Plating'
                    : 'ETA Left'}
                </span>

                {isDone ? (
                  <span className="mt-0.5 w-7 h-7 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center animate-scale-pop">
                    <Check className="w-4 h-4 stroke-[3]" />
                  </span>
                ) : (
                  <span className="font-display font-extrabold text-lg sm:text-[19px] leading-tight tracking-tight text-slate-900 tabular-nums">
                    {isOvertime ? `+${formatClockMmSs(overtimeSecs)}` : formatClockMmSs(remainingSecs)}
                  </span>
                )}

                <span className="text-[9px] font-semibold text-slate-400 tabular-nums">
                  {isDone ? elapsedMinStr : `~${estPrepMins}m est`}
                </span>
              </div>



            </div>

            {/* Order Header + Live Kitchen Narrative */}
            <div className="min-w-0 flex-1 space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-display font-extrabold text-base text-slate-900 tracking-tight">
                  {ord.orderNumber}
                </span>
                <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-extrabold tabular-nums">
                  {sym}{Number(ord.subtotal).toFixed(0)}
                </span>
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${stageCfg.pillCls}`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${stageCfg.dotCls} ${!isDone ? 'animate-ping' : ''}`} />
                  {ord.status}
                </span>
              </div>

              <div>
                <p className="text-sm font-bold text-slate-900 leading-snug">{stageCfg.headline}</p>
                <p className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-0.5 mt-0.5">
                  <span>{stageCfg.sub}</span>
                  <span className="text-slate-300">•</span>
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-slate-400" />
                    Placed {placedTimeStr} ({elapsedMinStr} ago)
                  </span>
                </p>
              </div>



            </div>
          </div>

          {/* Right Side Quick Live ETA Chip on Desktop */}
          <div className="hidden md:flex flex-col items-end text-right shrink-0">
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-br from-slate-50 to-orange-50/70 border border-orange-100 text-xs font-bold text-slate-700">
              <Timer className="w-3.5 h-3.5 text-brand-600" />
              {isDone
                ? 'Served fresh'
                : isOvertime
                ? 'Arriving any moment'
                : `Ready in ~${Math.max(1, Math.ceil(remainingSecs / 60))} min`}
            </span>
            <span className="text-[11px] text-slate-400 font-medium mt-1">
              {ord.items?.reduce((s, it) => s + Number(it.quantity || 1), 0) || 0} item(s) in KOT
            </span>
          </div>
        </div>

        {/* Ordered Items Strip with Thumbnails */}
        {ord.items?.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {ord.items.map((item) => {
              const matched = menuItemById.get(item.menuItemId);
              return (
                <div
                  key={item.id}
                  className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1.5 rounded-xl bg-slate-50/90 border border-slate-200/80 text-xs"
                >
                  {matched?.imageUrl ? (
                    <img
                      src={matched.imageUrl}
                      alt={item.itemName}
                      className="w-6 h-6 rounded-lg object-cover shrink-0 border border-slate-200"
                    />
                  ) : (
                    <span className="w-6 h-6 rounded-lg bg-orange-100 text-brand-600 flex items-center justify-center shrink-0">
                      <Utensils className="w-3 h-3" />
                    </span>
                  )}
                  <span className="font-extrabold text-brand-600">{item.quantity}×</span>
                  <span className="font-semibold text-slate-800">
                    {item.itemName}
                    {item.variantName ? <span className="text-slate-400 font-normal"> ({item.variantName})</span> : ''}
                  </span>
                </div>
              );
            })}
          </div>
        )}

        {/* 4-Stage Animated Horizontal Pipeline Stepper */}
        <div className="pt-2 pb-1">
          <div className="relative px-4 sm:px-6">
            {/* Connector Rail Background */}
            <div className="absolute left-8 right-8 top-4 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className={`relative h-full rounded-full bg-gradient-to-r ${stageCfg.barGradient} transition-all duration-700 ease-out overflow-hidden`}
                style={{ width: `${(stepIdx / (ORDER_STEPS.length - 1)) * 100}%` }}
              >
                {!isDone && (
                  <span className="absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-white/50 to-transparent animate-shimmer" />
                )}
              </div>



            </div>

            {/* Stage Nodes (5 Stages: Received -> Confirmed -> Preparing -> Ready -> Served) */}
            <div className="relative grid grid-cols-5 gap-1">
              {ORDER_STEPS.map((st, sIdx) => {
                const stMeta = ORDER_STAGE_CONFIG[st] || ORDER_STAGE_CONFIG.CONFIRMED;
                const StepIcon = stMeta.Icon;
                const isCompleted = sIdx < stepIdx || (isDone && sIdx <= stepIdx);
                const isCurrent = sIdx === stepIdx && !isDone;
                const tsMap = {
                  PENDING: ord.createdAt,
                  CONFIRMED: ord.confirmedAt || ord.createdAt,
                  PREPARING: ord.preparingAt,
                  READY: ord.readyAt,
                  SERVED: ord.servedAt,
                };
                const ts = tsMap[st];
                return (
                  <div key={st} className="flex flex-col items-center text-center">
                    <div className="relative flex items-center justify-center">
                      {isCurrent && (
                        <span className="absolute w-9 h-9 rounded-full bg-brand-500/25 animate-ping" />
                      )}
                      <div
                        className={`relative z-10 w-8 h-8 rounded-full flex items-center justify-center border-2 transition-all duration-500 ${
                          isCompleted
                            ? 'bg-gradient-to-br from-emerald-500 to-teal-600 border-emerald-500 text-white shadow-sm shadow-emerald-500/30'
                            : isCurrent
                            ? 'bg-gradient-to-br from-brand-500 to-amber-500 border-white text-white shadow-md shadow-orange-500/35 scale-110'
                            : 'bg-white border-slate-200 text-slate-400'
                        }`}
                      >
                        {isCompleted && !isCurrent ? (
                          <Check className="w-4 h-4 stroke-[2.75]" />
                        ) : (
                          <StepIcon className="w-3.5 h-3.5" />
                        )}
                      </div>
                    </div>
                    <span
                      className={`mt-1.5 text-[10px] sm:text-[11px] font-extrabold tracking-wide uppercase transition-colors ${
                        isCurrent
                          ? 'text-brand-700'
                          : isCompleted
                          ? 'text-emerald-700'
                          : 'text-slate-400'
                      }`}
                    >
                      {stMeta.label}
                    </span>
                    {ts && (isCompleted || isCurrent) && (
                      <span className="text-[9px] text-slate-400 tabular-nums">
                        {new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function DietMark({ type }) {
  const isVeg = type === 'VEG' || type === 'VEGAN';
  const isEgg = type === 'EGG';
  return (
    <span
      title={type}
      className={`w-4 h-4 rounded-[4px] border-2 inline-flex items-center justify-center shrink-0 bg-white ${
        isVeg ? 'border-emerald-600' : isEgg ? 'border-amber-500' : 'border-rose-600'
      }`}
    >
      <span
        className={`w-2 h-2 rounded-full ${
          isVeg ? 'bg-emerald-600' : isEgg ? 'bg-amber-500' : 'bg-rose-600'
        }`}
      />
    </span>
  );
}

export function CustomerQrPage() {
  const { token } = useParams();
  const { t, i18n } = useTranslation();
  const qc = useQueryClient();

  const [cart, setCart] = useState([]);
  const [catId, setCatId] = useState('ALL');
  const [subCatId, setSubCatId] = useState('ALL');
  const [dietFilter, setDietFilter] = useState('ALL'); // ALL | VEG | NON_VEG | VEGAN | EGG
  const [spiceFilter, setSpiceFilter] = useState('ALL'); // ALL | MILD | MEDIUM | SPICY
  const [priceRange, setPriceRange] = useState('ALL'); // ALL | UNDER_200 | 200_400 | ABOVE_400
  const [highlightFilter, setHighlightFilter] = useState('ALL'); // ALL | BEST_SELLER | POPULAR | NEW | RECOMMENDED | CHEF_SPECIAL | AVAILABLE_NOW
  const [excludedAllergens, setExcludedAllergens] = useState([]);
  const [dietTagFilter, setDietTagFilter] = useState('ALL');
  const [sortBy, setSortBy] = useState('FEATURED'); // FEATURED | PRICE_ASC | PRICE_DESC | FAST_PREP
  const [showFilters, setShowFilters] = useState(false);

  const [search, setSearch] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(24);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [fbOpen, setFbOpen] = useState(false);
  const [fbForm, setFbForm] = useState({ guestName: '', rating: 5, comment: '' });
  const [fbHoverRating, setFbHoverRating] = useState(0);
  const [fbTags, setFbTags] = useState([]);
  const [fbSuccess, setFbSuccess] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [selVarId, setSelVarId] = useState(null);
  const [selAddonIds, setSelAddonIds] = useState([]);
  const [detailQty, setDetailQty] = useState(1);
  const [detailNote, setDetailNote] = useState('');
  const [detailSpice, setDetailSpice] = useState('');
  const [wifiOpen, setWifiOpen] = useState(false);
  const [wifiPassShown, setWifiPassShown] = useState(false);
  const [wifiCopied, setWifiCopied] = useState(false);
  const [gamesOpen, setGamesOpen] = useState(false);
  const [toast, setToast] = useState('');
  const [toastTone, setToastTone] = useState('emerald');
  const [serviceSheetOpen, setServiceSheetOpen] = useState(null); // null | 'CALL_WAITER' | 'REQUEST_BILL'
  const [selectedWaiterType, setSelectedWaiterType] = useState('CALL_WAITER');
  const [serviceSuccess, setServiceSuccess] = useState(null);
  const [waiterNote, setWaiterNote] = useState('');
  const [billPayMethod, setBillPayMethod] = useState('UPI');
  const [billSplitWays, setBillSplitWays] = useState(1);
  const [billItemsExpanded, setBillItemsExpanded] = useState(false);
  const [reelOpen, setReelOpen] = useState(false);
  const [reelIdx, setReelIdx] = useState(0);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);
  const [showTopBtn, setShowTopBtn] = useState(false);
  const [trackerNowMs, setTrackerNowMs] = useState(() => Date.now());
  const [trackerCollapsed, setTrackerCollapsed] = useState(false);
  const [isSlowLoading, setIsSlowLoading] = useState(false);
  const signatureCarouselRef = useRef(null);
  const catCarouselRef = useRef(null);

  useEffect(() => {
    const onScroll = () => setShowTopBtn(window.scrollY > 420);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['qr-menu', token],
    queryFn: async () => (await api.get(`/public/qr/${token}`)).data.data,
    refetchInterval: 15000,
  });

  useEffect(() => {
    if (!isLoading) {
      setIsSlowLoading(false);
      return undefined;
    }

    const timer = window.setTimeout(() => setIsSlowLoading(true), 8000);
    return () => window.clearTimeout(timer);
  }, [isLoading]);

  const activeOrderCount = data?.session?.orders?.length || 0;
  useEffect(() => {
    if (data?.restaurant) {
      applyTenantBrandingTheme({
        branding: data.restaurant.branding,
        name: data.restaurant.name,
        titleSuffix: 'Digital Menu',
      });
    }
  }, [data?.restaurant]);

  useEffect(() => {
    if (!activeOrderCount) return;
    setTrackerNowMs(Date.now());
    const id = setInterval(() => setTrackerNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, [activeOrderCount]);

  const menuItemById = useMemo(() => {
    const map = new Map();
    for (const it of data?.menuItems || []) map.set(it.id, it);
    return map;
  }, [data?.menuItems]);

  useEffect(() => {
    const restaurantId = data?.restaurant?.id;
    const sessionToken = data?.session?.sessionToken;
    if (!restaurantId) return;

    const socket = getSocket();
    socket.emit('join:menu', { restaurantId });
    if (sessionToken) {
      socket.emit('join:qr_session', { sessionToken });
    }

    const refresh = () => qc.invalidateQueries({ queryKey: ['qr-menu', token] });
    socket.on('menu:updated', refresh);
    socket.on('qr:order_updated', refresh);
    socket.on('qr:bill_updated', refresh);
    socket.on('qr:service_updated', refresh);
    socket.on('qr:game_updated', refresh);
    return () => {
      socket.off('menu:updated', refresh);
      socket.off('qr:order_updated', refresh);
      socket.off('qr:bill_updated', refresh);
      socket.off('qr:service_updated', refresh);
      socket.off('qr:game_updated', refresh);
    };
  }, [data?.restaurant?.id, data?.session?.sessionToken, qc, token]);

  const showToastMsg = (msg, tone = 'emerald') => {
    setToastTone(tone);
    setToast(msg);
    setTimeout(() => setToast(''), 4500);
  };

  const placeOrderMut = useMutation({
    mutationFn: (payload) => api.post(`/public/qr/${token}/orders`, payload),
    onSuccess: (res) => {
      setCart([]);
      setNotes('');
      setCartOpen(false);
      showToastMsg(`Order ${res.data.data.orderNumber} sent to Kitchen!`, 'emerald');
      qc.invalidateQueries({ queryKey: ['qr-menu', token] });
    },
    onError: (err) => {
      showToastMsg(err?.response?.data?.message || 'Could not place order. Please try again.', 'rose');
    },
  });

  const serviceMut = useMutation({
    mutationFn: (payload) => {
      const body = typeof payload === 'string' ? { requestType: payload } : payload;
      return api.post(`/public/qr/${token}/service-request`, body);
    },
    onSuccess: (_res, variables) => {
      const reqType = typeof variables === 'string' ? variables : variables.requestType;
      setServiceSuccess(reqType);
      setWaiterNote('');
      qc.invalidateQueries({ queryKey: ['qr-menu', token] });
      showToastMsg(
        reqType === 'REQUEST_BILL'
          ? 'Bill requested! Our server is bringing your check.'
          : reqType === 'WATER_REFILL'
          ? 'Water refill requested! Server notified.'
          : reqType === 'CUTLERY'
          ? 'Extra cutlery & napkins requested! Server notified.'
          : 'Waiter notified! Someone will be at your table shortly.',
        'emerald'
      );
      setTimeout(() => {
        setServiceSheetOpen(null);
        setServiceSuccess(null);
      }, 1450);
    },
    onError: (err) => {
      showToastMsg(err?.response?.data?.message || 'Unable to reach service desk. Please try again.', 'rose');
    },
  });

  const feedbackMut = useMutation({
    mutationFn: (payload) => api.post(`/public/qr/${token}/feedback`, payload),
    onSuccess: () => {
      setFbSuccess(true);
      setFbForm({ guestName: '', rating: 5, comment: '' });
      setFbTags([]);
      setFbHoverRating(0);
      setToast('Thank you for rating your dining experience!');
      setTimeout(() => setToast(''), 4500);
      setTimeout(() => {
        setFbOpen(false);
        setFbSuccess(false);
      }, 1500);
    },
  });

  const parentCategories = useMemo(
    () => (data?.categories || []).filter((c) => !c.parentId),
    [data]
  );

  const bevMainCat = useMemo(
    () => parentCategories.find((c) => /bev|drink/i.test(c.name) || /bev|drink/i.test(c.slug || '')),
    [parentCategories]
  );

  const bevCatIds = useMemo(
    () =>
      new Set(
        (data?.categories || [])
          .filter((c) => /bev|drink/i.test(c.name) || /bev|drink/i.test(c.slug || ''))
          .map((c) => c.id)
      ),
    [data]
  );

  const subCategoriesForActive = useMemo(() => {
    if (catId !== 'ALL') return (data?.categories || []).filter((c) => c.parentId === Number(catId));
    if (highlightFilter === 'DRINK' && bevMainCat) {
      return (data?.categories || []).filter((c) => c.parentId === bevMainCat.id);
    }
    return [];
  }, [data, catId, highlightFilter, bevMainCat]);

  const filterBarMatches = useMemo(() => {
    const list = data?.menuItems || [];
    const q = search.trim().toLowerCase();
    return list.filter((it) => {
      if (dietFilter !== 'ALL' && it.dietaryType !== dietFilter) return false;
      if (spiceFilter !== 'ALL' && it.spiceLevel !== spiceFilter) return false;

      const price = Number(it.effectivePrice ?? it.basePrice);
      if (priceRange === 'UNDER_200' && price >= 200) return false;
      if (priceRange === '200_400' && (price < 200 || price > 400)) return false;
      if (priceRange === 'ABOVE_400' && price <= 400) return false;

      if (highlightFilter === 'DRINK' && !bevCatIds.has(it.categoryId) && !bevCatIds.has(it.subcategoryId)) {
        return false;
      }
      if (highlightFilter === 'BEST_SELLER' && !it.isBestSeller) return false;
      if (highlightFilter === 'POPULAR' && !it.isPopular) return false;
      if (highlightFilter === 'NEW' && !it.isNewArrival) return false;
      if (highlightFilter === 'RECOMMENDED' && !it.isRecommended) return false;
      if (highlightFilter === 'CHEF_SPECIAL' && !it.isChefSpecial) return false;
      if (highlightFilter === 'AVAILABLE_NOW' && !it.isAvailableNow) return false;

      if (excludedAllergens.length) {
        const itemAllergens = Array.isArray(it.allergens) ? it.allergens : [];
        if (excludedAllergens.some((ex) => itemAllergens.includes(ex))) return false;
      }

      if (dietTagFilter !== 'ALL') {
        const tags = Array.isArray(it.dietaryTags) ? it.dietaryTags : [];
        if (!tags.includes(dietTagFilter)) return false;
      }

      if (q) {
        const hay = `${it.name} ${it.nameHi || ''} ${it.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    data,
    dietFilter,
    spiceFilter,
    priceRange,
    highlightFilter,
    bevCatIds,
    excludedAllergens,
    dietTagFilter,
    search,
  ]);

  const filteredItems = useMemo(() => {
    const base = filterBarMatches.filter((it) => {
      if (catId !== 'ALL' && it.categoryId !== Number(catId)) return false;
      if (subCatId !== 'ALL' && it.subcategoryId !== Number(subCatId)) return false;
      return true;
    });
    if (sortBy === 'PRICE_ASC') {
      return [...base].sort((a, b) => Number(a.effectivePrice ?? a.basePrice) - Number(b.effectivePrice ?? b.basePrice));
    }
    if (sortBy === 'PRICE_DESC') {
      return [...base].sort((a, b) => Number(b.effectivePrice ?? b.basePrice) - Number(a.effectivePrice ?? a.basePrice));
    }
    if (sortBy === 'FAST_PREP') {
      return [...base].sort((a, b) => Number(a.prepTimeMins || 15) - Number(b.prepTimeMins || 15));
    }
    return base;
  }, [filterBarMatches, catId, subCatId, sortBy]);

  const featuredItems = useMemo(() => {
    const items = data?.menuItems || [];
    const priorityOrder = [
      'butter chicken',
      'chicken tandoori',
      'dal makhani',
      'mango lassi',
      'paneer tikka',
      'crispy corn salt & pepper',
      'veg dum biryani',
      'paneer butter masala',
    ];
    const picks = items.filter((i) => i.isChefSpecial || i.isBestSeller || i.isRecommended || i.isPopular);
    const pool = picks.length ? picks : items;
    const sorted = [...pool].sort((a, b) => {
      const ia = priorityOrder.indexOf(a.name.toLowerCase());
      const ib = priorityOrder.indexOf(b.name.toLowerCase());
      if (ia !== -1 && ib !== -1) return ia - ib;
      if (ia !== -1) return -1;
      if (ib !== -1) return 1;
      return 0;
    });
    return sorted.slice(0, 8);
  }, [data]);

  useEffect(() => {
    if (!reelOpen || featuredItems.length === 0) return;
    const timer = setInterval(() => {
      setReelIdx((i) => (i + 1) % featuredItems.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [reelOpen, featuredItems.length]);

  const heroBanners = useMemo(() => {
    const restName = data?.restaurant?.name || 'Spice Garden';
    const words = restName.split(' ');
    const firstWord = words[0];
    const restWords = words.slice(1).join(' ') || 'Kitchen';
    return [
      {
        id: 'welcome',
        eyebrow: 'Welcome to',
        offerBadge: '🎉 Table Special · Flat 15% Off ₹799+',
        titleMain: firstWord,
        titleAccent: restWords,
        subtitle: 'Authentic Flavours • Fresh Ingredients • Unforgettable Taste',
        moodLine1: 'Good Food',
        moodLine2: 'Good Mood',
        image: '/dishes/biryani-naan.jpg',
        ctaLabel: 'Order Now →',
        categoryMatch: 'ALL',
      },
      {
        id: 'tandoori',
        eyebrow: "Chef's Tandoor",
        offerBadge: '🔥 Grill Hour · Save ₹80 on Platter',
        titleMain: 'Chicken',
        titleAccent: 'Tandoori Feast',
        subtitle: 'Smoky Clay-Oven Roasted Chicken • Mint Chutney & Pickled Onions',
        moodLine1: 'Hot Off',
        moodLine2: 'The Grill',
        image: '/dishes/chicken-tandoori.jpg',
        ctaLabel: 'Explore Starters →',
        categoryMatch: 'starter',
      },
      {
        id: 'paneer-tikka',
        eyebrow: 'Charcoal Starter',
        offerBadge: '🍢 Free Mint Dip with Any 2 Starters',
        titleMain: 'Paneer',
        titleAccent: 'Tikka Skewers',
        subtitle: 'Spiced Yogurt-Marinated Cottage Cheese Charred Over Live Coals',
        moodLine1: 'Pure Veg',
        moodLine2: 'Delight',
        image: '/dishes/paneer-tikka.jpg',
        ctaLabel: 'View Starters →',
        categoryMatch: 'starter',
      },
      {
        id: 'butter-chicken',
        eyebrow: 'Most Loved Dish',
        offerBadge: '🍛 Combo · Free Butter Naan Included',
        titleMain: 'Velvety',
        titleAccent: 'Butter Chicken',
        subtitle: 'Tandoori Tikka Simmered in Rich Creamy Tomato Makhani Gravy',
        moodLine1: 'Rich &',
        moodLine2: 'Creamy',
        image: '/dishes/real/butter-chicken-01.jpg',
        ctaLabel: 'Order Curries →',
        categoryMatch: 'curr',
      },
      {
        id: 'dal-makhani',
        eyebrow: 'Heritage Recipe',
        offerBadge: '⭐ Signature Pick · Just ₹290',
        titleMain: 'Slow-Cooked',
        titleAccent: 'Dal Makhani',
        subtitle: '24-Hour Simmered Black Lentils Finished With White Butter & Cream',
        moodLine1: 'Classic',
        moodLine2: 'Comfort',
        image: '/dishes/real/dal-makhani-01.jpg',
        ctaLabel: 'View Curries →',
        categoryMatch: 'curr',
      },
      {
        id: 'paneer-masala',
        eyebrow: 'Family Favorite',
        offerBadge: '👨‍👩‍👧 Family Feast · Save ₹120 on 2 Mains',
        titleMain: 'Royal',
        titleAccent: 'Paneer Masala',
        subtitle: 'Soft Cottage Cheese Cubes in Silky Cashew-Spiced Gravy',
        moodLine1: 'Royal',
        moodLine2: 'Flavours',
        image: '/dishes/real/paneer-curry-01.jpg',
        ctaLabel: 'Explore Mains →',
        categoryMatch: 'curr',
      },
      {
        id: 'biryani',
        eyebrow: 'Dum Sealed Pot',
        offerBadge: '🍚 Free Raita & Mirchi Salan',
        titleMain: 'Hyderabadi',
        titleAccent: 'Dum Biryani',
        subtitle: 'Saffron-Infused Aged Basmati Layered With Aromatic Spices',
        moodLine1: 'Royal',
        moodLine2: 'Aroma',
        image: '/dishes/real/chicken-biryani-01.jpg',
        ctaLabel: 'Order Biryani →',
        categoryMatch: 'biryani',
      },
      {
        id: 'breads',
        eyebrow: 'Fresh From Tandoor',
        offerBadge: '🫓 Bread Basket · 20% Off 4+ Naans',
        titleMain: 'Garlic',
        titleAccent: 'Butter Naan',
        subtitle: 'Crisp Blistered Flatbread Brushed With Roasted Garlic & Ghee',
        moodLine1: 'Warm &',
        moodLine2: 'Fluffy',
        image: '/dishes/real/naan-01.jpg',
        ctaLabel: 'Browse Breads →',
        categoryMatch: 'biryani',
      },
      {
        id: 'drinks',
        eyebrow: 'Refresh & Cool',
        offerBadge: '🍹 Happy Hours · Buy 1 Get 1 Cooler',
        titleMain: 'Alphonso',
        titleAccent: 'Mango Lassi',
        subtitle: 'Chilled Yogurt Smoothies, Virgin Mint Mojitos & Spiced Iced Teas',
        moodLine1: 'Sip &',
        moodLine2: 'Unwind',
        image: '/dishes/real/mango-lassi-01.jpg',
        ctaLabel: 'Explore Drinks →',
        categoryMatch: 'bev',
      },
      {
        id: 'desserts',
        eyebrow: 'Sweet Finale',
        offerBadge: '🍮 Free Gulab Jamun on Orders ₹999+',
        titleMain: 'Warm',
        titleAccent: 'Gulab Jamun',
        subtitle: 'Cardamom Khoya Dumplings, Saffron Rasmalai & Pistachio Kulfi',
        moodLine1: 'Sweet',
        moodLine2: 'Finish',
        image: '/dishes/real/gulab-jamun-01.jpg',
        ctaLabel: 'View Desserts →',
        categoryMatch: 'dessert',
      },
    ];
  }, [data?.restaurant?.name]);

  useEffect(() => {
    if (bannerPaused || heroBanners.length <= 1) return;
    const timer = setInterval(() => {
      setBannerIdx((prev) => (prev + 1) % heroBanners.length);
    }, 4500);
    return () => clearInterval(timer);
  }, [bannerPaused, heroBanners.length]);

  const openDetailModal = (it) => {
    const defVar = it.variants?.find((v) => v.isDefault) || it.variants?.[0] || null;
    setSelVarId(defVar?.id || null);
    setSelAddonIds([]);
    setDetailQty(1);
    setDetailNote('');
    setDetailSpice('');
    setDetailItem(it);
  };

  const addItemToCart = (it, variant = null, addons = [], qty = 1, itemNote = '', spicePref = '') => {
    const base = variant ? Number(variant.price) : Number(it.effectivePrice ?? it.basePrice);
    const addonTotal = addons.reduce((s, a) => s + Number(a.price), 0);
    const price = base + addonTotal;
    const key = `${it.id}-${variant?.id || 0}-${addons.map((a) => a.id).sort().join(',')}-${spicePref}-${itemNote}`;
    const displayName = i18n.language === 'hi' && it.nameHi ? it.nameHi : it.name;

    setCart((prev) => {
      const idx = prev.findIndex((c) => c.key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].qty += qty;
        return next;
      }
      return [
        ...prev,
        {
          key,
          menuItemId: it.id,
          variantId: variant?.id || null,
          variantName: variant?.name || null,
          addonOptionIds: addons.map((a) => a.id),
          addonNames: addons.map((a) => a.name),
          name: displayName,
          imageUrl: it.imageUrl || null,
          spicePreference: spicePref || '',
          notes: itemNote || '',
          price,
          qty,
        },
      ];
    });
  };

  const addComboToCart = (combo) => {
    const comboItems = combo.items || [];
    if (!comboItems.length) return;
    for (const ci of comboItems) {
      if (!ci.menuItem) continue;
      addItemToCart(
        ci.menuItem,
        null,
        [],
        ci.quantity || 1,
        `Combo: ${combo.name}${combo.code ? ` (${combo.code})` : ''}`,
        ''
      );
    }
    showToastMsg(`Added "${combo.name}" to your order cart!`, 'emerald');
  };

  if (isLoading) {
    return (
      <div className="bg-slate-50 px-4 py-8 sm:px-6 sm:py-12">
        <div className="mx-auto max-w-4xl">
          <section
            role="status"
            aria-live="polite"
            className="relative isolate overflow-hidden rounded-[2rem] border border-orange-100 bg-white px-5 py-6 shadow-[0_18px_55px_rgba(124,45,18,0.12)] sm:px-8 sm:py-7"
          >
            <div className="pointer-events-none absolute -left-12 -top-16 h-40 w-40 rounded-full bg-orange-200/40 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-20 -right-10 h-48 w-48 rounded-full bg-amber-200/50 blur-3xl" />

            <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:gap-6">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center rounded-full border-4 border-orange-100 bg-gradient-to-br from-orange-50 to-amber-100 sm:h-24 sm:w-24">
                <span className="absolute inset-[-5px] rounded-full border-2 border-transparent border-t-orange-500 border-r-amber-400 animate-spin" />
                <ChefHat className="h-10 w-10 text-orange-600 sm:h-12 sm:w-12" />
                <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-md">
                  <Utensils className="h-4 w-4" />
                </span>
              </div>

              <div className="min-w-0 flex-1 text-center sm:text-left">
                <h2 className="text-xl font-black tracking-tight text-slate-950 sm:text-2xl">
                  Preparing your <span className="bg-gradient-to-r from-orange-600 to-amber-500 bg-clip-text text-transparent">table menu</span>
                </h2>
                <p className="mt-1.5 text-sm font-medium text-slate-500 sm:text-base">
                  Loading menu items, prices and table details
                  <span className="ml-1 inline-flex items-center gap-1" aria-hidden="true">
                    <span className="h-1 w-1 animate-bounce rounded-full bg-orange-500" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-orange-500 [animation-delay:120ms]" />
                    <span className="h-1 w-1 animate-bounce rounded-full bg-orange-500 [animation-delay:240ms]" />
                  </span>
                </p>

                <div
                  role="progressbar"
                  aria-label="Loading menu"
                  aria-valuetext="Loading menu items"
                  className="mt-5 h-2.5 overflow-hidden rounded-full bg-orange-100"
                >
                  <span className="block h-full w-2/5 rounded-full bg-gradient-to-r from-orange-600 via-orange-400 to-amber-300 shadow-[0_0_14px_rgba(249,115,22,0.55)] animate-shimmer" />
                </div>

                {isSlowLoading && (
                  <div className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 sm:justify-start">
                    <p className="text-xs font-medium text-amber-700">
                      This is taking longer than usual. Check your connection or try again.
                    </p>
                    <button
                      type="button"
                      onClick={() => refetch()}
                      className="text-xs font-extrabold text-brand-700 underline underline-offset-2"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>

              <div aria-hidden="true" className="relative hidden h-24 w-24 shrink-0 items-center justify-center sm:flex">
                <div className="absolute inset-0 rounded-full bg-orange-100/80 blur-md" />
                <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-orange-200 bg-white shadow-inner">
                  <Utensils className="h-9 w-9 text-orange-500" />
                </div>
                <span className="absolute right-0 top-0 flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-orange-500 to-amber-400 text-white shadow-lg shadow-orange-500/25">
                  <Flame className="h-5 w-5" />
                </span>
              </div>
            </div>
          </section>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <Card className="p-8 max-w-md text-center space-y-2">
          <p className="text-rose-600 font-extrabold text-lg">Unable to load this menu</p>
          <p className="text-sm text-slate-500">
            {error.response?.data?.message || 'Check your connection and try again.'}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="mt-3 text-sm font-extrabold text-brand-700 underline underline-offset-2"
          >
            Try again
          </button>
        </Card>
      </div>
    );
  }

  const sym = data.restaurant.currencySymbol || '₹';
  const cartSubtotal = cart.reduce((s, c) => s + c.price * c.qty, 0);
  const cartQty = cart.reduce((s, c) => s + c.qty, 0);
  const totalTaxPct = (data.taxRates || []).reduce((s, tRate) => s + Number(tRate.ratePercent || 0), 0);
  const estTax = (cartSubtotal * totalTaxPct) / 100;
  const estTotal = cartSubtotal + estTax;

  const detailUnitPrice = (() => {
    if (!detailItem) return 0;
    const v = detailItem.variants?.find((x) => x.id === selVarId);
    const base = v ? Number(v.price) : Number(detailItem.effectivePrice ?? detailItem.basePrice);
    const opts = detailItem.addonLinks?.flatMap((l) => l.addonGroup.options) || [];
    const addTotal = opts.filter((o) => selAddonIds.includes(o.id)).reduce((s, o) => s + Number(o.price), 0);
    return (base + addTotal) * detailQty;
  })();

  const activeFiltersCount =
    (dietFilter !== 'ALL' ? 1 : 0) +
    (spiceFilter !== 'ALL' ? 1 : 0) +
    (priceRange !== 'ALL' ? 1 : 0) +
    (highlightFilter !== 'ALL' ? 1 : 0) +
    (dietTagFilter !== 'ALL' ? 1 : 0) +
    (sortBy !== 'FEATURED' ? 1 : 0) +
    excludedAllergens.length;

  const resetAllFilters = () => {
    setDietFilter('ALL');
    setSpiceFilter('ALL');
    setPriceRange('ALL');
    setHighlightFilter('ALL');
    setDietTagFilter('ALL');
    setSortBy('FEATURED');
    setExcludedAllergens([]);
    setVisibleLimit(24);
  };

  const qrBrand = data?.restaurant?.branding || {};
  const qrLogoSrc = resolveAssetUrl(qrBrand.logoUrl || data?.restaurant?.logoUrl);
  const qrCoverSrc = qrBrand.qrShowCover !== false ? resolveAssetUrl(qrBrand.coverImageUrl) : '';
  const qrPrimary = qrBrand.primaryColor || '#F97316';
  const qrSecondary = qrBrand.secondaryColor || '#0E0B09';

  return (
    <div className="min-h-screen bg-[#fffaf5] pb-32 overflow-x-hidden" style={{ fontFamily: qrBrand.fontFamily || undefined }}>
      {/* Top Navbar + Slim Auto-Sliding Multi-Banner Hero */}
      <header
        onMouseEnter={() => setBannerPaused(true)}
        onMouseLeave={() => setBannerPaused(false)}
        style={{ backgroundColor: qrSecondary }}
        className="relative overflow-hidden text-white group/hero"
      >
        {/* Sleek Top Navigation Bar */}
        <div
          className="relative z-20 border-b border-white/10 backdrop-blur-md"
          style={{ backgroundColor: `${qrSecondary}e6` }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-10 sm:h-11 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 min-w-0">
              {qrLogoSrc ? (
                <img
                  src={qrLogoSrc}
                  alt={data.restaurant.name}
                  className="w-7 h-7 rounded-lg object-cover bg-white p-0.5 shadow-md ring-1 ring-white/25 shrink-0"
                />
              ) : (
                <div
                  className="w-7 h-7 rounded-lg flex items-center justify-center font-extrabold text-sm shadow-md ring-1 ring-white/25 shrink-0 text-white"
                  style={{ background: `linear-gradient(135deg, ${qrPrimary}, #f59e0b)` }}
                >
                  {data.restaurant.name.slice(0, 1)}
                </div>
              )}
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="font-extrabold text-sm sm:text-base tracking-tight whitespace-nowrap">
                  <span className="text-white">{data.restaurant.name.split(' ')[0]} </span>
                  <span style={{ color: qrPrimary }}>{data.restaurant.name.split(' ').slice(1).join(' ') || 'Dining'}</span>
                </span>
                <span className="hidden lg:inline-flex items-center gap-1.5 text-[11px] text-slate-300 truncate border-l border-white/15 pl-2.5">
                  <MapPin className="w-3 h-3 text-slate-300 shrink-0" />
                  <span className="truncate">
                    {data.branch.name}{data.branch.address ? ` • ${data.branch.address}` : ''}
                  </span>
                  <ChevronRight className="w-3 h-3 rotate-90 text-slate-400" />
                </span>
              </div>



            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => i18n.changeLanguage(i18n.language === 'hi' ? 'en' : 'hi')}
                className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/10 hover:bg-white/20 active:scale-95 border border-white/15 text-[11px] font-bold transition-all"
              >
                <Globe className="w-3 h-3 text-slate-200" />
                <span>{i18n.language === 'hi' ? 'हिंदी' : 'EN'}</span>
                <ChevronRight className="w-3 h-3 rotate-90 text-slate-300" />
              </button>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#0f2419]/90 border border-emerald-500/35 text-emerald-300 text-[11px] font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="hidden sm:inline">Live Kitchen Sync</span>
                <span className="sm:hidden">Live</span>
              </span>
              <button
                onClick={() => (cartQty > 0 ? setCartOpen(true) : setFbOpen(true))}
                aria-label="Guest Account & Cart"
                className="w-7 h-7 rounded-full bg-white hover:bg-orange-50 text-slate-900 flex items-center justify-center relative transition-all active:scale-95 shadow-md"
              >
                {cartQty > 0 ? <ShoppingBag className="w-3.5 h-3.5 text-brand-600" /> : <User className="w-3.5 h-3.5 text-slate-800" />}
                {cartQty > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-orange-600 text-white text-[10px] font-extrabold flex items-center justify-center">
                    {cartQty}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Sliding Multi-Banner Track */}
        <div className="relative overflow-hidden">
          <div
            className="flex transition-transform duration-700 ease-out"
            style={{ transform: `translateX(-${bannerIdx * 100}%)` }}
          >
            {heroBanners.map((b, idx) => (
              <div key={b.id} className="min-w-full relative overflow-hidden">
                {/* Translucent Soft Food Ambiance Backdrop */}
                <div className="absolute inset-0 pointer-events-none">
                  <img
                    src={qrCoverSrc || b.image}
                    alt=""
                    className="w-full h-full object-cover object-center opacity-45 blur-[2px] scale-110 brightness-110 saturate-125"
                  />
                  <div className="absolute inset-0 bg-gradient-to-r from-[#0e0b09]/92 via-[#120d0a]/60 to-[#140e0a]/45" />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-black/20" />
                  <div className="animate-float-slow absolute -left-20 top-4 w-56 h-56 rounded-full bg-orange-500/20 blur-3xl" />
                  <div className="hidden md:block absolute right-[20%] top-[18%] w-24 h-24 rounded-full bg-white/15 blur-2xl animate-steam" />
                </div>

                {/* Slim Hero Editorial Copy */}
                <div className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 pt-2.5 pb-8 sm:pt-3 sm:pb-9 flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
                  <div className="space-y-1.5 max-w-xl">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/95">
                      <span className="w-5 h-px bg-amber-300/60" />
                      <span style={{ fontFamily: "'Caveat', cursive" }} className="text-base text-amber-200 leading-none">
                        {b.eyebrow}
                      </span>
                      <span className="w-5 h-px bg-amber-300/60" />
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-gradient-to-r from-orange-500/90 to-amber-500/90 text-white text-[10px] font-extrabold shadow-sm">
                        {b.offerBadge}
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-semibold text-orange-200">
                        <Utensils className="w-2.5 h-2.5 text-orange-400" />
                        {t('qr.table')} {data.table.tableNumber}
                      </span>
                    </div>

                    <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight leading-none flex flex-wrap items-baseline gap-x-2">
                      <span className="italic text-white drop-shadow">{b.titleMain}</span>
                      <span className="relative inline-block">
                        <span
                          style={{ fontFamily: "'Caveat', cursive" }}
                          className="text-3xl sm:text-4xl font-bold bg-gradient-to-r from-orange-400 via-amber-400 to-orange-500 bg-clip-text text-transparent pr-2 drop-shadow"
                        >
                          {b.titleAccent}
                        </span>
                        <svg viewBox="0 0 220 10" className="w-full h-2 -mt-0.5 overflow-visible">
                          <path
                            d="M4 7 Q110 1 216 5"
                            fill="none"
                            stroke="url(#heroUnderline)"
                            strokeWidth="3"
                            strokeLinecap="round"
                          />
                          <defs>
                            <linearGradient id="heroUnderline" x1="0%" y1="0%" x2="100%" y2="0%">
                              <stop offset="0%" stopColor="#f97316" />
                              <stop offset="100%" stopColor="#fbbf24" />
                            </linearGradient>
                          </defs>
                        </svg>
                      </span>
                    </h1>

                    <p className="text-[11px] sm:text-xs text-slate-200/95 tracking-wide">
                      {b.subtitle}
                    </p>

                    <div className="flex flex-wrap items-center gap-2 pt-0.5">
                      <button
                        onClick={() => {
                          if (b.categoryMatch === 'ALL') {
                            setCatId('ALL');
                          } else {
                            const matchedCat = parentCategories.find((c) =>
                              c.name.toLowerCase().includes(b.categoryMatch)
                            );
                            if (matchedCat) {
                              setCatId(matchedCat.id);
                              setSubCatId('ALL');
                            }
                          }
                          document.getElementById('menu-catalog')?.scrollIntoView({ behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 text-white text-[11px] sm:text-xs font-extrabold shadow-md shadow-orange-500/40 transition-all hover:-translate-y-0.5 active:scale-95"
                      >
                        <Utensils className="w-3 h-3" />
                        {b.ctaLabel}
                      </button>
                      <button
                        onClick={() => {
                          setReelIdx(0);
                          setReelOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/55 hover:bg-black/75 backdrop-blur-md border border-white/25 text-white text-[11px] sm:text-xs font-bold transition-all hover:-translate-y-0.5 active:scale-95"
                      >
                        <span className="w-3.5 h-3.5 rounded-full bg-white text-slate-900 flex items-center justify-center">
                          <Play className="w-2 h-2 fill-current ml-0.5" />
                        </span>
                        Watch Menu
                      </button>
                    </div>
                  </div>

                  <div className="hidden md:flex items-center gap-5 pr-8 select-none">
                    <p
                      style={{ fontFamily: "'Caveat', cursive" }}
                      className="text-2xl lg:text-3xl text-white/95 drop-shadow-lg -rotate-6 leading-[1.02] text-right animate-float-slow"
                    >
                      {b.moodLine1}
                      <br />
                      {b.moodLine2}{' '}
                      <Heart className="inline w-4 h-4 text-orange-400 stroke-[2.2] ml-0.5 -mt-0.5" />
                    </p>
                    <div className="relative w-48 lg:w-60 h-28 lg:h-32 rounded-2xl overflow-hidden shadow-2xl shadow-black/50 ring-2 ring-amber-300/45 rotate-1 group-hover/hero:rotate-0 transition-transform duration-700 shrink-0 bg-slate-900">
                      <img
                        src={b.image}
                        alt={b.titleAccent}
                        className={`w-full h-full object-cover transition-transform duration-[4500ms] ease-out ${
                          bannerIdx === idx ? 'scale-105' : 'scale-100'
                        }`}
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Left / Right Banner Arrows */}
          <button
            type="button"
            aria-label="Previous banner"
            onClick={() => setBannerIdx((i) => (i - 1 + heroBanners.length) % heroBanners.length)}
            className="hidden md:flex opacity-0 group-hover/hero:opacity-100 absolute left-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white items-center justify-center backdrop-blur-sm transition-all"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Next banner"
            onClick={() => setBannerIdx((i) => (i + 1) % heroBanners.length)}
            className="hidden md:flex opacity-0 group-hover/hero:opacity-100 absolute right-3 top-1/2 -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-black/45 hover:bg-black/75 border border-white/20 text-white items-center justify-center backdrop-blur-sm transition-all"
          >
            <ChevronRight className="w-4 h-4" />
          </button>

          {/* Sliding Banner Indicator Pills */}
          <div className="absolute bottom-7 sm:bottom-8 right-4 sm:right-8 z-20 flex items-center gap-1.5 bg-black/35 backdrop-blur-sm px-2.5 py-1 rounded-full border border-white/10">
            <span className="text-[10px] font-bold text-amber-200/90 mr-1 tabular-nums">
              {bannerIdx + 1}/{heroBanners.length}
            </span>
            {heroBanners.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                aria-label={`Show banner ${idx + 1}: ${b.titleAccent}`}
                onClick={() => setBannerIdx(idx)}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  bannerIdx === idx
                    ? 'w-5 bg-gradient-to-r from-orange-400 to-amber-300 shadow'
                    : 'w-1.5 bg-white/40 hover:bg-white/75'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Dual-Layer Orange Swoosh + Smooth White Arch Transition */}
        <div className="relative z-10 -mt-5 overflow-hidden leading-none pointer-events-none">
          <svg viewBox="0 0 1440 52" preserveAspectRatio="none" className="w-full h-6 sm:h-7">
            <path d="M0,6 Q180,42 480,36 L0,52 Z" fill="#ea580c" opacity="0.95" />
            <path d="M1440,5 Q1230,40 940,34 L1440,52 Z" fill="#f97316" opacity="0.95" />
            <path d="M0,34 C380,8 1060,8 1440,34 L1440,52 L0,52 Z" fill="#fffaf5" />
          </svg>
        </div>
      </header>

      {/* Overlapping Floating 3-Action Service Capsule */}
      {(() => {
        const activeServiceRequests = data.session?.serviceRequests || [];
        const activeWaiterReq = activeServiceRequests.find((r) => r.requestType !== 'REQUEST_BILL');
        const activeBillReq =
          activeServiceRequests.find((r) => r.requestType === 'REQUEST_BILL') ||
          (data.session?.status === 'BILL_REQUESTED' ? { id: 'session-bill', requestType: 'REQUEST_BILL', status: 'PENDING' } : null);

        return (
          <>
            <div className="relative z-20 max-w-3xl mx-auto px-4 -mt-5 sm:-mt-6">
              <div className="bg-white rounded-2xl sm:rounded-full shadow-[0_10px_24px_rgba(124,45,18,0.1)] border border-orange-100/70 grid grid-cols-3 px-1 sm:px-2 py-0.5 overflow-hidden animate-scale-pop">
                <button
                  type="button"
                  disabled={serviceMut.isPending}
                  onClick={() => {
                    setServiceSuccess(null);
                    setSelectedWaiterType('CALL_WAITER');
                    setServiceSheetOpen('CALL_WAITER');
                  }}
                  className="group relative flex items-center justify-center gap-2 px-2 sm:px-3 py-1.5 rounded-full hover:bg-orange-50/70 transition-colors active:scale-[0.98] disabled:opacity-60"
                >
                  <span className="relative w-7 h-7 rounded-full bg-gradient-to-br from-orange-400 to-orange-600 text-white flex items-center justify-center shadow-sm shadow-orange-500/25 group-hover:scale-110 transition-transform shrink-0">
                    <Bell className={`w-3.5 h-3.5 ${activeWaiterReq ? 'animate-bounce' : ''}`} />
                    {activeWaiterReq && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-amber-300 ring-2 ring-white animate-ping" />
                    )}
                  </span>
                  <span className="text-left min-w-0">
                    <span className="block text-xs font-extrabold text-slate-900 truncate">{t('qr.callWaiter')}</span>
                    <span
                      className={`hidden sm:block text-[10px] leading-tight truncate ${
                        activeWaiterReq ? 'text-brand-600 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {activeWaiterReq?.status === 'ACKNOWLEDGED'
                        ? 'Waiter on the way'
                        : activeWaiterReq
                        ? 'Notified ✓'
                        : 'Get instant help'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  disabled={serviceMut.isPending}
                  onClick={() => {
                    setServiceSuccess(null);
                    setServiceSheetOpen('REQUEST_BILL');
                  }}
                  className="group relative flex items-center justify-center gap-2 px-2 sm:px-3 py-1.5 rounded-full hover:bg-emerald-50/70 transition-colors active:scale-[0.98] disabled:opacity-60"
                >
                  <span className="relative w-7 h-7 rounded-full bg-gradient-to-br from-emerald-400 to-emerald-600 text-white flex items-center justify-center shadow-sm shadow-emerald-500/25 group-hover:scale-110 transition-transform shrink-0">
                    <Receipt className="w-3.5 h-3.5" />
                    {activeBillReq && (
                      <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-300 ring-2 ring-white animate-ping" />
                    )}
                  </span>
                  <span className="text-left min-w-0">
                    <span className="block text-xs font-extrabold text-slate-900 truncate">{t('qr.requestBill')}</span>
                    <span
                      className={`hidden sm:block text-[10px] leading-tight truncate ${
                        activeBillReq ? 'text-emerald-600 font-bold' : 'text-slate-500'
                      }`}
                    >
                      {activeBillReq?.status === 'ACKNOWLEDGED'
                        ? 'Bringing check'
                        : activeBillReq
                        ? 'Bill Requested ✓'
                        : 'Easy & Quick'}
                    </span>
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setFbOpen(true)}
                  className="group flex items-center justify-center gap-2 px-2 sm:px-3 py-1.5 rounded-full hover:bg-violet-50/70 transition-colors active:scale-[0.98]"
                >
                  <span className="w-7 h-7 rounded-full bg-gradient-to-br from-violet-400 to-purple-600 text-white flex items-center justify-center shadow-sm shadow-violet-500/25 group-hover:scale-110 transition-transform shrink-0">
                    <Star className="w-3.5 h-3.5 fill-current" />
                  </span>
                  <span className="text-left min-w-0">
                    <span className="block text-xs font-extrabold text-slate-900 truncate">Rate &amp; Review</span>
                    <span className="hidden sm:block text-[10px] text-slate-500 leading-tight">Share your experience</span>
                  </span>
                </button>
              </div>

              {/* Guest Wi-Fi & Table Games Quick Capsule */}
              {(data.wifi || data.games?.setting?.isEnabled !== false) && (
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2">
                  {data.wifi && (
                    <button
                      type="button"
                      onClick={() => setWifiOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-sky-200 hover:border-sky-400 shadow-sm text-xs font-extrabold text-slate-800 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span className="w-6 h-6 rounded-full bg-sky-100 text-sky-600 flex items-center justify-center">
                        <Wifi className="w-3.5 h-3.5" />
                      </span>
                      <span>Free Guest Wi-Fi</span>
                      <span className="text-[10px] font-mono text-sky-700 bg-sky-50 px-2 py-0.5 rounded-full">
                        {data.wifi.ssid}
                      </span>
                    </button>
                  )}
                  {data.games?.setting?.isEnabled !== false && (
                    <button
                      type="button"
                      onClick={() => setGamesOpen(true)}
                      className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white border border-amber-200 hover:border-amber-400 shadow-sm text-xs font-extrabold text-slate-800 transition-all hover:-translate-y-0.5 active:scale-[0.98]"
                    >
                      <span
                        className="w-6 h-6 rounded-full text-white flex items-center justify-center"
                        style={{ backgroundColor: qrPrimary }}
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                      </span>
                      <span>Play Table Games &amp; Win</span>
                      <span className="text-[10px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded-full">
                        +{data.games?.setting?.pointsPerWin || 25} pts
                      </span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {toast && (
              <div className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-md pointer-events-auto">
                <div
                  className={`animate-scale-pop p-3.5 rounded-2xl text-white text-sm font-semibold flex items-center justify-between gap-2.5 shadow-2xl ${
                    toastTone === 'rose'
                      ? 'bg-gradient-to-r from-rose-600 to-red-600 shadow-rose-600/30'
                      : 'bg-gradient-to-r from-emerald-600 to-teal-600 shadow-emerald-600/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="w-5 h-5 shrink-0" />
                    <span>{toast}</span>
                  </div>
                  <button type="button" onClick={() => setToast('')} className="p-1 rounded-lg hover:bg-white/15">
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}
          </>
        );
      })()}

      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-3 space-y-4">
        {/* Hot Combos, BOGO & Time-Based Offers */}
        {(data.combos || []).length > 0 && (
          <div className="space-y-2.5 pt-1">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                <Gift className="w-4 h-4 text-brand-500" /> Active Combos, BOGO &amp; Deals
              </p>
              <span className="text-[11px] font-semibold text-slate-500">Tap to add deal to order</span>
            </div>
            <div className="flex gap-3 overflow-x-auto pb-2 no-scrollbar">
              {data.combos.map((cb) => (
                <div
                  key={cb.id}
                  className="min-w-[260px] max-w-[300px] shrink-0 rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm hover:shadow-md transition-all flex flex-col justify-between gap-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span
                        className="px-2 py-0.5 rounded-full text-[10px] font-extrabold text-white"
                        style={{ backgroundColor: qrPrimary }}
                      >
                        {cb.badgeText || cb.dealType.replace(/_/g, ' ')}
                      </span>
                      {cb.validFromTime && cb.validToTime && (
                        <span className="text-[10px] font-bold text-slate-500">
                          {cb.validFromTime}–{cb.validToTime}
                        </span>
                      )}
                    </div>
                    <p className="font-display font-extrabold text-sm text-slate-900 truncate">{cb.name}</p>
                    {cb.description && (
                      <p className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{cb.description}</p>
                    )}
                    {cb.items?.length > 0 && (
                      <p className="text-[10px] font-semibold text-slate-600 mt-1.5 truncate">
                        Includes: {cb.items.map((it) => `${it.quantity}× ${it.menuItem?.name}`).join(' + ')}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                    <div>
                      {cb.comboPrice != null ? (
                        <span className="font-display font-extrabold text-sm text-slate-900">
                          {sym}{Number(cb.comboPrice).toFixed(0)}
                        </span>
                      ) : cb.discountPercent ? (
                        <span className="font-display font-extrabold text-sm text-emerald-700">
                          {Number(cb.discountPercent)}% OFF
                        </span>
                      ) : (
                        <span className="font-display font-extrabold text-sm text-brand-600">Special Deal</span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => addComboToCart(cb)}
                      className="px-3 py-1.5 rounded-xl text-xs font-extrabold text-white shadow-sm hover:brightness-110 transition-all"
                      style={{ backgroundColor: qrPrimary }}
                    >
                      + Add Deal
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Live Service Request Status Strip */}
        {(data.session?.serviceRequests || []).length > 0 && (
          <div className="animate-fade-slide-up flex flex-wrap items-center gap-2 p-3 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50/70 to-emerald-50/50 border border-orange-200/80 shadow-sm">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-brand-700 mr-1">
              <span className="w-2 h-2 rounded-full bg-brand-500 animate-ping" />
              Active Table Requests:
            </span>
            {(data.session?.serviceRequests || []).map((sr) => (
              <span
                key={sr.id}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                  sr.status === 'ACKNOWLEDGED'
                    ? 'bg-sky-50 text-sky-800 border-sky-200'
                    : sr.requestType === 'REQUEST_BILL'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-white text-slate-800 border-amber-200'
                }`}
              >
                <span>{sr.requestType.replace(/_/g, ' ')}</span>
                <span className="text-[10px] font-extrabold uppercase opacity-75">
                  · {sr.status === 'ACKNOWLEDGED' ? 'On the way' : 'Pending'}
                </span>
              </span>
            ))}
          </div>
        )}

        {/* Live Order Tracker & Bill */}
        {data.session?.orders?.length > 0 && (
          <div className="animate-fade-slide-up rounded-3xl overflow-hidden border border-orange-200/80 bg-gradient-to-b from-white to-orange-50/35 shadow-[0_14px_38px_rgba(124,45,18,0.1)]">
            {/* Branded Dark-Amber Tracker Header */}
            <div className="bg-gradient-to-r from-slate-950 via-[#1f130d] to-[#2c1509] px-5 py-3.5 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <span className="relative w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-amber-500 flex items-center justify-center shadow-md shadow-orange-500/30 shrink-0">
                  <Flame className="w-4 h-4 text-white" />
                  <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-pulse" />
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider text-white truncate">
                      {t('qr.liveStatus')}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-[10px] font-bold text-emerald-300">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                      LIVE
                    </span>
                  </div>
                  <p className="text-[11px] text-orange-200/80 truncate">
                    Real-time kitchen sync &amp; countdown timer
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span className="px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-extrabold text-amber-200 tabular-nums">
                  {data.session.orders.length} active {data.session.orders.length === 1 ? 'order' : 'orders'}
                </span>
                <button
                  type="button"
                  onClick={() => setTrackerCollapsed((v) => !v)}
                  aria-label={trackerCollapsed ? 'Expand live order tracker' : 'Collapse live order tracker'}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/85 hover:text-white flex items-center justify-center transition-colors"
                >
                  {trackerCollapsed ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
                </button>
              </div>



            </div>

            {!trackerCollapsed && (
              <div className="p-4 sm:p-5 space-y-3.5">
                {data.session.orders.map((ord, idx) => (
                  <LiveOrderCard
                    key={ord.id}
                    ord={ord}
                    idx={idx}
                    sym={sym}
                    nowMs={trackerNowMs}
                    menuItemById={menuItemById}
                  />
                ))}

                {data.session.bills?.length > 0 && (
                  <div className="px-4 py-3 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50/60 to-white border border-emerald-200/80 flex flex-wrap items-center justify-between gap-2 text-sm">
                    <div className="flex items-center gap-2.5">
                      <span className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center">
                        <Receipt className="w-4 h-4" />
                      </span>
                      <div>
                        <span className="block font-bold text-slate-800 text-xs">
                          Generated Bill ({data.session.bills[0].billNumber})
                        </span>
                        <span className="block text-[11px] text-slate-500">Ready for table settlement</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-extrabold text-base text-slate-900 tabular-nums">
                        {sym}{Number(data.session.bills[0].grandTotal).toFixed(2)}
                      </span>
                      <Badge tone={data.session.bills[0].status === 'PAID' ? 'emerald' : 'amber'}>
                        {data.session.bills[0].status}
                      </Badge>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Chef's Signature Picks */}
        {featuredItems.length > 0 && catId === 'ALL' && !search && activeFiltersCount === 0 && (
          <div id="signature-picks" className="space-y-3.5 animate-fade-slide-up scroll-mt-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <span className="w-10 h-10 rounded-full bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shadow-md shadow-orange-500/25 shrink-0">
                  <Crown className="w-5 h-5" />
                </span>
                <div>
                  <h2 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-tight">
                    Chef&apos;s Signature Picks
                  </h2>
                  <p className="text-xs text-slate-500">Handpicked dishes for you</p>
                </div>
              </div>
              <span className="text-xs font-bold text-brand-600 hidden sm:inline">
                Tap any dish to customize →
              </span>
            </div>

            <div className="relative group/carousel">
              <button
                type="button"
                aria-label="Scroll signature picks left"
                onClick={() => signatureCarouselRef.current?.scrollBy({ left: -300, behavior: 'smooth' })}
                className="hidden sm:flex absolute -left-4 lg:-left-5 top-[88px] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-lg border border-slate-200/80 items-center justify-center text-slate-700 hover:text-brand-600 hover:scale-110 transition-all"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div
                ref={signatureCarouselRef}
                className="flex gap-4 overflow-x-auto pb-2 snap-x no-scrollbar scroll-smooth"
              >
                {featuredItems.map((it, idx) => {
                  const price = Number(it.effectivePrice ?? it.basePrice);
                  const isVegItem = it.dietaryType === 'VEG' || it.dietaryType === 'VEGAN';
                  const isDrink = it.name.toLowerCase().includes('lassi') || it.name.toLowerCase().includes('mojito') || it.name.toLowerCase().includes('tea') || it.name.toLowerCase().includes('coffee');
                  const tagBadge =
                    idx % 4 === 0
                      ? { label: 'Most Loved', bg: 'bg-[#d92638]', icon: <Heart className="w-3 h-3 fill-current" /> }
                      : idx % 4 === 1
                        ? { label: 'Best Seller', bg: 'bg-[#f97316]', icon: <Star className="w-3 h-3 fill-current" /> }
                        : idx % 4 === 2
                          ? { label: 'Veg Delight', bg: 'bg-[#16a34a]', icon: <Leaf className="w-3 h-3" /> }
                          : { label: 'Popular', bg: 'bg-[#2563eb]', icon: <Flame className="w-3 h-3 fill-current" /> };

                  return (
                    <div
                      key={it.id}
                      onClick={() => openDetailModal(it)}
                      className="w-64 sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-48px)/4)] shrink-0 snap-start bg-white rounded-3xl border border-slate-200/80 hover:border-orange-300/90 shadow-sm hover:shadow-[0_18px_38px_rgba(234,88,12,0.14)] hover:-translate-y-1.5 transition-all duration-300 overflow-hidden cursor-pointer group flex flex-col"
                    >
                      <div className="relative h-44 bg-slate-100 overflow-hidden">
                        {it.imageUrl ? (
                          <img
                            src={it.imageUrl}
                            alt={it.name}
                            loading="lazy"
                            decoding="async"
                            className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50 text-brand-600 font-bold">
                            {it.name}
                          </div>
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-black/15" />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full ${tagBadge.bg} text-white text-[10px] font-bold shadow`}>
                            {tagBadge.icon}
                            {tagBadge.label}
                          </span>
                        </div>
                        <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-white">
                          <span className="font-extrabold text-lg drop-shadow">{sym}{price.toFixed(0)}</span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-950/75 text-[10px] font-semibold flex items-center gap-1 backdrop-blur-md">
                            <Clock className="w-3 h-3 text-amber-300" /> {it.prepTimeMins || 15}m
                          </span>
                        </div>
                      </div>
                      <div className="p-4 flex-1 flex flex-col justify-between space-y-2.5">
                        <div>
                          <h3 className="font-extrabold text-slate-900 text-base truncate group-hover:text-brand-600 transition-colors">
                            {i18n.language === 'hi' && it.nameHi ? it.nameHi : it.name}
                          </h3>
                          <p className="text-xs text-slate-500 line-clamp-2 mt-0.5 leading-relaxed">{it.description}</p>
                        </div>
                        <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                          <span className={`text-[11px] font-semibold ${isDrink ? 'text-sky-600' : isVegItem ? 'text-emerald-600' : 'text-amber-700'}`}>
                            {it.variants?.length ? `${it.variants.length} portions` : isDrink ? '❄️ Fresh & Cool' : isVegItem ? '🌿 Freshly Prepared' : 'Chef Crafted'}
                          </span>
                          <span className="text-xs font-extrabold text-brand-600 flex items-center gap-0.5 group-hover:translate-x-0.5 transition-transform">
                            Details →
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                aria-label="Scroll signature picks right"
                onClick={() => signatureCarouselRef.current?.scrollBy({ left: 300, behavior: 'smooth' })}
                className="hidden sm:flex absolute -right-4 lg:-right-5 top-[88px] -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white shadow-lg border border-slate-200/80 items-center justify-center text-slate-700 hover:text-brand-600 hover:scale-110 transition-all"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Sticky Unified Search Dock, Segmented Dietary Capsule & Smooth Animated Filter Studio */}
        <div
          id="menu-catalog"
          className="sticky top-0 z-20 bg-[#fffaf5]/92 backdrop-blur-xl py-3 -mx-4 px-4 sm:-mx-6 sm:px-6 border-b border-orange-100/80 shadow-sm space-y-2.5 scroll-mt-2"
        >
          {/* Unified Luxury Search Dock */}
          <div className="max-w-4xl mx-auto bg-white rounded-2xl sm:rounded-full p-1.5 border border-orange-100/90 shadow-[0_8px_24px_rgba(124,45,18,0.07)] focus-within:ring-2 focus-within:ring-orange-400/35 focus-within:border-orange-300 transition-all flex items-center gap-2">
            <div className="relative flex-1 flex items-center">
              <Search
                className={`w-4 h-4 absolute left-3.5 transition-colors ${
                  search ? 'text-brand-600' : 'text-slate-400'
                }`}
              />
              <input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setVisibleLimit(24);
                }}
                placeholder="Search dishes, curries, tandoor, drinks..."
                className="w-full pl-10 pr-8 py-2 text-sm bg-transparent text-slate-900 placeholder:text-slate-400 focus:outline-none"
              />
              {search && (
                <button
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-1.5 p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowFilters(!showFilters)}
              className={`px-4 py-2 rounded-xl sm:rounded-full text-xs font-extrabold shrink-0 flex items-center gap-2 transition-all duration-200 active:scale-95 ${
                showFilters || activeFiltersCount > 0
                  ? 'bg-gradient-to-r from-slate-900 to-slate-800 text-white shadow-md shadow-slate-900/20'
                  : 'bg-orange-50/90 hover:bg-orange-100 text-brand-700 border border-orange-200/70'
              }`}
            >
              <SlidersHorizontal className={`w-3.5 h-3.5 transition-transform duration-300 ${showFilters ? 'rotate-90' : ''}`} />
              <span>Filters</span>
              {activeFiltersCount > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-orange-500 text-white text-[10px] font-extrabold animate-scale-pop">
                  {activeFiltersCount}
                </span>
              )}
              <ChevronRight className={`w-3.5 h-3.5 transition-transform duration-300 ${showFilters ? '-rotate-90' : 'rotate-90'} opacity-75`} />
            </button>
          </div>

          {/* Segmented Dietary Capsule + Curated Highlight Pills */}
          <div className="max-w-6xl mx-auto flex xl:justify-center items-center gap-2 overflow-x-auto pb-0.5 px-1 no-scrollbar">
            <div className="inline-flex items-center gap-1 bg-white p-1 rounded-full border border-orange-100/90 shadow-sm shrink-0">
              {[
                { id: 'ALL', label: '🍽️ All', activeBg: 'bg-gradient-to-r from-orange-500 to-amber-500 text-white shadow-sm shadow-orange-500/30' },
                { id: 'VEG', label: '🟢 Veg', activeBg: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-sm shadow-emerald-500/30' },
                { id: 'NON_VEG', label: '🔴 Non-Veg', activeBg: 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-sm shadow-rose-500/30' },
                { id: 'VEGAN', label: '🌱 Vegan', activeBg: 'bg-gradient-to-r from-green-500 to-emerald-600 text-white shadow-sm shadow-green-500/30' },
                { id: 'EGG', label: '🟡 Egg', activeBg: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-sm shadow-amber-500/30' },
              ].map((df) => (
                <button
                  key={df.id}
                  onClick={() => {
                    setDietFilter(dietFilter === df.id ? 'ALL' : df.id);
                    setVisibleLimit(24);
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 active:scale-95 ${
                    dietFilter === df.id
                      ? df.activeBg
                      : 'text-slate-600 hover:text-slate-900 hover:bg-orange-50/60'
                  }`}
                >
                  {df.label}
                </button>
              ))}
              <span className="w-px h-4 bg-slate-200 mx-0.5" />
              <button
                onClick={() => {
                  const next = highlightFilter === 'DRINK' ? 'ALL' : 'DRINK';
                  setHighlightFilter(next);
                  if (next === 'DRINK') {
                    setCatId('ALL');
                    setSubCatId('ALL');
                  }
                  setVisibleLimit(24);
                }}
                className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all duration-200 active:scale-95 flex items-center gap-1 ${
                  highlightFilter === 'DRINK'
                    ? 'bg-gradient-to-r from-sky-500 to-cyan-600 text-white shadow-sm shadow-sky-500/30'
                    : 'text-slate-700 hover:text-sky-700 hover:bg-sky-50/80'
                }`}
              >
                🍹 Drink
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 shrink-0">
              {[
                { id: 'BEST_SELLER', label: '⭐ Best' },
                { id: 'CHEF_SPECIAL', label: "👨‍🍳 Chef's" },
                { id: 'POPULAR', label: '🔥 Popular' },
                { id: 'NEW', label: '✨ New' },
                { id: 'RECOMMENDED', label: '👍 Top Pick' },
                { id: 'AVAILABLE_NOW', label: '⏰ Now' },
              ].map((hf) => (
                <button
                  key={hf.id}
                  onClick={() => {
                    setHighlightFilter(highlightFilter === hf.id ? 'ALL' : hf.id);
                    setVisibleLimit(24);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border whitespace-nowrap transition-all duration-200 active:scale-95 shadow-sm ${
                    highlightFilter === hf.id
                      ? 'bg-gradient-to-r from-brand-600 to-orange-500 text-white border-transparent shadow-md shadow-brand-600/25 scale-[1.03]'
                      : 'bg-white text-slate-700 border-slate-200/90 hover:border-orange-300 hover:bg-orange-50/50 hover:-translate-y-0.5'
                  }`}
                >
                  {hf.label}
                </button>
              ))}
            </div>
          </div>

          {/* Active Filter Summary Chips */}
          {activeFiltersCount > 0 && (
            <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-center gap-1.5 animate-fade-in">
              <span className="text-[11px] font-bold text-slate-500 mr-1">
                {filteredItems.length} {filteredItems.length === 1 ? 'dish' : 'dishes'} match:
              </span>
              {highlightFilter === 'DRINK' && (
                <button
                  onClick={() => {
                    setHighlightFilter('ALL');
                    setSubCatId('ALL');
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold hover:bg-sky-200 transition-colors"
                >
                  🍹 Drinks <X className="w-3 h-3" />
                </button>
              )}
              {spiceFilter !== 'ALL' && (
                <button
                  onClick={() => setSpiceFilter('ALL')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-bold hover:bg-amber-200 transition-colors"
                >
                  Spice: {spiceFilter} <X className="w-3 h-3" />
                </button>
              )}
              {priceRange !== 'ALL' && (
                <button
                  onClick={() => setPriceRange('ALL')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-[11px] font-bold hover:bg-orange-200 transition-colors"
                >
                  {priceRange === 'UNDER_200' ? `Under ${sym}200` : priceRange === '200_400' ? `${sym}200–${sym}400` : `Above ${sym}400`}{' '}
                  <X className="w-3 h-3" />
                </button>
              )}
              {dietTagFilter !== 'ALL' && (
                <button
                  onClick={() => setDietTagFilter('ALL')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-bold hover:bg-emerald-200 transition-colors"
                >
                  {dietTagFilter} <X className="w-3 h-3" />
                </button>
              )}
              {sortBy !== 'FEATURED' && (
                <button
                  onClick={() => setSortBy('FEATURED')}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-bold hover:bg-sky-200 transition-colors"
                >
                  Sort: {sortBy === 'PRICE_ASC' ? 'Low → High' : sortBy === 'PRICE_DESC' ? 'High → Low' : 'Fastest'}{' '}
                  <X className="w-3 h-3" />
                </button>
              )}
              {excludedAllergens.map((al) => (
                <button
                  key={al}
                  onClick={() => setExcludedAllergens((p) => p.filter((x) => x !== al))}
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold hover:bg-rose-200 transition-colors"
                >
                  No {al} <X className="w-3 h-3" />
                </button>
              ))}
              <button
                onClick={resetAllFilters}
                className="px-2.5 py-0.5 rounded-full text-[11px] font-extrabold text-rose-600 hover:bg-rose-50 transition-colors"
              >
                Reset all
              </button>
            </div>
          )}

          {/* Smooth CSS Grid Accordion Filter Studio Drawer */}
          <div
            className={`grid transition-[grid-template-rows,opacity] duration-300 ease-out max-w-4xl mx-auto ${
              showFilters ? 'grid-rows-[1fr] opacity-100 pt-1' : 'grid-rows-[0fr] opacity-0 pointer-events-none'
            }`}
          >
            <div className="overflow-hidden">
              <div className="rounded-3xl bg-white/95 backdrop-blur-xl border border-orange-200/80 shadow-[0_18px_45px_rgba(124,45,18,0.12)] p-4 sm:p-5 space-y-4 max-h-[62vh] overflow-y-auto">
                {/* Drawer Header */}
                <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-500 text-white flex items-center justify-center shadow-sm shadow-orange-500/30">
                      <SlidersHorizontal className="w-4 h-4" />
                    </span>
                    <div>
                      <h3 className="text-sm font-extrabold text-slate-900 leading-tight">Refine Your Menu</h3>
                      <p className="text-[11px] text-slate-500">Tap any pill to customize your dish feed</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-orange-50 border border-orange-200/70 text-[11px] font-extrabold text-brand-700">
                      {filteredItems.length} matches
                    </span>
                    {activeFiltersCount > 0 && (
                      <button
                        onClick={resetAllFilters}
                        className="px-3 py-1 rounded-full bg-rose-50 hover:bg-rose-100 text-rose-600 text-[11px] font-extrabold transition-colors"
                      >
                        Reset
                      </button>
                    )}
                    <button
                      onClick={() => setShowFilters(false)}
                      aria-label="Close filters"
                      className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Spice, Price & Sort Segmented Controls */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="space-y-2 p-3 rounded-2xl bg-slate-50/75 border border-slate-100">
                    <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">🌶️ Spice Level</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'ALL', label: 'Any Heat', activeClass: 'bg-slate-900 text-white shadow-sm' },
                        { id: 'MILD', label: '🌿 Mild', activeClass: 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/25' },
                        { id: 'MEDIUM', label: '🔥 Medium', activeClass: 'bg-amber-500 text-white shadow-sm shadow-amber-500/25' },
                        { id: 'SPICY', label: '🌶️ Spicy', activeClass: 'bg-rose-600 text-white shadow-sm shadow-rose-600/25' },
                      ].map((sp) => (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() => {
                            setSpiceFilter(spiceFilter === sp.id ? 'ALL' : sp.id);
                            setVisibleLimit(24);
                          }}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                            spiceFilter === sp.id
                              ? `${sp.activeClass} border-transparent`
                              : 'bg-white text-slate-700 border-slate-200/80 hover:border-orange-200 hover:bg-orange-50/40'
                          }`}
                        >
                          {sp.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 p-3 rounded-2xl bg-slate-50/75 border border-slate-100">
                    <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">💰 Price Range</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'ALL', label: 'All Prices' },
                        { id: 'UNDER_200', label: `Under ${sym}200` },
                        { id: '200_400', label: `${sym}200–${sym}400` },
                        { id: 'ABOVE_400', label: `${sym}400+` },
                      ].map((pr) => (
                        <button
                          key={pr.id}
                          type="button"
                          onClick={() => {
                            setPriceRange(priceRange === pr.id ? 'ALL' : pr.id);
                            setVisibleLimit(24);
                          }}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                            priceRange === pr.id
                              ? 'bg-gradient-to-r from-orange-500 to-amber-500 text-white border-transparent shadow-sm shadow-orange-500/25'
                              : 'bg-white text-slate-700 border-slate-200/80 hover:border-orange-200 hover:bg-orange-50/40'
                          }`}
                        >
                          {pr.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 p-3 rounded-2xl bg-slate-50/75 border border-slate-100">
                    <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">⚡ Sort By</p>
                    <div className="grid grid-cols-2 gap-1.5">
                      {[
                        { id: 'FEATURED', label: 'Featured' },
                        { id: 'PRICE_ASC', label: `${sym} Low → High` },
                        { id: 'PRICE_DESC', label: `${sym} High → Low` },
                        { id: 'FAST_PREP', label: '⏱ Fastest' },
                      ].map((sb) => (
                        <button
                          key={sb.id}
                          type="button"
                          onClick={() => setSortBy(sb.id)}
                          className={`px-2.5 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 ${
                            sortBy === sb.id
                              ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                              : 'bg-white text-slate-700 border-slate-200/80 hover:border-orange-200 hover:bg-orange-50/40'
                          }`}
                        >
                          {sb.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Dietary Preferences & Allergens Row */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">🥗 Dietary Preference</p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'ALL', label: 'All' },
                        { id: 'Gluten-Free', label: '🌾 Gluten-Free' },
                        { id: 'Keto', label: '🥑 Keto' },
                        { id: 'High-Protein', label: '💪 High-Protein' },
                        { id: 'Vegan', label: '🌱 Vegan' },
                        { id: 'Low-Carb', label: '🥗 Low-Carb' },
                        { id: 'Jain', label: '✨ Jain' },
                      ].map((dt) => (
                        <button
                          key={dt.id}
                          type="button"
                          onClick={() => {
                            setDietTagFilter(dietTagFilter === dt.id ? 'ALL' : dt.id);
                            setVisibleLimit(24);
                          }}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                            dietTagFilter === dt.id
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm shadow-emerald-600/25'
                              : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:border-emerald-300 hover:bg-emerald-50/50'
                          }`}
                        >
                          {dt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <p className="text-[11px] font-extrabold text-slate-500 uppercase tracking-wider">🛡️ Exclude Allergens</p>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        { id: 'Dairy', icon: '🥛' },
                        { id: 'Nuts', icon: '🥜' },
                        { id: 'Gluten', icon: '🌾' },
                        { id: 'Soy', icon: '🫘' },
                        { id: 'Eggs', icon: '🥚' },
                      ].map((al) => {
                        const active = excludedAllergens.includes(al.id);
                        return (
                          <button
                            key={al.id}
                            type="button"
                            onClick={() =>
                              setExcludedAllergens((p) =>
                                active ? p.filter((x) => x !== al.id) : [...p, al.id]
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                              active
                                ? 'bg-rose-600 text-white border-rose-600 shadow-sm shadow-rose-600/25'
                                : 'bg-slate-50 text-slate-700 border-slate-200/80 hover:border-rose-300 hover:bg-rose-50/50'
                            }`}
                          >
                            <span>{al.icon}</span>
                            <span>No {al.id}</span>
                            {active && <CheckCircle2 className="w-3 h-3" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Drawer Footer CTA */}
                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-xs text-slate-500">
                    Showing <strong className="text-slate-900">{filteredItems.length}</strong> dishes
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowFilters(false)}
                    className="px-5 py-2 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 hover:brightness-110 text-white text-xs font-extrabold shadow-md shadow-orange-500/30 transition-all active:scale-95"
                  >
                    Apply &amp; View {filteredItems.length} Dishes →
                  </button>
                </div>
              </div>



            </div>
          </div>

          {/* Dynamic Parent Category Pills (single-row scrollable with arrows for 24+ categories) */}
          <div className="max-w-6xl mx-auto relative flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Scroll categories left"
              onClick={() => catCarouselRef.current?.scrollBy({ left: -280, behavior: 'smooth' })}
              className="hidden sm:flex w-8 h-8 rounded-full bg-white hover:bg-orange-50 border border-slate-200 shadow-sm items-center justify-center text-slate-600 hover:text-brand-600 shrink-0 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div
              ref={catCarouselRef}
              className="flex-1 flex items-center gap-2 overflow-x-auto pb-0.5 px-1 no-scrollbar scroll-smooth"
            >
              <button
                onClick={() => {
                  setCatId('ALL');
                  setSubCatId('ALL');
                  setVisibleLimit(24);
                }}
                className={`px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all active:scale-95 shrink-0 ${
                  catId === 'ALL'
                    ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                    : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-100'
                }`}
              >
                All ({filterBarMatches.length})
              </button>
              {parentCategories.map((c) => {
                const cnt = filterBarMatches.filter((m) => m.categoryId === c.id).length;
                return (
                  <button
                    key={c.id}
                    onClick={() => {
                      setCatId(c.id);
                      setSubCatId('ALL');
                      setVisibleLimit(24);
                    }}
                    className={`pl-2 pr-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-all active:scale-95 flex items-center gap-2 shrink-0 ${
                      catId === c.id
                        ? 'bg-slate-900 text-white shadow-md shadow-slate-900/20'
                        : `bg-white border border-slate-200 text-slate-700 hover:bg-orange-50/60 hover:border-orange-200 ${cnt === 0 ? 'opacity-45' : ''}`
                    }`}
                  >
                    {c.image ? (
                      <img
                        src={c.image}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        className="w-5 h-5 rounded-full object-cover ring-1 ring-black/10 shrink-0"
                      />
                    ) : (
                      <span>{c.icon || '🍽️'}</span>
                    )}
                    <span>{i18n.language === 'hi' && c.nameHi ? c.nameHi : c.name}</span>
                    <span className={`text-[11px] px-1.5 py-0.2 rounded-full ${catId === c.id ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>
                      {cnt}
                    </span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              aria-label="Scroll categories right"
              onClick={() => catCarouselRef.current?.scrollBy({ left: 280, behavior: 'smooth' })}
              className="hidden sm:flex w-8 h-8 rounded-full bg-white hover:bg-orange-50 border border-slate-200 shadow-sm items-center justify-center text-slate-600 hover:text-brand-600 shrink-0 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {/* Subcategory Pills when Parent Category has Subcategories */}
          {subCategoriesForActive.length > 0 && (
            <div className="max-w-6xl mx-auto flex sm:flex-wrap sm:justify-center gap-1.5 overflow-x-auto no-scrollbar px-1 animate-fade-in">
              <button
                onClick={() => setSubCatId('ALL')}
                className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap transition-all active:scale-95 ${
                  subCatId === 'ALL'
                    ? 'bg-gradient-to-r from-brand-600 to-orange-500 text-white shadow-sm'
                    : 'bg-orange-50 text-brand-800 border border-orange-200/70 hover:bg-orange-100'
                }`}
              >
                All Subcategories
              </button>
              {subCategoriesForActive.map((sc) => {
                const subCnt = filterBarMatches.filter((m) => m.subcategoryId === sc.id).length;
                return (
                  <button
                    key={sc.id}
                    onClick={() => setSubCatId(subCatId === sc.id ? 'ALL' : sc.id)}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold whitespace-nowrap flex items-center gap-1.5 transition-all active:scale-95 ${
                      subCatId === sc.id
                        ? 'bg-gradient-to-r from-brand-600 to-orange-500 text-white shadow-sm'
                        : `bg-orange-50/80 text-brand-900 border border-orange-200/60 hover:bg-orange-100 ${subCnt === 0 ? 'opacity-45' : ''}`
                    }`}
                  >
                    <span>{sc.icon || ''}</span>
                    <span>{i18n.language === 'hi' && sc.nameHi ? sc.nameHi : sc.name}</span>
                    <span className={`text-[10px] px-1.5 rounded-full ${subCatId === sc.id ? 'bg-white/25 text-white' : 'bg-white/80 text-brand-700'}`}>
                      {subCnt}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Categorized Menu Sections */}
        <div className="space-y-9">
          {(catId === 'ALL'
            ? parentCategories
            : parentCategories.filter((c) => c.id === Number(catId))
          ).map((cat) => {
            const catItems = filteredItems.filter((it) => it.categoryId === cat.id);
            if (catItems.length === 0) return null;

            const isCollapsedAll = catId === 'ALL' && !search && activeFiltersCount === 0 && catItems.length > 8;
            const visibleCatItems = isCollapsedAll
              ? catItems.slice(0, 8)
              : catId !== 'ALL' && catItems.length > visibleLimit
                ? catItems.slice(0, visibleLimit)
                : catItems;

            return (
              <section key={cat.id} className="space-y-4 animate-fade-slide-up">
                <div className="flex items-center justify-between bg-gradient-to-r from-orange-50/90 via-amber-50/40 to-white rounded-2xl px-4 py-3 border border-orange-100/80 shadow-sm gap-3">
                  <div className="flex items-center gap-3.5">
                    {cat.image && (
                      <img
                        src={cat.image}
                        alt={cat.name}
                        className="w-12 h-12 rounded-2xl object-cover border-2 border-white shadow-md ring-1 ring-orange-200/70 shrink-0"
                      />
                    )}
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg sm:text-xl font-extrabold text-slate-900">
                          {cat.icon ? `${cat.icon} ` : ''}
                          {i18n.language === 'hi' && cat.nameHi ? cat.nameHi : cat.name}
                        </h2>
                        {cat.isSpecial && <Badge tone="orange">Special</Badge>}
                        {cat.isSeasonal && <Badge tone="violet">Seasonal</Badge>}
                        {cat.isScheduled && (
                          <Badge tone={cat.isAvailableNow ? 'emerald' : 'slate'}>
                            {cat.availableFrom}–{cat.availableTo}
                          </Badge>
                        )}
                      </div>
                      {cat.description && <p className="text-xs text-slate-500 mt-0.5">{cat.description}</p>}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Badge tone="orange">
                      {catItems.length} {catItems.length === 1 ? 'item' : 'items'}
                    </Badge>
                    {isCollapsedAll && (
                      <button
                        type="button"
                        onClick={() => {
                          setCatId(cat.id);
                          setSubCatId('ALL');
                          setVisibleLimit(24);
                        }}
                        className="hidden sm:inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white hover:bg-orange-50 border border-orange-200 text-xs font-bold text-brand-700 transition-colors shadow-sm"
                      >
                        View all →
                      </button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {visibleCatItems.map((it, idx) => {
                    const simpleInCart = cart.find(
                      (c) => c.menuItemId === it.id && !c.variantId && !c.addonOptionIds?.length && !c.notes
                    );
                    const price = Number(it.effectivePrice ?? it.basePrice);
                    const hasChoices = (it.variants?.length || 0) > 0 || (it.addonLinks?.length || 0) > 0;

                    return (
                      <Card
                        key={it.id}
                        style={{ animationDelay: `${Math.min(idx * 25, 250)}ms` }}
                        className="animate-fade-slide-up p-4 sm:p-5 flex gap-4 justify-between items-center rounded-3xl bg-white/95 hover:bg-white border-slate-200/80 hover:border-orange-300/90 hover:shadow-[0_16px_36px_rgba(234,88,12,0.1)] hover:-translate-y-1 transition-all duration-300 group"
                      >
                        <button
                          type="button"
                          onClick={() => openDetailModal(it)}
                          className="flex-1 text-left flex flex-col justify-between min-w-0 space-y-2.5 self-stretch"
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <DietMark type={it.dietaryType} />
                              {it.spiceLevel && it.spiceLevel !== 'NONE' && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200/70 font-bold">
                                  {it.spiceLevel === 'SPICY' ? '🌶️ Spicy' : it.spiceLevel}
                                </span>
                              )}
                              {it.isBestSeller && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-orange-50 text-brand-700 border border-orange-200/70 font-bold">
                                  ★ Best Seller
                                </span>
                              )}
                              {it.isChefSpecial && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-50 text-violet-700 border border-violet-200/70 font-bold">
                                  👨‍🍳 Chef&apos;s
                                </span>
                              )}
                              {it.isNewArrival && (
                                <span className="text-[10px] px-2 py-0.5 rounded-full bg-sky-50 text-sky-700 border border-sky-200/70 font-bold">
                                  ✨ New
                                </span>
                              )}
                            </div>
                            <h3 className="font-extrabold text-slate-900 text-base sm:text-[17px] leading-snug group-hover:text-brand-600 transition-colors">
                              {i18n.language === 'hi' && it.nameHi ? it.nameHi : it.name}
                            </h3>
                            {it.description && (
                              <p className="text-xs text-slate-500 line-clamp-2 leading-relaxed">{it.description}</p>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-lg font-extrabold text-slate-950">{sym}{price.toFixed(0)}</span>
                              {hasChoices && (
                                <span className="text-[10px] font-bold text-brand-700 bg-orange-50 px-2.5 py-0.5 rounded-full border border-orange-200/70">
                                  Customizable
                                </span>
                              )}
                              {Array.isArray(it.dietaryTags) && it.dietaryTags[0] && (
                                <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/60">
                                  {it.dietaryTags[0]}
                                </span>
                              )}
                            </div>
                            <span className="text-[11px] font-bold text-brand-600 opacity-0 group-hover:opacity-100 transition-opacity hidden sm:inline">
                              Details →
                            </span>
                          </div>
                        </button>

                        <div className="flex flex-col items-center shrink-0 w-28 sm:w-36">
                          <button
                            type="button"
                            onClick={() => openDetailModal(it)}
                            className="w-28 sm:w-36 h-24 sm:h-28 rounded-2xl overflow-hidden bg-slate-100 border border-slate-200/80 shadow-md relative"
                          >
                            {it.imageUrl ? (
                              <img
                                src={it.imageUrl}
                                alt={it.name}
                                loading="lazy"
                                decoding="async"
                                className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50 text-brand-700 text-xs font-bold p-2 text-center">
                                {it.name}
                              </div>
                            )}
                            <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                            <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-slate-950/75 text-white text-[10px] font-semibold flex items-center gap-0.5 backdrop-blur-sm">
                              <Clock className="w-2.5 h-2.5 text-amber-300" /> {it.prepTimeMins || 15}m
                            </span>
                          </button>

                          {!it.isAvailableNow ? (
                            <span className="-mt-3.5 relative z-10 w-24 sm:w-28 text-center py-1.5 rounded-xl bg-slate-100 border border-slate-200 text-slate-400 text-[10px] font-bold shadow">
                              Unavailable
                            </span>
                          ) : simpleInCart && !hasChoices ? (
                            <div className="-mt-4 relative z-10 w-24 sm:w-28 flex items-center justify-between bg-gradient-to-r from-brand-600 to-orange-500 text-white rounded-xl px-2.5 py-1.5 shadow-lg shadow-orange-600/30 ring-2 ring-white animate-scale-pop">
                              <button
                                onClick={() =>
                                  setCart((prev) =>
                                    prev
                                      .map((c) => (c.key === simpleInCart.key ? { ...c, qty: c.qty - 1 } : c))
                                      .filter((c) => c.qty > 0)
                                  )
                                }
                                className="p-0.5 hover:bg-white/20 rounded-md transition-colors active:scale-90"
                              >
                                <Minus className="w-3.5 h-3.5" />
                              </button>
                              <span className="font-extrabold text-xs">{simpleInCart.qty}</span>
                              <button
                                onClick={() =>
                                  setCart((prev) =>
                                    prev.map((c) => (c.key === simpleInCart.key ? { ...c, qty: c.qty + 1 } : c))
                                  )
                                }
                                className="p-0.5 hover:bg-white/20 rounded-md transition-colors active:scale-90"
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ) : (
                            <button
                              onClick={() => {
                                if (!hasChoices) {
                                  addItemToCart(it);
                                } else {
                                  openDetailModal(it);
                                }
                              }}
                              className="-mt-4 relative z-10 w-24 sm:w-28 py-1.5 rounded-xl bg-white hover:bg-gradient-to-r hover:from-orange-500 hover:to-amber-500 text-brand-600 hover:text-white border border-orange-200 hover:border-transparent text-xs font-extrabold transition-all active:scale-95 flex items-center justify-center gap-1 shadow-lg shadow-orange-950/10 ring-2 ring-white"
                            >
                              <Plus className="w-3.5 h-3.5" /> ADD
                            </button>
                          )}
                        </div>
                      </Card>
                    );
                  })}
                </div>

                {isCollapsedAll && (
                  <div className="text-center pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full px-5 shadow-sm hover:border-brand-400 hover:text-brand-700"
                      onClick={() => {
                        setCatId(cat.id);
                        setSubCatId('ALL');
                        setVisibleLimit(24);
                      }}
                    >
                      View all {catItems.length} dishes in {i18n.language === 'hi' && cat.nameHi ? cat.nameHi : cat.name} →
                    </Button>
                  </div>
                )}

                {catId !== 'ALL' && catItems.length > visibleLimit && (
                  <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-full px-5"
                      onClick={() => setVisibleLimit((v) => v + 24)}
                    >
                      Load more ({Math.min(24, catItems.length - visibleLimit)} more)
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="rounded-full"
                      onClick={() => setVisibleLimit(catItems.length)}
                    >
                      Show all {catItems.length}
                    </Button>
                  </div>
                )}
              </section>
            );
          })}
        </div>

        {filteredItems.length === 0 && (
          <Card className="p-8 sm:p-10 text-center space-y-4">
            <div className="space-y-1">
              <p className="text-base font-bold text-slate-800">No dishes match your active filters</p>
              <p className="text-xs text-slate-500">
                {dietFilter !== 'ALL' ? `Active diet filter: ${dietFilter}. ` : ''}
                {catId !== 'ALL' ? 'This category has 0 matching dishes for the current filter.' : ''}
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2">
              {catId !== 'ALL' && (
                <Button
                  variant="secondary"
                  onClick={() => {
                    setCatId('ALL');
                    setSubCatId('ALL');
                  }}
                >
                  Show All Categories ({filterBarMatches.length})
                </Button>
              )}
              {(activeFiltersCount > 0 || search.trim()) && (
                <Button
                  onClick={() => {
                    resetAllFilters();
                    setSearch('');
                  }}
                >
                  Clear All Filters
                </Button>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* White-Label Branded Restaurant Footer */}
      <footer className="max-w-6xl mx-auto px-4 mt-10 mb-6">
        <div
          className="rounded-3xl p-5 sm:p-6 border border-slate-200/80 bg-white shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3.5 min-w-0">
            {qrLogoSrc ? (
              <img
                src={qrLogoSrc}
                alt={data.restaurant.name}
                className="w-11 h-11 rounded-2xl object-cover border border-slate-200 bg-white shrink-0"
              />
            ) : (
              <div
                className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-extrabold text-base shrink-0"
                style={{ backgroundColor: qrPrimary }}
              >
                {data.restaurant.name.slice(0, 1)}
              </div>
            )}
            <div className="min-w-0">
              <p className="font-display font-extrabold text-slate-900 text-sm sm:text-base truncate">
                {data.restaurant.legalBusinessName || data.restaurant.name}
              </p>
              {qrBrand.description && (
                <p className="text-xs text-slate-600 mt-0.5 line-clamp-2 max-w-xl">{qrBrand.description}</p>
              )}
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 mt-1.5">
                {data.branch.address && <span>{data.branch.address}</span>}
                {(data.branch.phone || data.restaurant.phone) && (
                  <span>Tel: {data.branch.phone || data.restaurant.phone}</span>
                )}
                {data.restaurant.gstNumber && <span className="font-mono">GSTIN: {data.restaurant.gstNumber}</span>}
              </div>



            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {data.restaurant.websiteUrl && (
              <a
                href={data.restaurant.websiteUrl}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-slate-200 hover:bg-slate-50 text-slate-700"
              >
                Visit Website
              </a>
            )}
            {qrBrand.socialLinks?.instagram && (
              <a
                href={qrBrand.socialLinks.instagram}
                target="_blank"
                rel="noreferrer"
                className="px-3 py-1.5 rounded-xl text-xs font-bold text-white shadow-sm"
                style={{ backgroundColor: qrPrimary }}
              >
                Instagram
              </a>
            )}
            {!qrBrand.hidePlatformBranding && (
              <span className="text-[11px] text-slate-400 font-medium pl-1">Powered by RestaurantOS</span>
            )}
          </div>
        </div>
      </footer>

      {/* Floating Scroll-To-Top Button */}
      {showTopBtn && (
        <button
          type="button"
          aria-label="Scroll back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 right-4 sm:right-6 z-20 w-10 h-10 rounded-full bg-slate-900/90 hover:bg-brand-600 text-white shadow-lg border border-white/15 flex items-center justify-center backdrop-blur transition-all hover:scale-110 active:scale-95 animate-scale-pop"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Floating Cart Bar */}
      {cartQty > 0 && (
        <div className="fixed bottom-4 inset-x-4 max-w-2xl mx-auto z-30 animate-scale-pop">
          <button
            onClick={() => setCartOpen(true)}
            className="group w-full bg-gradient-to-r from-slate-950 via-brand-700 to-orange-500 hover:brightness-110 text-white rounded-2xl px-6 py-4 shadow-2xl shadow-brand-600/35 ring-1 ring-white/20 flex items-center justify-between font-bold transition-all active:scale-[0.98]"
          >
            <div className="flex items-center gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-white/15 backdrop-blur flex items-center justify-center relative">
                <ShoppingBag className="w-5 h-5" />
                <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-extrabold flex items-center justify-center shadow">
                  {cartQty}
                </span>
              </div>
              <div className="text-left">
                <p className="text-sm font-extrabold leading-tight">
                  {cartQty} {cartQty === 1 ? 'Item' : 'Items'} · {sym}{cartSubtotal.toFixed(0)}
                </p>
                <p className="text-[11px] text-orange-100/90 font-normal">Tap to review & send to kitchen</p>
              </div>



            </div>
            <span className="text-sm font-extrabold flex items-center gap-1 bg-white/15 px-3.5 py-2 rounded-xl group-hover:translate-x-0.5 transition-transform">
              {t('qr.viewCart')} <ChevronRight className="w-4 h-4" />
            </span>
          </button>
        </div>
      )}

      {/* Rich Edge-to-Edge Animated Dish Details Sheet */}
      {detailItem && (
        <div
          onClick={() => setDetailItem(null)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-orange-100/80 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-scale-pop"
          >
            {/* Full-Bleed Edge-to-Edge Dish Hero */}
            <div className="relative h-56 sm:h-64 bg-slate-900 shrink-0 overflow-hidden group">
              {detailItem.imageUrl ? (
                <img
                  src={detailItem.imageUrl}
                  alt={detailItem.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-orange-100 to-amber-50 text-brand-700 font-bold text-lg">
                  {detailItem.name}
                </div>
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/90 via-slate-950/20 to-black/35" />

              {/* Top Floating Pills & Close Button */}
              <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <DietMark type={detailItem.dietaryType} />
                  <span className="px-3 py-1 rounded-full bg-slate-950/75 text-white text-[11px] font-bold backdrop-blur-md border border-white/15">
                    {detailItem.category?.icon || '🍽️'} {detailItem.category?.name || 'Special'}
                  </span>
                  {detailItem.isBestSeller && (
                    <span className="px-2.5 py-1 rounded-full bg-gradient-to-r from-orange-500 to-amber-500 text-white text-[10px] font-extrabold shadow">
                      ★ Best Seller
                    </span>
                  )}
                  {detailItem.isChefSpecial && (
                    <span className="px-2.5 py-1 rounded-full bg-violet-600/90 text-white text-[10px] font-extrabold shadow">
                      👨‍🍳 Chef&apos;s Special
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setDetailItem(null)}
                  aria-label="Close dish details"
                  className="w-9 h-9 rounded-full bg-white/95 hover:bg-white text-slate-900 shadow-lg flex items-center justify-center transition-all hover:scale-110 active:scale-95 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Bottom Hero Info Overlay */}
              <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-3 text-white">
                <div className="min-w-0">
                  <h3 className="text-xl sm:text-2xl font-extrabold leading-tight drop-shadow">
                    {i18n.language === 'hi' && detailItem.nameHi ? detailItem.nameHi : detailItem.name}
                  </h3>
                  {detailItem.nameHi && i18n.language !== 'hi' && (
                    <p className="text-xs text-amber-200/90 font-medium mt-0.5">{detailItem.nameHi}</p>
                  )}
                </div>
                <div className="text-right shrink-0 space-y-1">
                  <span className="block text-2xl font-extrabold text-amber-300 drop-shadow">
                    {sym}{Number(detailItem.effectivePrice ?? detailItem.basePrice).toFixed(0)}
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/60 text-[11px] font-semibold backdrop-blur-md border border-white/10">
                    <Clock className="w-3 h-3 text-amber-300" /> ~{detailItem.prepTimeMins || 15} mins
                  </span>
                </div>
              </div>



            </div>

            {/* Scrollable Body */}
            <div className="p-5 space-y-4 overflow-y-auto flex-1 bg-gradient-to-b from-white to-[#fffaf5]">
              {detailItem.description && (
                <p className="text-sm text-slate-600 leading-relaxed">{detailItem.description}</p>
              )}

              {/* Attribute Badges (Spice, Kitchen Station, Dietary Tags) */}
              <div className="flex flex-wrap items-center gap-1.5">
                {detailItem.spiceLevel && detailItem.spiceLevel !== 'NONE' && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                      detailItem.spiceLevel === 'SPICY'
                        ? 'bg-rose-50 text-rose-700 border-rose-200'
                        : detailItem.spiceLevel === 'MEDIUM'
                          ? 'bg-amber-50 text-amber-800 border-amber-200'
                          : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    }`}
                  >
                    {detailItem.spiceLevel === 'SPICY' ? '🌶️🌶️' : detailItem.spiceLevel === 'MEDIUM' ? '🔥' : '🌿'} Spice: {detailItem.spiceLevel}
                  </span>
                )}
                {detailItem.stationRoutes?.[0]?.station?.name && (() => {
                  const sName = detailItem.stationRoutes[0].station.name;
                  return (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-orange-50 text-brand-700 border border-orange-200/80">
                      <Flame className="w-3 h-3 text-brand-600" />
                      {sName.toLowerCase().includes('kitchen') ? sName : `${sName} Kitchen`}
                    </span>
                  );
                })()}
                {Array.isArray(detailItem.dietaryTags) &&
                  detailItem.dietaryTags.map((dt) => (
                    <Badge key={dt} tone="emerald">{dt}</Badge>
                  ))}
              </div>

              {Array.isArray(detailItem.allergens) && detailItem.allergens.length > 0 && (
                <div className="px-3.5 py-2 rounded-xl bg-rose-50/80 border border-rose-200/70 text-xs text-rose-700 font-semibold flex items-center gap-2">
                  <span>🛡️</span>
                  <span>Allergen info: Contains {detailItem.allergens.join(', ')}</span>
                </div>
              )}

              {/* Portion / Variant Selector */}
              {detailItem.variants?.length > 0 && (
                <div className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    Choose Portion / Size
                  </p>
                  <div className="grid grid-cols-2 gap-2.5">
                    {detailItem.variants.map((v) => {
                      const active = selVarId === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => setSelVarId(v.id)}
                          className={`p-3 rounded-2xl border-2 text-left transition-all active:scale-[0.98] flex items-center justify-between gap-2 ${
                            active
                              ? 'border-brand-600 bg-orange-50/80 shadow-sm'
                              : 'border-slate-200 bg-white hover:border-orange-200'
                          }`}
                        >
                          <div>
                            <p className="font-extrabold text-sm text-slate-900">{v.name}</p>
                            <p className="text-xs font-bold text-brand-700">{sym}{Number(v.price).toFixed(0)}</p>
                          </div>
                          <span
                            className={`w-5 h-5 rounded-full border-2 flex items-center justify-center shrink-0 transition-colors ${
                              active ? 'border-brand-600 bg-brand-600' : 'border-slate-300'
                            }`}
                          >
                            {active && <span className="w-2 h-2 rounded-full bg-white" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Interactive Add-ons */}
              {detailItem.addonLinks?.map(({ addonGroup }) => (
                <div key={addonGroup.id} className="space-y-2">
                  <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                    {addonGroup.name} (Up to {addonGroup.maxSelect})
                  </p>
                  <div className="space-y-2">
                    {addonGroup.options.map((opt) => {
                      const checked = selAddonIds.includes(opt.id);
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() =>
                            setSelAddonIds((prev) =>
                              checked ? prev.filter((x) => x !== opt.id) : [...prev, opt.id]
                            )
                          }
                          className={`w-full flex items-center justify-between p-3 rounded-2xl border text-sm transition-all active:scale-[0.99] ${
                            checked
                              ? 'border-brand-500 bg-orange-50/70 shadow-sm'
                              : 'border-slate-200 bg-white hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 font-bold text-slate-800">
                            <span
                              className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                                checked ? 'bg-brand-600 border-brand-600 text-white' : 'border-slate-300 bg-white'
                              }`}
                            >
                              {checked && <CheckCircle2 className="w-3.5 h-3.5" />}
                            </span>
                            {opt.name}
                          </span>
                          <span className="text-xs font-extrabold text-brand-700">+{sym}{Number(opt.price).toFixed(0)}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Spice Level Customization */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Spice Level Preference
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {['Default', 'No Spice / Jain', 'Mild', 'Medium', 'Spicy', 'Extra Spicy'].map((sp) => {
                    const val = sp === 'Default' ? '' : sp;
                    const active = detailSpice === val;
                    return (
                      <button
                        key={sp}
                        type="button"
                        onClick={() => setDetailSpice(val)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                          active
                            ? 'text-white border-transparent shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-brand-300'
                        }`}
                        style={active ? { backgroundColor: qrPrimary } : undefined}
                      >
                        {sp}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Quick-Tap Cooking Preference Chips + Custom Note */}
              <div className="space-y-2">
                <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                  Special Cooking Instructions
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    'Less spicy',
                    'No onion / garlic',
                    'Extra crispy',
                    'Extra butter',
                    'Pack separately',
                  ].map((chip) => {
                    const active = detailNote.toLowerCase().includes(chip.toLowerCase());
                    return (
                      <button
                        key={chip}
                        type="button"
                        onClick={() => {
                          setDetailNote((prev) => {
                            const parts = prev
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean);
                            if (parts.some((p) => p.toLowerCase() === chip.toLowerCase())) {
                              return parts.filter((p) => p.toLowerCase() !== chip.toLowerCase()).join(', ');
                            }
                            return [...parts, chip].join(', ');
                          });
                        }}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                          active
                            ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                            : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300 hover:bg-orange-50/50'
                        }`}
                      >
                        {active ? '✓ ' : '+ '}
                        {chip}
                      </button>
                    );
                  })}
                </div>
                <input
                  value={detailNote}
                  onChange={(e) => setDetailNote(e.target.value)}
                  placeholder="Or type custom kitchen instructions..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-2xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500 transition-all"
                />
              </div>



            </div>

            {/* Sticky Bottom Add-to-Order Footer */}
            <div className="px-5 py-3.5 bg-white/95 backdrop-blur-md border-t border-slate-100 flex items-center gap-3 shrink-0">
              <div className="flex items-center gap-2 border border-orange-200 rounded-2xl px-3 py-2 bg-orange-50/50">
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
                  className="w-7 h-7 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-700 hover:text-brand-600 active:scale-90 transition-all"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span key={detailQty} className="w-6 text-center font-extrabold text-sm text-slate-900 animate-scale-pop">
                  {detailQty}
                </span>
                <button
                  type="button"
                  onClick={() => setDetailQty((q) => q + 1)}
                  className="w-7 h-7 rounded-xl bg-white shadow-sm flex items-center justify-center text-slate-700 hover:text-brand-600 active:scale-90 transition-all"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>

              <button
                type="button"
                disabled={!detailItem.isAvailableNow}
                onClick={() => {
                  const variant = detailItem.variants?.find((v) => v.id === selVarId) || null;
                  const allOpts = detailItem.addonLinks?.flatMap((l) => l.addonGroup.options) || [];
                  const chosenAddons = allOpts.filter((o) => selAddonIds.includes(o.id));
                  addItemToCart(detailItem, variant, chosenAddons, detailQty, detailNote, detailSpice);
                  setDetailItem(null);
                }}
                className="flex-1 py-3 px-4 rounded-2xl bg-gradient-to-r from-orange-500 via-brand-600 to-amber-500 hover:brightness-110 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-extrabold shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.98]"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>
                  {detailItem.isAvailableNow
                    ? `Add to Order · ${sym}${detailUnitPrice.toFixed(0)} →`
                    : 'Currently Outside Schedule'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modern Animated Table Order & Checkout Sheet */}
      {cartOpen && (
        <div
          onClick={() => setCartOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4 animate-fade-in"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl border border-orange-100/80 w-full max-w-lg max-h-[92vh] flex flex-col overflow-hidden animate-scale-pop"
          >
            {/* Branded Dark-Orange Sheet Header */}
            <div className="px-5 py-4 bg-gradient-to-r from-slate-950 via-[#1f130d] to-[#2c1509] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-orange-400 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/30 relative">
                  <ShoppingBag className="w-5 h-5" />
                  {cartQty > 0 && (
                    <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-white text-brand-700 text-[10px] font-extrabold flex items-center justify-center shadow">
                      {cartQty}
                    </span>
                  )}
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold leading-tight">
                    Your {t('qr.table')} {data.table.tableNumber} Order
                  </h3>
                  <p className="text-[11px] text-amber-200/90 flex items-center gap-1.5 mt-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    {data.table.floorName} · Direct Live KOT to Kitchen
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close order sheet"
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-all hover:scale-105 active:scale-95"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scrollable Checkout Content */}
            <div className="p-4 sm:p-5 space-y-4 overflow-y-auto flex-1 bg-gradient-to-b from-[#fffaf5] to-white">
              {cart.length === 0 ? (
                <div className="py-10 text-center space-y-3">
                  <div className="w-14 h-14 rounded-2xl bg-orange-50 text-brand-600 mx-auto flex items-center justify-center">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <p className="font-bold text-slate-800">Your table tray is empty</p>
                  <Button size="sm" onClick={() => setCartOpen(false)}>
                    Browse Menu
                  </Button>
                </div>
              ) : (
                <>
                  {/* Animated Cart Item Cards */}
                  <div className="space-y-2.5">
                    {cart.map((c, idx) => (
                      <div
                        key={c.key}
                        style={{ animationDelay: `${Math.min(idx * 40, 200)}ms` }}
                        className="animate-fade-slide-up p-3 rounded-2xl bg-white border border-orange-100/90 shadow-sm hover:shadow-md transition-all flex items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          {c.imageUrl ? (
                            <img
                              src={c.imageUrl}
                              alt={c.name}
                              className="w-14 h-14 rounded-xl object-cover border border-slate-100 shadow-sm shrink-0"
                            />
                          ) : (
                            <div className="w-14 h-14 rounded-xl bg-orange-50 text-brand-700 font-bold text-xs flex items-center justify-center shrink-0">
                              <Utensils className="w-5 h-5" />
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            <p className="font-extrabold text-sm text-slate-900 truncate">{c.name}</p>
                            {(c.variantName || c.addonNames?.length > 0) && (
                              <p className="text-[11px] font-medium text-slate-500 truncate">
                                {[c.variantName, ...(c.addonNames || [])].filter(Boolean).join(' · ')}
                              </p>
                            )}
                            {c.notes && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200/70 text-[10px] font-bold text-amber-800 max-w-full truncate">
                                📝 {c.notes}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-col items-end gap-1.5 shrink-0">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-slate-900">{sym}{(c.price * c.qty).toFixed(0)}</span>
                            <button
                              type="button"
                              aria-label={`Remove ${c.name}`}
                              onClick={() => setCart((prev) => prev.filter((_, i) => i !== idx))}
                              className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div className="flex items-center gap-1.5 border border-orange-200 bg-orange-50/60 rounded-xl px-1.5 py-1">
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev
                                    .map((item, i) => (i === idx ? { ...item, qty: item.qty - 1 } : item))
                                    .filter((item) => item.qty > 0)
                                )
                              }
                              className="w-6 h-6 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-700 hover:text-brand-600 active:scale-90 transition-all"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span key={c.qty} className="text-xs font-extrabold w-5 text-center text-slate-900 animate-scale-pop">
                              {c.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() =>
                                setCart((prev) =>
                                  prev.map((item, i) => (i === idx ? { ...item, qty: item.qty + 1 } : item))
                                )
                              }
                              className="w-6 h-6 rounded-lg bg-white shadow-sm flex items-center justify-center text-slate-700 hover:text-brand-600 active:scale-90 transition-all"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Quick One-Tap Pairings */}
                  {(() => {
                    const inCartIds = new Set(cart.map((c) => c.menuItemId));
                    const pairings = (data?.menuItems || [])
                      .filter(
                        (it) =>
                          !inCartIds.has(it.id) &&
                          it.isAvailableNow &&
                          !(it.variants?.length > 0) &&
                          /naan|lassi|gulab jamun|lime soda|masala chai/i.test(it.name)
                      )
                      .slice(0, 4);
                    if (!pairings.length) return null;
                    return (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                            <Sparkles className="w-3 h-3 text-brand-600" /> Complete Your Meal
                          </p>
                          <button
                            type="button"
                            onClick={() => setCartOpen(false)}
                            className="text-[11px] font-extrabold text-brand-600 hover:underline"
                          >
                            + Browse More Dishes
                          </button>
                        </div>
                        <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                          {pairings.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => addItemToCart(p)}
                              className="shrink-0 flex items-center gap-2 p-2 pr-3 rounded-2xl bg-white border border-slate-200/90 hover:border-orange-300 hover:bg-orange-50/50 shadow-sm transition-all active:scale-95 text-left"
                            >
                              {p.imageUrl && (
                                <img src={p.imageUrl} alt={p.name} className="w-9 h-9 rounded-xl object-cover shrink-0" />
                              )}
                              <div>
                                <p className="text-[11px] font-extrabold text-slate-900 max-w-[115px] truncate">{p.name}</p>
                                <p className="text-[10px] font-bold text-brand-600">
                                  + Add · {sym}{Number(p.effectivePrice ?? p.basePrice).toFixed(0)}
                                </p>
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}

                  {/* Receipt Style Bill Breakdown */}
                  <div className="p-4 rounded-2xl bg-gradient-to-br from-orange-50/60 via-white to-amber-50/50 border border-orange-200/70 space-y-2 text-xs shadow-inner">
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Items Subtotal ({cartQty})</span>
                      <span className="font-bold text-slate-800">{sym}{cartSubtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 font-medium">
                      <span>Estimated GST ({totalTaxPct}%)</span>
                      <span className="font-bold text-slate-800">{sym}{estTax.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between items-center font-extrabold text-sm text-slate-950 pt-2 border-t border-dashed border-orange-200">
                      <span>Estimated Payable Total</span>
                      <span className="text-base text-brand-700">{sym}{estTotal.toFixed(2)}</span>
                    </div>
                  </div>

                  {/* Guest Info & Quick Order Notes */}
                  <div className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="relative">
                        <User className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          value={guestName}
                          onChange={(e) => setGuestName(e.target.value)}
                          placeholder="Your Name (optional)"
                          className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500"
                        />
                      </div>
                      <div className="relative">
                        <Phone className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-3" />
                        <input
                          value={guestPhone}
                          onChange={(e) => setGuestPhone(e.target.value)}
                          placeholder="Phone (for loyalty)"
                          className="w-full pl-9 pr-3 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex flex-wrap gap-1.5">
                        {[
                          'Serve starters first',
                          'Bring all together',
                          'Keep spice mild',
                        ].map((chip) => {
                          const active = notes.toLowerCase().includes(chip.toLowerCase());
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() =>
                                setNotes((prev) => {
                                  const parts = prev.split(',').map((s) => s.trim()).filter(Boolean);
                                  if (parts.some((p) => p.toLowerCase() === chip.toLowerCase())) {
                                    return parts.filter((p) => p.toLowerCase() !== chip.toLowerCase()).join(', ');
                                  }
                                  return [...parts, chip].join(', ');
                                })
                              }
                              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-all active:scale-95 ${
                                active
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-600 border-slate-200 hover:border-orange-300'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                      <input
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Order notes (e.g. table preferences)..."
                        className="w-full px-3.5 py-2 text-xs font-medium rounded-xl border border-slate-200 bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/25 focus:border-brand-500"
                      />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sticky Place Order Footer */}
            {cart.length > 0 && (
              <div className="px-5 py-3.5 bg-white/95 backdrop-blur-md border-t border-slate-100 space-y-1.5 shrink-0">
                <button
                  type="button"
                  disabled={placeOrderMut.isPending}
                  onClick={() =>
                    placeOrderMut.mutate({
                      customerName: guestName || undefined,
                      customerPhone: guestPhone || undefined,
                      notes: notes || undefined,
                      items: cart.map((c) => ({
                        menuItemId: c.menuItemId,
                        variantId: c.variantId,
                        addonOptionIds: c.addonOptionIds,
                        quantity: c.qty,
                        spicePreference: c.spicePreference || undefined,
                        notes: c.notes || undefined,
                      })),
                    })
                  }
                  className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-orange-500 via-brand-600 to-amber-500 hover:brightness-110 disabled:opacity-60 text-white text-sm sm:text-base font-extrabold shadow-xl shadow-orange-500/30 flex items-center justify-between transition-all active:scale-[0.98]"
                >
                  <span className="flex items-center gap-2">
                    <Flame className={`w-4 h-4 ${placeOrderMut.isPending ? 'animate-spin' : ''}`} />
                    {placeOrderMut.isPending ? 'Sending to Kitchen...' : t('qr.placeOrder')}
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-black/20 text-xs sm:text-sm font-extrabold">
                    {sym}{estTotal.toFixed(2)} est. →
                  </span>
                </button>
                <p className="text-[10px] text-center text-slate-400">
                  Sent live to kitchen • You can add more items anytime &amp; pay at the end
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Watch Menu Interactive Spotlight Reel */}
      <Modal
        open={reelOpen && featuredItems.length > 0}
        onClose={() => setReelOpen(false)}
        title="Chef's Tasting Showcase"
        maxWidth="max-w-lg"
      >
        {featuredItems[reelIdx] && (() => {
          const item = featuredItems[reelIdx];
          const price = Number(item.effectivePrice ?? item.basePrice);
          return (
            <div className="space-y-4">
              {/* Story Progress Strip */}
              <div className="flex gap-1.5">
                {featuredItems.map((fi, i) => (
                  <button
                    key={fi.id}
                    type="button"
                    onClick={() => setReelIdx(i)}
                    className={`h-1.5 flex-1 rounded-full transition-all ${
                      i === reelIdx ? 'bg-gradient-to-r from-orange-500 to-amber-500' : i < reelIdx ? 'bg-orange-200' : 'bg-slate-200'
                    }`}
                  />
                ))}
              </div>

              <div className="relative h-64 rounded-2xl overflow-hidden bg-slate-900 group">
                <img
                  key={item.id}
                  src={item.imageUrl}
                  alt={item.name}
                  className="w-full h-full object-cover animate-fade-in"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-transparent to-black/25" />
                <div className="absolute top-3 left-3 flex items-center gap-2">
                  <DietMark type={item.dietaryType} />
                  <span className="px-2.5 py-1 rounded-full bg-black/60 text-white text-[11px] font-bold backdrop-blur">
                    {reelIdx + 1} / {featuredItems.length}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setReelIdx((i) => (i - 1 + featuredItems.length) % featuredItems.length)}
                  className="absolute left-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow hover:scale-105 transition-transform"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setReelIdx((i) => (i + 1) % featuredItems.length)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 text-slate-900 flex items-center justify-center shadow hover:scale-105 transition-transform"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <div className="absolute bottom-3 left-4 right-4 text-white flex items-end justify-between gap-2">
                  <div>
                    <h3 className="text-xl font-extrabold">{i18n.language === 'hi' && item.nameHi ? item.nameHi : item.name}</h3>
                    <p className="text-xs text-slate-200 line-clamp-1">{item.description}</p>
                  </div>
                  <span className="text-xl font-extrabold text-amber-300 shrink-0">{sym}{price.toFixed(0)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <Button
                  variant="outline"
                  onClick={() => setReelIdx((i) => (i + 1) % featuredItems.length)}
                >
                  Next Dish →
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    setReelOpen(false);
                    openDetailModal(item);
                  }}
                >
                  Customize &amp; Order · {sym}{price.toFixed(0)}
                </Button>
              </div>



            </div>
          );
        })()}
      </Modal>

      {/* Guest Feedback Sheet */}
      {fbOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => {
            setFbOpen(false);
            setFbSuccess(false);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-scale-pop border border-orange-100/80"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Branded Dark-Amber Header */}
            <div className="relative overflow-hidden bg-gradient-to-r from-slate-950 via-[#1f130d] to-[#2c1509] px-5 pt-5 pb-4 text-white">
              <div className="pointer-events-none absolute -right-10 -top-10 w-36 h-36 rounded-full bg-amber-500/20 blur-2xl" />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-400 via-orange-500 to-rose-500 flex items-center justify-center shadow-lg shadow-orange-500/30 shrink-0">
                    <Star className="w-5 h-5 text-white fill-white" />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
                        Share Your Dining Feedback
                      </h3>
                    </div>
                    <p className="text-xs text-orange-200/80 mt-0.5">
                      {data.restaurant?.name} · Table {data.table?.tableNumber}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close feedback modal"
                  onClick={() => {
                    setFbOpen(false);
                    setFbSuccess(false);
                  }}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-all hover:rotate-90 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>



            </div>

            {fbSuccess ? (
              <div className="p-8 text-center space-y-4 animate-scale-pop">
                <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping" />
                  <span className="relative w-16 h-16 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
                    <CheckCircle2 className="w-8 h-8" />
                  </span>
                </div>
                <div className="space-y-1">
                  <h4 className="font-display text-xl font-extrabold text-slate-900">Thank You!</h4>
                  <p className="text-sm text-slate-500">
                    Your review has been shared directly with the {data.restaurant?.name} team.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setFbOpen(false);
                    setFbSuccess(false);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800 transition-colors"
                >
                  Back to Menu
                </button>
              </div>
            ) : (
              (() => {
                const activeStars = fbHoverRating || fbForm.rating || 5;
                const ratingMeta = {
                  1: { label: 'Needs Work', hint: 'Tell us what missed the mark', tone: 'bg-rose-50 text-rose-700 border-rose-200' },
                  2: { label: 'Fair', hint: 'We will work on improving this', tone: 'bg-amber-50 text-amber-700 border-amber-200' },
                  3: { label: 'Good', hint: 'Pleasant dining experience', tone: 'bg-yellow-50 text-amber-800 border-amber-200' },
                  4: { label: 'Great!', hint: 'Really enjoyed food & service', tone: 'bg-orange-50 text-brand-700 border-orange-200' },
                  5: { label: 'Outstanding!', hint: 'Loved every bite & moment', tone: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
                }[activeStars];
                const quickHighlights = [
                  'Delicious Food',
                  'Fast Service',
                  'Warm Hospitality',
                  'Great Ambience',
                  'Fresh & Hot',
                  'Great Value',
                ];
                return (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const mergedComment = [
                        fbTags.length ? `Highlights: ${fbTags.join(', ')}` : '',
                        fbForm.comment.trim(),
                      ]
                        .filter(Boolean)
                        .join(' — ');
                      feedbackMut.mutate({
                        guestName: fbForm.guestName.trim() || undefined,
                        rating: Number(fbForm.rating),
                        comment: mergedComment || undefined,
                      });
                    }}
                    className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
                  >
                    {/* Interactive Animated Star Selector */}
                    <div className="rounded-2xl bg-gradient-to-br from-orange-50/70 via-amber-50/40 to-white border border-orange-100 p-4 text-center space-y-3">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        How was your experience?
                      </span>

                      <div
                        className="flex items-center justify-center gap-2 sm:gap-3"
                        onMouseLeave={() => setFbHoverRating(0)}
                      >
                        {[1, 2, 3, 4, 5].map((starVal) => {
                          const filled = starVal <= activeStars;
                          const selected = starVal === fbForm.rating;
                          return (
                            <button
                              key={starVal}
                              type="button"
                              aria-label={`Rate ${starVal} out of 5 stars`}
                              onMouseEnter={() => setFbHoverRating(starVal)}
                              onClick={() => setFbForm({ ...fbForm, rating: starVal })}
                              className={`group relative w-11 h-11 sm:w-12 sm:h-12 rounded-2xl flex items-center justify-center transition-all duration-200 active:scale-90 ${
                                filled
                                  ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-md shadow-orange-500/25 -translate-y-0.5'
                                  : 'bg-white border border-slate-200 text-slate-300 hover:border-amber-300 hover:text-amber-300'
                              } ${selected ? 'ring-2 ring-orange-300 ring-offset-2 scale-105' : ''}`}
                            >
                              <Star
                                className={`w-6 h-6 transition-transform duration-200 group-hover:scale-110 ${
                                  filled ? 'fill-white' : ''
                                }`}
                              />
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-col items-center gap-1">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border transition-all ${ratingMeta.tone}`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          {ratingMeta.label} ({activeStars}/5)
                        </span>
                        <span className="text-[11px] text-slate-500">{ratingMeta.hint}</span>
                      </div>
                    </div>

                    {/* One-Tap Highlight Chips */}
                    <div className="space-y-2">
                      <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500">
                        What stood out? <span className="font-semibold normal-case text-slate-400">(tap to select)</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {quickHighlights.map((tag) => {
                          const active = fbTags.includes(tag);
                          return (
                            <button
                              key={tag}
                              type="button"
                              onClick={() =>
                                setFbTags((prev) =>
                                  prev.includes(tag) ? prev.filter((x) => x !== tag) : [...prev, tag]
                                )
                              }
                              className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all active:scale-95 ${
                                active
                                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm shadow-orange-500/25'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-brand-300 hover:bg-orange-50/50'
                              }`}
                            >
                              {active ? '✓ ' : '+ '}
                              {tag}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Icon-Prefixed Guest Name */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Your Name <span className="font-normal text-slate-400">(optional)</span>
                      </label>
                      <div className="relative">
                        <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={fbForm.guestName}
                          onChange={(e) => setFbForm({ ...fbForm, guestName: e.target.value })}
                          placeholder={`e.g. Guest at Table ${data.table?.tableNumber || ''}`}
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all"
                        />
                      </div>
                    </div>

                    {/* Comments Textarea */}
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label className="block text-xs font-bold text-slate-700">Comments</label>
                        <span className="text-[11px] text-slate-400 tabular-nums">
                          {fbForm.comment.length}/300
                        </span>
                      </div>
                      <textarea
                        rows={3}
                        maxLength={300}
                        value={fbForm.comment}
                        onChange={(e) => setFbForm({ ...fbForm, comment: e.target.value })}
                        placeholder="Share a compliment for the chef or how we can serve you even better..."
                        className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all resize-none"
                      />
                    </div>

                    {/* Gradient Submit CTA */}
                    <button
                      type="submit"
                      disabled={feedbackMut.isPending}
                      className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-brand-600 via-orange-500 to-amber-500 hover:from-brand-700 hover:to-amber-600 text-white font-display font-extrabold text-sm shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
                    >
                      <Heart className={`w-4 h-4 ${feedbackMut.isPending ? 'animate-ping' : 'fill-white/25'}`} />
                      {feedbackMut.isPending ? 'Sending Your Feedback...' : 'Submit Feedback'}
                    </button>
                  </form>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Call Waiter & Request Bill Interactive Sheet */}
      {serviceSheetOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
          onClick={() => {
            setServiceSheetOpen(null);
            setServiceSuccess(null);
          }}
        >
          <div
            className="relative w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-scale-pop border border-orange-100/80"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Branded Ambient Header */}
            <div className="relative overflow-hidden bg-gradient-to-r from-slate-950 via-[#1f130d] to-[#2c1509] px-5 pt-5 pb-4 text-white">
              <div
                className={`pointer-events-none absolute -right-10 -top-10 w-40 h-40 rounded-full blur-2xl ${
                  serviceSheetOpen === 'REQUEST_BILL' ? 'bg-emerald-500/25' : 'bg-amber-500/25'
                }`}
              />
              <div className="relative flex items-start justify-between gap-3">
                <div className="flex items-center gap-3.5">
                  <span
                    className={`relative w-11 h-11 rounded-2xl flex items-center justify-center shadow-lg shrink-0 ${
                      serviceSheetOpen === 'REQUEST_BILL'
                        ? 'bg-gradient-to-br from-emerald-400 to-teal-600 shadow-emerald-500/30'
                        : 'bg-gradient-to-br from-orange-400 via-amber-500 to-orange-600 shadow-orange-500/30'
                    }`}
                  >
                    {serviceSheetOpen === 'REQUEST_BILL' ? (
                      <Receipt className="w-5 h-5 text-white" />
                    ) : (
                      <Bell className="w-5 h-5 text-white" />
                    )}
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-slate-950 animate-pulse" />
                  </span>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white">
                        {serviceSheetOpen === 'REQUEST_BILL'
                          ? `Table ${data.table?.tableNumber} Check & Bill`
                          : `Call Waiter · Table ${data.table?.tableNumber}`}
                      </h3>
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 border border-white/15 text-[10px] font-bold text-emerald-300">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                        LIVE DESK
                      </span>
                    </div>
                    <p className="text-xs text-orange-200/80 mt-0.5">
                      {serviceSheetOpen === 'REQUEST_BILL'
                        ? 'Review your summary & choose how you want to settle'
                        : 'Choose a request below — avg server arrival ~60s'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Close service sheet"
                  onClick={() => {
                    setServiceSheetOpen(null);
                    setServiceSuccess(null);
                  }}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/80 hover:text-white flex items-center justify-center transition-all hover:rotate-90 shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>



            </div>

            {serviceSuccess ? (
              <div className="p-8 text-center space-y-4 animate-scale-pop">
                <div className="relative mx-auto w-16 h-16 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full bg-emerald-400/25 animate-ping" />
                  <span className="relative w-16 h-16 rounded-full bg-gradient-to-br from-emerald-400 to-teal-600 text-white flex items-center justify-center shadow-lg shadow-emerald-500/30">
                    <CheckCircle2 className="w-8 h-8" />
                  </span>
                </div>
                <div className="space-y-1">
                  <h4 className="font-display text-xl font-extrabold text-slate-900">
                    {serviceSuccess === 'REQUEST_BILL'
                      ? 'Bill Request Sent!'
                      : serviceSuccess === 'WATER_REFILL'
                      ? 'Water Refill Alert Sent!'
                      : serviceSuccess === 'CUTLERY'
                      ? 'Cutlery Request Sent!'
                      : 'Waiter Alerted!'}
                  </h4>
                  <p className="text-sm text-slate-500">
                    Our floor server for Table {data.table?.tableNumber} has received your request and will be right with you.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setServiceSheetOpen(null);
                    setServiceSuccess(null);
                  }}
                  className="px-6 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-extrabold hover:bg-slate-800 transition-colors"
                >
                  Back to Menu
                </button>
              </div>
            ) : serviceSheetOpen === 'CALL_WAITER' ? (
              (() => {
                const activeWaiterCalls = (data.session?.serviceRequests || []).filter(
                  (r) => r.requestType !== 'REQUEST_BILL'
                );
                const waiterOptions = [
                  {
                    type: 'CALL_WAITER',
                    label: 'Waiter Assistance',
                    sub: 'General help at table',
                    cta: 'Call Waiter Now',
                    Icon: Bell,
                    iconBg: 'from-orange-400 to-brand-600',
                    activeBorder: 'border-brand-500 bg-orange-50/90 ring-2 ring-orange-200 shadow-md shadow-orange-500/10',
                    idleBorder: 'border-orange-200/80 bg-orange-50/40 hover:bg-orange-50/80 hover:border-brand-300',
                    titleClr: 'text-brand-700',
                  },
                  {
                    type: 'WATER_REFILL',
                    label: 'Water Refill',
                    sub: 'Fresh chilled / regular',
                    cta: 'Request Water Refill',
                    Icon: Droplets,
                    iconBg: 'from-sky-400 to-blue-600',
                    activeBorder: 'border-sky-500 bg-sky-50/90 ring-2 ring-sky-200 shadow-md shadow-sky-500/10',
                    idleBorder: 'border-sky-200/80 bg-sky-50/40 hover:bg-sky-50/80 hover:border-sky-300',
                    titleClr: 'text-sky-700',
                  },
                  {
                    type: 'CUTLERY',
                    label: 'Cutlery & Napkins',
                    sub: 'Spoons, forks, tissues',
                    cta: 'Request Cutlery & Napkins',
                    Icon: Utensils,
                    iconBg: 'from-amber-400 to-orange-500',
                    activeBorder: 'border-amber-500 bg-amber-50/90 ring-2 ring-amber-200 shadow-md shadow-amber-500/10',
                    idleBorder: 'border-amber-200/80 bg-amber-50/40 hover:bg-amber-50/80 hover:border-amber-300',
                    titleClr: 'text-amber-800',
                  },
                  {
                    type: 'OTHER',
                    label: 'Clean / Other',
                    sub: 'Custom table request',
                    cta: 'Send Custom Request',
                    Icon: MessageSquare,
                    iconBg: 'from-slate-600 to-slate-800',
                    activeBorder: 'border-slate-700 bg-slate-100/90 ring-2 ring-slate-200 shadow-md',
                    idleBorder: 'border-slate-200 bg-slate-50/60 hover:bg-slate-100/80 hover:border-slate-300',
                    titleClr: 'text-slate-800',
                  },
                ];
                const activeOpt = waiterOptions.find((o) => o.type === selectedWaiterType) || waiterOptions[0];
                const quickNotes = ['Extra Plates', 'Mint Chutney', 'Wet Wipes', 'Warm Water', 'With Ice', 'Clear Table'];

                return (
                  <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                    {activeWaiterCalls.length > 0 && (
                      <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50 border border-orange-200 flex items-center justify-between gap-2 animate-fade-slide-up">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="relative w-7 h-7 rounded-full bg-brand-100 text-brand-600 flex items-center justify-center shrink-0">
                            <span className="absolute inset-0 rounded-full bg-brand-400/30 animate-ping" />
                            <Clock className="w-3.5 h-3.5 relative" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900 truncate">
                              Active: {activeWaiterCalls[0].requestType.replace(/_/g, ' ')}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {activeWaiterCalls[0].status === 'ACKNOWLEDGED'
                                ? 'Server acknowledged — heading to your table!'
                                : 'Received by floor team'}
                            </p>
                          </div>
                        </div>
                        <Badge tone={activeWaiterCalls[0].status === 'ACKNOWLEDGED' ? 'sky' : 'amber'}>
                          {activeWaiterCalls[0].status === 'ACKNOWLEDGED' ? 'On Way' : 'Pending'}
                        </Badge>
                      </div>
                    )}

                    {/* Illustrated 2x2 Interactive Request Cards */}
                    <div className="grid grid-cols-2 gap-2.5">
                      {waiterOptions.map((opt) => {
                        const OptIcon = opt.Icon;
                        const isSel = selectedWaiterType === opt.type;
                        return (
                          <button
                            key={opt.type}
                            type="button"
                            disabled={serviceMut.isPending}
                            onClick={() => setSelectedWaiterType(opt.type)}
                            className={`group relative text-left p-3.5 rounded-2xl border transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-50 ${
                              isSel ? opt.activeBorder : opt.idleBorder
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2 mb-2">
                              <span
                                className={`w-8 h-8 rounded-xl bg-gradient-to-br ${opt.iconBg} text-white flex items-center justify-center shadow-sm transition-transform duration-200 group-hover:scale-110 ${
                                  isSel ? 'scale-105' : ''
                                }`}
                              >
                                <OptIcon className="w-4 h-4" />
                              </span>
                              <span
                                className={`w-5 h-5 rounded-full flex items-center justify-center border transition-all ${
                                  isSel
                                    ? 'bg-brand-600 border-brand-600 text-white scale-100'
                                    : 'bg-white/80 border-slate-200 text-transparent scale-90'
                                }`}
                              >
                                <Check className="w-3 h-3 stroke-[3]" />
                              </span>
                            </div>
                            <span className={`block text-xs font-extrabold ${opt.titleClr}`}>{opt.label}</span>
                            <span className="block text-[11px] text-slate-500 mt-0.5 leading-snug">{opt.sub}</span>
                          </button>
                        );
                      })}
                    </div>

                    {/* One-Tap Quick Note Pills */}
                    <div className="space-y-2">
                      <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        Quick Add-Ons <span className="font-semibold normal-case text-slate-400">(optional)</span>
                      </label>
                      <div className="flex flex-wrap gap-1.5">
                        {quickNotes.map((chip) => {
                          const hasChip = waiterNote.toLowerCase().includes(chip.toLowerCase());
                          return (
                            <button
                              key={chip}
                              type="button"
                              onClick={() =>
                                setWaiterNote((prev) =>
                                  hasChip
                                    ? prev
                                        .split(',')
                                        .map((p) => p.trim())
                                        .filter((p) => p && p.toLowerCase() !== chip.toLowerCase())
                                        .join(', ')
                                    : prev.trim()
                                    ? `${prev.trim()}, ${chip}`
                                    : chip
                                )
                              }
                              className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all active:scale-95 ${
                                hasChip
                                  ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                                  : 'bg-slate-50 text-slate-600 border-slate-200 hover:border-brand-300 hover:bg-orange-50/50'
                              }`}
                            >
                              {hasChip ? '✓ ' : '+ '}
                              {chip}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Icon-Prefixed Note Input */}
                    <div className="space-y-1.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Custom Note for Server
                      </label>
                      <div className="relative">
                        <MessageSquare className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          type="text"
                          value={waiterNote}
                          onChange={(e) => setWaiterNote(e.target.value)}
                          placeholder="e.g. Baby chair, extra spice, tissue box..."
                          className="w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50/60 focus:bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10 transition-all"
                        />
                      </div>
                    </div>

                    {/* Dynamic Primary CTA */}
                    <button
                      type="button"
                      disabled={serviceMut.isPending}
                      onClick={() =>
                        serviceMut.mutate({
                          requestType: selectedWaiterType,
                          message: waiterNote.trim() || `${activeOpt.label} requested`,
                        })
                      }
                      className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-brand-600 via-orange-500 to-amber-500 hover:from-brand-700 hover:to-amber-600 text-white font-display font-extrabold text-sm shadow-lg shadow-orange-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
                    >
                      <Bell className={`w-4 h-4 ${serviceMut.isPending ? 'animate-ping' : ''}`} />
                      {serviceMut.isPending ? 'Alerting Floor Server...' : activeOpt.cta}
                    </button>
                  </div>
                );
              })()
            ) : (
              (() => {
                const sessionOrders = data.session?.orders || [];
                const activeBill = data.session?.bills?.[0];
                const isPaid = activeBill?.status === 'PAID';
                const isPartial = activeBill?.status === 'PARTIAL';
                const ordersSubtotal = sessionOrders.reduce((s, o) => s + Number(o.subtotal || 0), 0);
                const estTaxRate = (data.taxRates || []).reduce((s, tr) => s + Number(tr.rate || 0), 0) || 5;
                const grandTotal = activeBill
                  ? Number(activeBill.grandTotal)
                  : ordersSubtotal * (1 + estTaxRate / 100);
                const paidAmount = activeBill ? Number(activeBill.paidAmount || 0) : 0;
                const balanceDue = activeBill ? Math.max(0, grandTotal - paidAmount) : grandTotal;
                const activeBillReq = (data.session?.serviceRequests || []).find(
                  (r) => r.requestType === 'REQUEST_BILL'
                );
                const alreadyRequested =
                  data.session?.status === 'BILL_REQUESTED' || Boolean(activeBillReq);
                const allOrderedItems = sessionOrders.flatMap((o) => o.items || []);
                const totalDishCount = allOrderedItems.reduce((s, it) => s + Number(it.quantity || 1), 0);
                const splitBase = isPaid ? grandTotal : balanceDue;
                const perPersonAmt = billSplitWays > 1 ? splitBase / billSplitWays : 0;

                return (
                  <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
                    {/* Active Server Status Pill when Bill Requested & Unpaid */}
                    {alreadyRequested && !isPaid && (
                      <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-center justify-between gap-2 animate-fade-slide-up">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span className="relative w-7 h-7 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                            <span className="absolute inset-0 rounded-full bg-emerald-400/30 animate-ping" />
                            <Clock className="w-3.5 h-3.5 relative" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-slate-900">
                              {activeBillReq?.status === 'ACKNOWLEDGED'
                                ? 'Server is bringing your check!'
                                : 'Bill Request Active'}
                            </p>
                            {activeBillReq?.message && (
                              <p className="text-[11px] text-slate-600 truncate">{activeBillReq.message}</p>
                            )}
                          </div>
                        </div>
                        <Badge tone={activeBillReq?.status === 'ACKNOWLEDGED' ? 'sky' : 'emerald'}>
                          {activeBillReq?.status === 'ACKNOWLEDGED' ? 'On Way' : 'Notified'}
                        </Badge>
                      </div>
                    )}

                    {/* Perforated Luxury Receipt Folio Card */}
                    {activeBill || sessionOrders.length > 0 ? (
                      <div
                        className={`relative rounded-2xl border overflow-hidden shadow-sm transition-all ${
                          isPaid
                            ? 'bg-gradient-to-b from-emerald-50/80 via-white to-emerald-50/40 border-emerald-200'
                            : 'bg-gradient-to-b from-slate-50/90 via-white to-orange-50/25 border-slate-200/90'
                        }`}
                      >
                        <div className="p-4 space-y-2.5">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className={`w-6 h-6 rounded-lg flex items-center justify-center text-white shrink-0 ${
                                  isPaid ? 'bg-emerald-600' : 'bg-slate-800'
                                }`}
                              >
                                <Receipt className="w-3.5 h-3.5" />
                              </span>
                              <span className="text-xs font-extrabold text-slate-900 truncate">
                                {activeBill
                                  ? `Official Bill · ${activeBill.billNumber}`
                                  : `Table ${data.table?.tableNumber} Folio (${sessionOrders.length} KOT)`}
                              </span>
                            </div>
                            {activeBill ? (
                              <span
                                className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border ${
                                  isPaid
                                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                                    : isPartial
                                    ? 'bg-amber-100 text-amber-800 border-amber-200'
                                    : 'bg-orange-100 text-brand-700 border-orange-200'
                                }`}
                              >
                                {isPaid && <Check className="w-3 h-3 stroke-[3]" />}
                                {activeBill.status}
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-orange-100 text-brand-700 text-[10px] font-extrabold">
                                LIVE ESTIMATE
                              </span>
                            )}
                          </div>

                          {/* Collapsible Itemized Dish Breakdown */}
                          {allOrderedItems.length > 0 && (
                            <div className="pt-1">
                              <button
                                type="button"
                                onClick={() => setBillItemsExpanded((v) => !v)}
                                className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-100/80 hover:bg-slate-100 text-[11px] font-bold text-slate-700 transition-colors"
                              >
                                <span>
                                  {billItemsExpanded ? 'Hide' : 'View'} ordered items ({totalDishCount})
                                </span>
                                {billItemsExpanded ? (
                                  <ChevronUp className="w-3.5 h-3.5 text-slate-500" />
                                ) : (
                                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                                )}
                              </button>
                              {billItemsExpanded && (
                                <div className="mt-2 space-y-1.5 max-h-36 overflow-y-auto pr-1 animate-fade-in">
                                  {allOrderedItems.map((it) => (
                                    <div
                                      key={it.id}
                                      className="flex items-center justify-between text-[11px] text-slate-600 px-1"
                                    >
                                      <span className="truncate pr-2">
                                        <span className="font-bold text-slate-800">{it.quantity}×</span> {it.itemName}
                                        {it.variantName ? ` (${it.variantName})` : ''}
                                      </span>
                                      <span className="font-semibold tabular-nums shrink-0 text-slate-800">
                                        {sym}{Number(it.totalPrice ?? Number(it.unitPrice || 0) * Number(it.quantity || 1)).toFixed(2)}
                                      </span>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}

                          {/* Line Items */}
                          <div className="space-y-1.5 pt-1 text-xs">
                            <div className="flex justify-between text-slate-600">
                              <span>Subtotal</span>
                              <span className="tabular-nums font-semibold">
                                {sym}{Number(activeBill ? activeBill.subtotal : ordersSubtotal).toFixed(2)}
                              </span>
                            </div>

                            {activeBill && Number(activeBill.discountTotal || 0) > 0 && (
                              <div className="flex justify-between text-emerald-700 font-semibold">
                                <span>Discount</span>
                                <span className="tabular-nums">-{sym}{Number(activeBill.discountTotal).toFixed(2)}</span>
                              </div>
                            )}

                            {activeBill && Number(activeBill.serviceCharge || 0) > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Service Charge</span>
                                <span className="tabular-nums font-semibold">
                                  {sym}{Number(activeBill.serviceCharge).toFixed(2)}
                                </span>
                              </div>
                            )}

                            {activeBill?.taxLines?.length > 0 ? (
                              activeBill.taxLines.map((tl) => (
                                <div key={tl.id} className="flex justify-between text-slate-500">
                                  <span>
                                    {tl.taxName} ({Number(tl.taxRate)}%)
                                  </span>
                                  <span className="tabular-nums font-semibold">
                                    {sym}{Number(tl.taxAmount).toFixed(2)}
                                  </span>
                                </div>
                              ))
                            ) : (
                              <div className="flex justify-between text-slate-600">
                                <span>{activeBill ? 'Taxes & Charges' : `Estimated GST (${estTaxRate}%)`}</span>
                                <span className="tabular-nums font-semibold">
                                  {sym}
                                  {Number(
                                    activeBill ? activeBill.taxTotal : ordersSubtotal * (estTaxRate / 100)
                                  ).toFixed(2)}
                                </span>
                              </div>
                            )}

                            {activeBill && paidAmount > 0 && (
                              <div className="flex justify-between text-emerald-700 font-semibold">
                                <span>
                                  Paid
                                  {activeBill.payments?.[0]?.method ? ` (${activeBill.payments[0].method})` : ''}
                                </span>
                                <span className="tabular-nums">-{sym}{paidAmount.toFixed(2)}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Perforated Ticket Cutout Divider */}
                        <div className="relative flex items-center px-4">
                          <span className="absolute -left-2.5 w-5 h-5 rounded-full bg-white border border-slate-200/90" />
                          <div className="w-full border-t border-dashed border-slate-300" />
                          <span className="absolute -right-2.5 w-5 h-5 rounded-full bg-white border border-slate-200/90" />
                        </div>

                        {/* Bottom Folio Total */}
                        <div className="px-4 py-3 flex items-center justify-between">
                          <div>
                            <span className="block font-display font-extrabold text-sm text-slate-900">
                              {isPaid ? 'Total Settled' : isPartial ? 'Balance Due' : activeBill ? 'Payable Total' : 'Estimated Payable'}
                            </span>
                            {isPaid && (
                              <span className="block text-[11px] font-bold text-emerald-600">
                                Balance Due: {sym}0.00
                              </span>
                            )}
                          </div>
                          <span
                            className={`font-display font-extrabold text-lg tabular-nums ${
                              isPaid ? 'text-emerald-700' : 'text-brand-700'
                            }`}
                          >
                            {sym}{(isPaid ? grandTotal : balanceDue).toFixed(2)}
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="p-4 rounded-2xl bg-amber-50/70 border border-amber-200 text-xs text-amber-900">
                        No orders have been placed on Table {data.table?.tableNumber} yet. You can still alert your server below if you need billing assistance.
                      </div>
                    )}

                    {/* Quick Split Estimator Bar */}
                    {splitBase > 0 && (
                      <div className="px-3.5 py-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-1.5">
                          <User className="w-3.5 h-3.5 text-slate-500" />
                          <span className="text-[11px] font-extrabold text-slate-700">Split Bill:</span>
                          {[1, 2, 3, 4, 6].map((ways) => (
                            <button
                              key={ways}
                              type="button"
                              onClick={() => setBillSplitWays(ways)}
                              className={`w-6 h-6 rounded-lg text-[11px] font-extrabold transition-all ${
                                billSplitWays === ways
                                  ? 'bg-slate-900 text-white shadow-sm'
                                  : 'bg-white border border-slate-200 text-slate-600 hover:border-slate-300'
                              }`}
                            >
                              {ways}
                            </button>
                          ))}
                        </div>
                        {billSplitWays > 1 ? (
                          <span className="px-2.5 py-0.5 rounded-full bg-brand-50 border border-brand-200 text-[11px] font-extrabold text-brand-700 tabular-nums animate-scale-pop">
                            {sym}{perPersonAmt.toFixed(2)} / person
                          </span>
                        ) : (
                          <span className="text-[11px] text-slate-400 font-medium">Tap to split</span>
                        )}
                      </div>
                    )}

                    {/* Smart Footer: Celebratory Actions if PAID, Payment Picker + Request if Unpaid */}
                    {isPaid ? (
                      <div className="space-y-3 animate-fade-slide-up">
                        <div className="p-3.5 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-emerald-500/5 border border-emerald-200 flex items-center gap-3">
                          <span className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-sm">
                            <CheckCircle2 className="w-5 h-5" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-extrabold text-emerald-900">
                              Bill Settled &amp; Paid in Full!
                            </p>
                            <p className="text-[11px] text-emerald-700">
                              Thank you for dining at {data.restaurant?.name}. Hope to see you again!
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-2.5">
                          <button
                            type="button"
                            onClick={() => {
                              setServiceSheetOpen(null);
                              setFbOpen(true);
                            }}
                            className="py-3 px-4 rounded-2xl bg-gradient-to-r from-brand-600 via-orange-500 to-amber-500 text-white font-display font-extrabold text-xs shadow-md shadow-orange-500/25 flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-all"
                          >
                            <Star className="w-3.5 h-3.5 fill-white" />
                            Rate Experience
                          </button>
                          <button
                            type="button"
                            disabled={serviceMut.isPending}
                            onClick={() =>
                              serviceMut.mutate({
                                requestType: 'OTHER',
                                message: `Guest requested printed receipt for ${activeBill.billNumber}`,
                              })
                            }
                            className="py-3 px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-display font-extrabold text-xs flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all disabled:opacity-60"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Printed Receipt
                          </button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="space-y-2">
                          <label className="block text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                            Preferred Payment Mode
                          </label>
                          <div className="grid grid-cols-3 gap-2">
                            {[
                              { id: 'UPI', label: 'UPI / QR', sub: 'GPay, PhonePe', Icon: Smartphone },
                              { id: 'CARD', label: 'Card', sub: 'Tap / Swipe POS', Icon: CreditCard },
                              { id: 'CASH', label: 'Cash', sub: 'Pay at table', Icon: Banknote },
                            ].map((pm) => {
                              const PayIcon = pm.Icon;
                              const isSel = billPayMethod === pm.id;
                              return (
                                <button
                                  key={pm.id}
                                  type="button"
                                  onClick={() => setBillPayMethod(pm.id)}
                                  className={`relative p-3 rounded-2xl border text-left transition-all hover:-translate-y-0.5 active:scale-[0.98] ${
                                    isSel
                                      ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200 text-emerald-900 shadow-sm'
                                      : 'bg-slate-50/70 text-slate-700 border-slate-200 hover:border-emerald-300'
                                  }`}
                                >
                                  <div className="flex items-start justify-between mb-1.5">
                                    <span
                                      className={`w-7 h-7 rounded-xl flex items-center justify-center transition-colors ${
                                        isSel
                                          ? 'bg-emerald-600 text-white'
                                          : 'bg-white border border-slate-200 text-slate-500'
                                      }`}
                                    >
                                      <PayIcon className="w-3.5 h-3.5" />
                                    </span>
                                    <span
                                      className={`w-4 h-4 rounded-full flex items-center justify-center border transition-all ${
                                        isSel
                                          ? 'bg-emerald-600 border-emerald-600 text-white'
                                          : 'bg-white border-slate-200 text-transparent'
                                      }`}
                                    >
                                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                                    </span>
                                  </div>
                                  <span className="block text-xs font-extrabold leading-tight">{pm.label}</span>
                                  <span className="block text-[10px] opacity-75 mt-0.5 truncate">{pm.sub}</span>
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={serviceMut.isPending}
                          onClick={() =>
                            serviceMut.mutate({
                              requestType: 'REQUEST_BILL',
                              message: `Preferred payment: ${billPayMethod}${
                                balanceDue > 0 ? ` · Due ${sym}${balanceDue.toFixed(0)}` : ''
                              }${billSplitWays > 1 ? ` · Split ${billSplitWays}x` : ''}`,
                            })
                          }
                          className="w-full py-3.5 px-5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white font-display font-extrabold text-sm shadow-lg shadow-emerald-500/30 flex items-center justify-center gap-2 transition-all active:scale-[0.99] disabled:opacity-60"
                        >
                          <Receipt className={`w-4 h-4 ${serviceMut.isPending ? 'animate-bounce' : ''}`} />
                          {serviceMut.isPending
                            ? 'Sending Bill Request...'
                            : alreadyRequested
                            ? `Notify Server Again (${billPayMethod})`
                            : `Send Bill Request (${billPayMethod})`}
                        </button>
                      </>
                    )}
                  </div>
                );
              })()
            )}
          </div>
        </div>
      )}

      {/* Guest Wi-Fi Access & Scannable Table Wi-Fi QR Modal */}
      <Modal
        open={wifiOpen && Boolean(data?.wifi)}
        onClose={() => setWifiOpen(false)}
        title={`${data.restaurant.name} · Table ${data.table.tableNumber} Guest Wi-Fi`}
        maxWidth="max-w-md"
      >
        {data?.wifi && (
          <div className="space-y-4 text-center">
            <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200 space-y-2">
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-700">
                Scan to Auto-Connect
              </p>
              {data.wifi.qrDataUrl && (
                <img
                  src={data.wifi.qrDataUrl}
                  alt="Table Wi-Fi QR"
                  className="w-44 h-44 mx-auto rounded-2xl bg-white p-2 border border-sky-100 shadow-sm"
                />
              )}
              {data.wifi.note && <p className="text-[11px] text-slate-600">{data.wifi.note}</p>}
            </div>

            <div className="space-y-2.5 text-left">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between">
                <div>
                  <p className="text-[10px] font-bold uppercase text-slate-400">Wi-Fi Network (SSID)</p>
                  <p className="text-sm font-extrabold text-slate-900 font-mono">{data.wifi.ssid}</p>
                </div>
                <span className="px-2 py-0.5 rounded-md bg-slate-200/70 text-[10px] font-bold text-slate-700">
                  {data.wifi.encryption || 'WPA'}
                </span>
              </div>

              {data.wifi.encryption !== 'nopass' && (
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Password</p>
                    <p className="text-sm font-extrabold text-slate-900 font-mono truncate">
                      {wifiPassShown ? data.wifi.password : '••••••••••••'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setWifiPassShown((s) => !s)}
                      className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-slate-100"
                      title={wifiPassShown ? 'Hide password' : 'Show password'}
                    >
                      {wifiPassShown ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(data.wifi.password || '');
                        setWifiCopied(true);
                        setTimeout(() => setWifiCopied(false), 1800);
                      }}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-extrabold text-white"
                      style={{ backgroundColor: qrPrimary }}
                    >
                      {wifiCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                      {wifiCopied ? 'Copied!' : 'Copy'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Interactive Table Games, Quizzes & Loyalty Hub */}
      <TableGamesHubModal
        open={gamesOpen}
        onClose={() => setGamesOpen(false)}
        restaurantName={data.restaurant.name}
        tableNumber={data.table.tableNumber}
        gamesData={data.games}
        primaryColor={qrPrimary}
        onSubmitScore={async (payload) => {
          const res = await api.post(`/public/qr/${token}/games/score`, payload);
          qc.invalidateQueries({ queryKey: ['qr-menu', token] });
          return res.data.data;
        }}
      />
    </div>
  );
}
