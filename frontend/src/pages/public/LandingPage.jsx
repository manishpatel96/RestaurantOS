import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  ArrowUp,
  Sparkles,
  ChefHat,
  QrCode,
  ShoppingBag,
  Receipt,
  Package,
  ShieldCheck,
  Clock,
  Check,
  Star,
  ChevronDown,
  Flame,
  Users,
  BarChart3,
  UtensilsCrossed,
  Globe,
  Zap,
  Layers,
  Play,
  Menu,
  X,
  CheckCircle2,
  Building2,
  Bell,
  Calculator,
  Smartphone,
  Cpu,
  TrendingUp,
  Plus,
  RotateCcw,
  Pause,
} from 'lucide-react';
import { useAuthStore } from '../../store/authStore';

function Reveal({ children, className = '', delay = 0 }) {
  const ref = useRef(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '40px 0px 40px 0px' }
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={ref}
      style={{ transitionDelay: `${delay}ms` }}
      className={`transition-all duration-700 ease-out ${
        visible ? 'opacity-100 translate-y-0 scale-100' : 'opacity-0 translate-y-7 scale-[0.985]'
      } ${className}`}
    >
      {children}
    </div>
  );
}

const PARTNER_BRANDS = [
  'Spice Garden',
  'Urban Thali House',
  'Coastal & Curry Co.',
  'Saffron Lounge',
  'Brew & Bake Bistro',
  'Royal Tandoor',
];

const HERO_PREVIEWS = {
  qr: {
    id: 'qr',
    label: 'Guest QR Menu',
    badge: 'Table T1 · Live Session',
    title: 'Interactive Visual QR Dining',
    desc: 'Tap + on any dish below to simulate adding straight to Table T1.',
    items: [
      { id: 'pt', name: 'Smoky Paneer Tikka', price: 280, tag: 'Chef Special · 12m', img: '/dishes/paneer-tikka.jpg' },
      { id: 'bc', name: 'Butter Chicken Masala', price: 360, tag: 'Best Seller · 15m', img: '/dishes/real/butter-chicken-01.jpg' },
      { id: 'ml', name: 'Mango Lassi Chilled', price: 140, tag: 'Beverages · 4m', img: '/dishes/real/mango-lassi-01.jpg' },
    ],
    footerLabel: 'Live Kitchen ETA · Real-Time Ring',
  },
  kds: {
    id: 'kds',
    label: 'Kitchen KDS',
    badge: 'Tandoor & Curry Stations',
    title: 'Zero-Paper Real-Time KOT Routing',
    desc: 'Every dish routes straight to its assigned prep station via Socket.IO with live age timers.',
    tickets: [
      { ord: 'ORD-0142', table: 'Table T1 · Dine-In', mins: '4m', status: 'PREPARING', dish: '2× Paneer Tikka · No onion' },
      { ord: 'ORD-0143', table: 'Table T4 · QR Order', mins: '1m', status: 'NEW', dish: '1× Hyderabadi Biryani · Extra raita' },
      { ord: 'ORD-0140', table: 'Takeaway #09', mins: '9m', status: 'READY', dish: '2× Mango Lassi + Crispy Corn' },
    ],
    footerLabel: 'Socket.IO Sync · <120ms latency',
  },
  pos: {
    id: 'pos',
    label: 'POS & GST Billing',
    badge: 'Split Bills · UPI / Card / Cash',
    title: 'Fast Checkout & Automated Inventory',
    desc: 'Take walk-in or table orders in seconds, split checks by amount or item, and auto-deduct stock.',
    metrics: [
      { k: 'Today Sales', v: '₹48,920', delta: '+18.4%' },
      { k: 'Active Tables', v: '11 / 14', delta: '78% Full' },
      { k: 'Avg Ticket', v: '₹845', delta: 'Fast Turn' },
    ],
    footerLabel: 'GST Invoice Ready · Multi-Branch Safe',
  },
};

const MARQUEE_DISHES = [
  { name: 'Tandoor & Starters', img: '/dishes/real/paneer-tikka-01.jpg', tag: '24 Categories' },
  { name: 'Woodfired Pizza', img: '/dishes/real/pizza-01.jpg', tag: 'Live Add-ons' },
  { name: 'Dum Biryani & Bowls', img: '/dishes/real/veg-biryani-01.jpg', tag: 'Station KOT' },
  { name: 'Craft Mocktails', img: '/dishes/real/mojito-01.jpg', tag: '18 Drink Groups' },
  { name: 'Gourmet Burgers', img: '/dishes/real/burger-01.jpg', tag: 'Fast Prep' },
  { name: 'Artisan Pasta', img: '/dishes/real/pasta-01.jpg', tag: 'Custom Spice' },
  { name: 'Cold Coffee & Frappes', img: '/dishes/real/cold-coffee-01.jpg', tag: 'Bar Display' },
  { name: 'South Indian Classics', img: '/dishes/real/south-indian-01.jpg', tag: 'Breakfast Hours' },
  { name: 'Waffles & Desserts', img: '/dishes/real/waffles-01.jpg', tag: 'Sweet Upsells' },
  { name: 'Royal Indian Thali', img: '/dishes/real/thali-01.jpg', tag: 'Combo Packs' },
];

const MENU_GALLERY = [
  { group: 'indian', name: 'Smoky Paneer Tikka', cat: 'Starters & Tandoor', price: '₹280', prep: '12 min', veg: true, img: '/dishes/real/paneer-tikka-01.jpg' },
  { group: 'indian', name: 'Awadhi Veg Dum Biryani', cat: 'Biryani & Rice', price: '₹320', prep: '18 min', veg: true, img: '/dishes/real/veg-biryani-01.jpg' },
  { group: 'indian', name: 'Royal Maharaja Thali', cat: 'Thali & Combos', price: '₹450', prep: '15 min', veg: true, img: '/dishes/real/thali-01.jpg' },
  { group: 'indian', name: 'Coastal Masala Prawns', cat: 'Seafood', price: '₹490', prep: '16 min', veg: false, img: '/dishes/real/seafood-01.jpg' },
  { group: 'global', name: 'Margherita Artisan Pizza', cat: 'Pizza', price: '₹340', prep: '14 min', veg: true, img: '/dishes/real/pizza-01.jpg' },
  { group: 'global', name: 'Creamy Alfredo Penne', cat: 'Pasta', price: '₹310', prep: '12 min', veg: true, img: '/dishes/real/pasta-01.jpg' },
  { group: 'global', name: 'Crispy Smash Burger', cat: 'Burgers', price: '₹240', prep: '10 min', veg: false, img: '/dishes/real/burger-01.jpg' },
  { group: 'global', name: 'Szechuan Hakka Noodles', cat: 'Chinese & Asian', price: '₹260', prep: '11 min', veg: true, img: '/dishes/real/chinese-01.jpg' },
  { group: 'drinks', name: 'Virgin Mint Mojito', cat: 'Mocktails', price: '₹160', prep: '4 min', veg: true, img: '/dishes/real/mojito-01.jpg' },
  { group: 'drinks', name: 'Belgian Mocha Cold Coffee', cat: 'Cold Coffee', price: '₹180', prep: '5 min', veg: true, img: '/dishes/real/cold-coffee-01.jpg' },
  { group: 'drinks', name: 'Alphonso Mango Lassi', cat: 'Lassi & Traditional', price: '₹140', prep: '4 min', veg: true, img: '/dishes/real/mango-lassi-01.jpg' },
  { group: 'desserts', name: 'Belgian Berry Waffles', cat: 'Waffles & Pancakes', price: '₹250', prep: '9 min', veg: true, img: '/dishes/real/waffles-01.jpg' },
  { group: 'desserts', name: 'Saffron Gulab Jamun', cat: 'Desserts', price: '₹130', prep: '5 min', veg: true, img: '/dishes/real/gulab-jamun-01.jpg' },
  { group: 'desserts', name: 'Crispy Masala Dosa', cat: 'South Indian', price: '₹190', prep: '8 min', veg: true, img: '/dishes/real/south-indian-01.jpg' },
];

const COMPARISON_ROWS = [
  {
    area: 'Table Ordering & Menus',
    legacy: 'Printed menus tear, outdated prices & waiters stuck taking repetitive requests.',
    modern: 'Dynamic live QR menus with real photos, veg/spice filters & instant branch pricing.',
  },
  {
    area: 'Kitchen Ticket Routing',
    legacy: 'Handwritten paper KOTs get lost during dinner rush causing delayed or wrong dishes.',
    modern: 'Auto-split digital tickets routed per station with live countdown rings on guest phones.',
  },
  {
    area: 'Service Calls & Check Split',
    legacy: 'Guests wave repeatedly for water or the bill; manual group math slows table turns.',
    modern: '1-tap Call Waiter, Water Refill & smart Check Folio with split-per-person & UPI/Card choice.',
  },
  {
    area: 'Stock & Multi-Branch Control',
    legacy: 'End-of-day spreadsheet guesswork and zero visibility across branches.',
    modern: 'Automatic recipe deduction on every KOT plus unified multi-tenant P&L and audit logs.',
  },
];

const FEATURES = [
  {
    icon: QrCode,
    tone: 'from-orange-500 to-amber-500',
    title: 'Smart QR Ordering & Graphic Timer',
    desc: 'Interactive menu with dietary filters, dish carousels, animated kitchen countdown rings, waiter calls, and instant bill requests.',
  },
  {
    icon: ChefHat,
    tone: 'from-rose-500 to-orange-500',
    title: 'Station-Routed Live KDS',
    desc: 'Split KOTs automatically across Tandoor, Wok, Bar, and Bakery stations with color-coded urgency timers and one-tap completion.',
  },
  {
    icon: Receipt,
    tone: 'from-emerald-500 to-teal-600',
    title: 'GST Billing & Smart Table Folio',
    desc: 'Support UPI, Card, Cash, Razorpay verification, split checks evenly or by item, service charges, discounts, and refunds.',
  },
  {
    icon: UtensilsCrossed,
    tone: 'from-violet-500 to-purple-600',
    title: 'Dynamic Menu & 18 Drink Subcategories',
    desc: 'Manage 24+ categories, nested drink subcategories, custom add-on groups, time-scheduled menus, and bilingual EN/हिंदी labels.',
  },
  {
    icon: Package,
    tone: 'from-sky-500 to-blue-600',
    title: 'Recipe-Linked Inventory',
    desc: 'Automatic ingredient deduction on every KOT, real-time low-stock alerts, supplier purchase orders, and wastage tracking.',
  },
  {
    icon: ShieldCheck,
    tone: 'from-slate-700 to-slate-900',
    title: 'Multi-Tenant SaaS & RBAC',
    desc: 'Strict restaurant isolation with custom roles for Owners, Managers, Cashiers, Waiters, Chefs, and Inventory teams.',
  },
];

const WORKFLOW_STEPS = [
  {
    step: '01',
    stage: 'CONFIRMED',
    title: 'Guest Scans Table QR',
    subtitle: 'Cryptographic per-table QR code',
    detail: 'Guests open an instant web menu tailored to their branch with zero app downloads—supporting English and Hindi toggles.',
    highlight: 'Average order setup in under 35 seconds',
    icon: QrCode,
  },
  {
    step: '02',
    stage: 'PREPARING',
    title: 'Customize, Pair & Fire KOT',
    subtitle: 'Variants, add-ons & kitchen notes',
    detail: 'Interactive dish sheets let guests pick spice levels, extra toppings, meal pairings, and dining instructions effortlessly.',
    highlight: '+22% average order value with smart pairings',
    icon: ShoppingBag,
  },
  {
    step: '03',
    stage: 'READY',
    title: 'Live KDS & Graphic Countdown',
    subtitle: 'Real-time Socket.IO table updates',
    detail: 'KOTs fire directly to prep stations while the guest watches an animated graphic timer move from Confirmed to Ready.',
    highlight: 'Sub-second bi-directional table sync',
    icon: Clock,
  },
  {
    step: '04',
    stage: 'SERVED',
    title: 'One-Tap Waiter, Split Bill & Review',
    subtitle: 'Seamless checkout & loyalty capture',
    detail: 'Guests tap Request Bill with UPI/Card/Cash preference, split per person, settle GST invoices, and rate dishes in one flow.',
    highlight: '3x faster table turnover during peak hours',
    icon: Sparkles,
  },
];

const ROLE_SHOWCASE = [
  {
    id: 'owner',
    role: 'Restaurant Owner',
    headline: 'Command Every Branch & Rupee Live',
    points: [
      'Real-time collected sales, net profit & GST dashboards',
      'Compare performance across multiple branches in one click',
      'Control dynamic role permissions, cash drawers & audit logs',
    ],
    img: '/dishes/biryani-naan.jpg',
    stat: '360° Visibility',
  },
  {
    id: 'chef',
    role: 'Kitchen & KDS',
    headline: 'Zero Shouted Tickets, Pure Kitchen Flow',
    points: [
      'Filter tickets by Tandoor, Main Kitchen, Bar, or Dessert station',
      'Highlight special guest allergies & no-onion/garlic notes clearly',
      'Tap Start Cooking / Ready and update guest QR trackers instantly',
    ],
    img: '/dishes/paneer-tikka.jpg',
    stat: '40% Faster Prep',
  },
  {
    id: 'cashier',
    role: 'POS & Cashier',
    headline: 'Instant Walk-In, Takeaway & Split Checks',
    points: [
      'Visual menu grid with photos, variants & live table status',
      'Append items to running tables or merge & transfer orders',
      'Receive live Table Bill Requests with guest payment preference',
    ],
    img: '/dishes/real/butter-chicken-01.jpg',
    stat: '2-Click Billing',
  },
  {
    id: 'waiter',
    role: 'Floor & Waiter',
    headline: 'Respond to Every Table Signal Immediately',
    points: [
      'Instant alerts for Call Waiter, Water Refill & Cutlery requests',
      'Acknowledge requests ("On Way") to update the guest phone live',
      'Manage floor tables, QR rotation & table reservations cleanly',
    ],
    img: '/dishes/real/mango-lassi-01.jpg',
    stat: '5-Star Service',
  },
];

const VENUE_TYPES = [
  { name: 'Fine Dining', desc: 'Course pacing, reservations & table folios', icon: UtensilsCrossed },
  { name: 'Cafés & Bakeries', desc: 'Fast counter POS, combos & drink modifiers', icon: Flame },
  { name: 'QSR & Food Courts', desc: 'Rapid token KDS & QR self-ordering queues', icon: Zap },
  { name: 'Multi-Branch Chains', desc: 'Central catalog with branch price overrides', icon: Building2 },
  { name: 'Lounges & Bars', desc: '18+ beverage categories & instant reorder', icon: Sparkles },
  { name: 'Cloud Kitchens', desc: 'Recipe stock control & station routing', icon: Layers },
];

const PLATFORM_PILLARS = [
  {
    icon: Smartphone,
    title: 'Zero App Downloads',
    desc: 'Works smoothly on any Android, iPhone, iPad, desktop monitor, or kitchen TV browser.',
  },
  {
    icon: Zap,
    title: 'Socket.IO Real-Time Bus',
    desc: 'Instant bi-directional sync between QR tables, POS cashiers, floor waiters, and KDS screens.',
  },
  {
    icon: ShieldCheck,
    title: 'Strict Tenant Isolation',
    desc: 'Every query and permission is scoped per restaurantId, branchId, and encrypted JWT session.',
  },
  {
    icon: Globe,
    title: 'Bilingual EN / हिंदी',
    desc: 'Switch staff interfaces and guest menu items between English and Hindi in a single tap.',
  },
];

const PRICING_TIERS = [
  {
    name: 'Starter Café',
    desc: 'For single-outlet cafés, bistros & QR dining startups.',
    monthly: 1499,
    annual: 1199,
    popular: false,
    features: [
      '1 Restaurant Branch · Up to 15 Tables',
      'Interactive QR Menu + Graphic Order Tracker',
      'Cloud POS & GST Invoicing',
      'Up to 10 Staff Accounts',
      'Email & Ticket Support',
    ],
  },
  {
    name: 'Growth Pro',
    desc: 'Complete POS, KDS, Inventory & Loyalty for busy restaurants.',
    monthly: 2999,
    annual: 2399,
    popular: true,
    features: [
      'Up to 3 Branches · Unlimited Tables',
      'Multi-Station Live KDS Routing',
      'Recipe Inventory & Auto Stock Deduction',
      'Split Billing, Call Waiter & Review Alerts',
      'EN / हिंदी Bilingual Operations',
    ],
  },
  {
    name: 'Enterprise Chain',
    desc: 'Custom scale for multi-city hospitality groups & franchises.',
    monthly: 6999,
    annual: 5599,
    popular: false,
    features: [
      'Unlimited Branches & Central Menu Sync',
      'Custom RBAC Policies & Audit Trails',
      'Consolidated P&L & Branch Comparison BI',
      'Priority Onboarding & SLA Support',
      'Dedicated Account Specialist',
    ],
  },
];

const TESTIMONIALS = [
  {
    quote: 'Switching Spice Garden to RestaurantOS cut our weekend ticket errors to zero and guests genuinely love watching the live kitchen timer on their phones.',
    author: 'Rohan Malhotra',
    role: 'Owner, Spice Garden Hospitality',
    metric: '+28% QR Adoption',
  },
  {
    quote: 'Having Tandoor, Beverages, and Main Kitchen stations update over Socket.IO in real time transformed our Friday dinner rush.',
    author: 'Chef Meera Nair',
    role: 'Executive Chef, Coastal & Curry Co.',
    metric: '11m Avg Prep Time',
  },
  {
    quote: 'Split GST billing and recipe-based stock deduction alone save our branch managers over 2 hours of closing reconciliation every night.',
    author: 'Vikram Desai',
    role: 'Operations Head, Urban Thali House',
    metric: '3 Branches Unified',
  },
];

const FAQS = [
  {
    q: 'Do guests need to install an app to use the QR menu?',
    a: 'No! Every table receives a unique secure QR link that opens straight in any mobile browser with live order tracking, waiter calls, and billing.',
  },
  {
    q: 'How do Call Waiter and Request Bill alert my staff?',
    a: 'As soon as a guest taps Call Waiter, Water Refill, or Request Bill, real-time Socket.IO events alert both the Tables & QR view and Billing desk with their preferred payment mode.',
  },
  {
    q: 'Can each branch have different menu prices or item availability?',
    a: 'Yes. Menu Manager supports branch-level pricing, category schedules (e.g., Breakfast hours), and instant availability toggles synced live.',
  },
  {
    q: 'Does RestaurantOS support multi-tenant isolation?',
    a: 'Every restaurant tenant is strictly isolated by restaurantId and branchId with JWT authentication and granular role-based permissions.',
  },
  {
    q: 'Can we try every role right now without setting up a database?',
    a: 'Yes! Visit the Sign In page to launch 1-click demos for Owner, Cashier, Waiter, Chef, Inventory Manager, or Super Admin, or open the live Spice Garden Table T1 QR experience.',
  },
];

export function LandingPage() {
  const { accessToken, user } = useAuthStore();
  const isLoggedIn = Boolean(accessToken && user);
  const dashboardHref = user?.isSuperAdmin && !useAuthStore.getState().activeTenant ? '/super-admin' : '/dashboard';

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [heroTab, setHeroTab] = useState('qr');
  const [heroSecsLeft, setHeroSecsLeft] = useState(702);
  const [heroSimQty, setHeroSimQty] = useState({ pt: 1, bc: 0, ml: 1 });
  const [heroVideoIdx, setHeroVideoIdx] = useState(0);
  const [heroVideoPaused, setHeroVideoPaused] = useState(false);
  const heroVideoRefs = useRef([]);

  const HERO_VIDEOS = [
    { src: '/videos/gemini_generated_video_627062f9.mp4', label: 'Scene 1 · Kitchen & QR' },
    { src: '/videos/hero-restaurant.mp4', label: 'Scene 2 · Dining Hall' },
  ];

  useEffect(() => {
    const activeVid = heroVideoRefs.current[heroVideoIdx];
    const inactiveIdx = (heroVideoIdx + 1) % HERO_VIDEOS.length;
    const inactiveVid = heroVideoRefs.current[inactiveIdx];

    if (activeVid) {
      if (heroVideoPaused) {
        activeVid.pause();
      } else {
        activeVid.currentTime = 0;
        activeVid.play().catch(() => {});
      }
    }
    if (inactiveVid && !heroVideoPaused) {
      const timer = setTimeout(() => {
        inactiveVid.pause();
        inactiveVid.currentTime = 0;
      }, 750);
      return () => clearTimeout(timer);
    }
  }, [heroVideoIdx, heroVideoPaused]);

  const handleHeroVideoEnded = (endedIdx) => {
    if (endedIdx !== heroVideoIdx || heroVideoPaused) return;
    setHeroVideoIdx((idx) => (idx + 1) % HERO_VIDEOS.length);
  };

  const toggleHeroVideo = () => {
    const vid = heroVideoRefs.current[heroVideoIdx];
    if (!vid) return;
    if (vid.paused) {
      vid.play().catch(() => {});
      setHeroVideoPaused(false);
    } else {
      vid.pause();
      setHeroVideoPaused(true);
    }
  };
  const [galleryGroup, setGalleryGroup] = useState('all');
  const [roiTables, setRoiTables] = useState(14);
  const [roiOrdersPerTable, setRoiOrdersPerTable] = useState(5);
  const [roiAvgCheck, setRoiAvgCheck] = useState(580);
  const [activeStep, setActiveStep] = useState(0);
  const [autoPlayStep, setAutoPlayStep] = useState(true);
  const [activeRole, setActiveRole] = useState('owner');
  const [billingCycle, setBillingCycle] = useState('annual');
  const [openFaq, setOpenFaq] = useState(0);
  const [showTop, setShowTop] = useState(false);

  useEffect(() => {
    const id = setInterval(() => {
      setHeroSecsLeft((s) => (s <= 45 ? 702 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!autoPlayStep) return;
    const id = setInterval(() => {
      setActiveStep((s) => (s + 1) % WORKFLOW_STEPS.length);
    }, 4200);
    return () => clearInterval(id);
  }, [autoPlayStep]);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 520);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const heroMm = String(Math.floor(heroSecsLeft / 60)).padStart(2, '0');
  const heroSs = String(heroSecsLeft % 60).padStart(2, '0');
  const heroPct = Math.round(((900 - heroSecsLeft) / 900) * 100);
  const heroSimCount = Object.values(heroSimQty).reduce((s, n) => s + n, 0);
  const heroSimTotal = HERO_PREVIEWS.qr.items.reduce(
    (s, d) => s + d.price * (heroSimQty[d.id] || 0),
    0
  );

  const heroPreview = HERO_PREVIEWS[heroTab];
  const currentStep = WORKFLOW_STEPS[activeStep];
  const currentRole = ROLE_SHOWCASE.find((r) => r.id === activeRole) || ROLE_SHOWCASE[0];

  const galleryItems =
    galleryGroup === 'all' ? MENU_GALLERY : MENU_GALLERY.filter((d) => d.group === galleryGroup);

  const monthlyBaseline = roiTables * roiOrdersPerTable * roiAvgCheck * 30;
  const estMonthlyLift = Math.round(monthlyBaseline * 0.16);
  const estHoursSaved = Math.round(roiTables * 1.8);

  const scrollToSection = (id) => {
    setMobileMenuOpen(false);
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#fffaf5] text-slate-900 selection:bg-orange-200 selection:text-slate-900">
      {/* Top Announcement Ribbon */}
      <div className="bg-gradient-to-r from-brand-700 via-orange-600 to-amber-500 text-white px-4 py-2 text-center text-[11px] sm:text-xs font-bold">
        <span className="inline-flex flex-wrap items-center justify-center gap-2">
          <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0" />
          <span>New: Live Graphic Kitchen Countdown Timer, 18 Beverage Subcategories &amp; Smart Paid Folios</span>
          <Link
            to="/qr/spice-t1-demo-qr-token"
            className="px-2.5 py-0.5 rounded-full bg-slate-950/30 hover:bg-slate-950/50 text-amber-100 font-extrabold transition-colors"
          >
            Try Live QR Demo →
          </Link>
        </span>
      </div>

      {/* 1. Sticky Frosted Glass Navbar */}
      <nav className="sticky top-0 z-40 bg-slate-950/90 backdrop-blur-lg border-b border-white/10 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 group shrink-0">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 via-orange-500 to-amber-500 flex items-center justify-center font-display font-extrabold text-base shadow-lg shadow-orange-500/30 group-hover:scale-105 transition-transform">
              R
            </span>
            <div>
              <span className="font-display font-extrabold text-base tracking-tight text-white block leading-none">
                RestaurantOS
              </span>
              <span className="text-[10px] text-orange-200/75 font-semibold">Cloud Hospitality OS</span>
            </div>
          </Link>

          <div className="hidden lg:flex items-center gap-6 text-xs font-bold text-slate-300">
            {[
              { id: 'features', label: 'Features' },
              { id: 'gallery', label: 'Menu Showcase' },
              { id: 'roi', label: 'ROI Calculator' },
              { id: 'workflow', label: 'How It Works' },
              { id: 'roles', label: 'Roles' },
              { id: 'pricing', label: 'Pricing' },
              { id: 'faq', label: 'FAQ' },
            ].map((nav) => (
              <button
                key={nav.id}
                type="button"
                onClick={() => scrollToSection(nav.id)}
                className="hover:text-amber-300 transition-colors"
              >
                {nav.label}
              </button>
            ))}
          </div>

          <div className="hidden md:flex items-center gap-2.5">
            <Link
              to="/qr/spice-t1-demo-qr-token"
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-amber-200 flex items-center gap-1.5 transition-all"
            >
              <QrCode className="w-3.5 h-3.5" />
              Live QR Demo
            </Link>
            {isLoggedIn ? (
              <Link
                to={dashboardHref}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 via-orange-500 to-amber-500 hover:brightness-110 text-xs font-extrabold text-white shadow-lg shadow-orange-500/25 flex items-center gap-1.5 transition-all"
              >
                Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-white/85 hover:text-white hover:bg-white/10 transition-colors"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 via-orange-500 to-amber-500 hover:brightness-110 text-xs font-extrabold text-white shadow-lg shadow-orange-500/25 flex items-center gap-1.5 transition-all"
                >
                  Start Free Trial <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </>
            )}
          </div>

          <button
            type="button"
            aria-label="Toggle navigation menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-xl bg-white/10 text-white"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden px-4 pb-4 pt-2 border-t border-white/10 bg-slate-950 space-y-2 animate-fade-in">
            <div className="grid grid-cols-2 gap-2">
              {['features', 'gallery', 'roi', 'workflow', 'roles', 'pricing', 'faq'].map((id) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => scrollToSection(id)}
                  className="text-left px-3 py-2 rounded-xl bg-white/5 text-xs font-bold text-slate-200 capitalize"
                >
                  {id}
                </button>
              ))}
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <Link
                to="/qr/spice-t1-demo-qr-token"
                className="w-full py-2.5 rounded-xl bg-white/10 text-center text-xs font-bold text-amber-200"
              >
                Open Live QR Menu Demo
              </Link>
              <Link
                to={isLoggedIn ? dashboardHref : '/login'}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-brand-500 to-amber-500 text-center text-xs font-extrabold text-white"
              >
                {isLoggedIn ? 'Open Dashboard →' : 'Sign In / 1-Click Demo'}
              </Link>
            </div>
          </div>
        )}
      </nav>

      {/* 2. Hero Showcase Section with Sequential Looping Restaurant Videos */}
      <section className="relative overflow-hidden bg-slate-950 text-white pt-14 pb-24 lg:pt-20 lg:pb-28">
        {/* Dual-Buffer Sequential Autoplay Background Videos (One After One) */}
        {HERO_VIDEOS.map((vid, idx) => {
          const isCurrent = heroVideoIdx === idx;
          return (
            <video
              key={vid.src}
              ref={(el) => {
                heroVideoRefs.current[idx] = el;
              }}
              src={vid.src}
              autoPlay={idx === 0}
              muted
              playsInline
              preload="auto"
              poster="/dishes/biryani-naan.jpg"
              onEnded={() => handleHeroVideoEnded(idx)}
              className={`pointer-events-none absolute inset-0 w-full h-full object-cover scale-[1.03] transition-opacity duration-700 ease-in-out ${
                isCurrent ? 'opacity-50 z-0' : 'opacity-0 z-0'
              }`}
            />
          );
        })}

        {/* Cinematic Dark Scrim & Subtle Grid for Razor-Sharp Contrast */}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-slate-950/92 via-slate-950/80 to-[#221007]/75" />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-slate-950/50" />
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-35" />
        <div className="pointer-events-none absolute -top-28 -right-24 w-96 h-96 rounded-full bg-orange-500/20 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute bottom-0 -left-24 w-80 h-80 rounded-full bg-amber-500/15 blur-3xl animate-float-slow" />

        {/* Subtle Video Scene Switcher & Play/Pause Control */}
        <div className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-full bg-slate-950/65 border border-white/15 backdrop-blur-md absolute bottom-12 right-6 z-20">
          {HERO_VIDEOS.map((vid, idx) => (
            <button
              key={vid.src}
              type="button"
              onClick={() => {
                setHeroVideoPaused(false);
                setHeroVideoIdx(idx);
              }}
              className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold transition-all ${
                heroVideoIdx === idx
                  ? 'bg-gradient-to-r from-brand-500 to-amber-500 text-white shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {idx + 1}
            </button>
          ))}
          <span className="h-3.5 w-px bg-white/15 mx-0.5" />
          <button
            type="button"
            onClick={toggleHeroVideo}
            aria-label={heroVideoPaused ? 'Play background video' : 'Pause background video'}
            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-full hover:bg-white/10 text-[11px] font-bold text-slate-200 transition-all"
          >
            {heroVideoPaused ? <Play className="w-3 h-3 fill-current text-amber-300" /> : <Pause className="w-3 h-3 text-amber-300" />}
            {heroVideoPaused ? 'Play' : 'Pause'}
          </button>
        </div>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          <div className="lg:col-span-6 space-y-6 animate-fade-slide-up">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-amber-200 backdrop-blur-sm">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
              LIVE QR MENU · KDS · CLOUD POS · EN / हिंदी
            </div>

            <h1 className="font-display text-4xl sm:text-5xl lg:text-[54px] font-extrabold tracking-tight leading-[1.08] text-white">
              Run Your Entire{' '}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-yellow-200 bg-clip-text text-transparent">
                Restaurant Floor &amp; Kitchen
              </span>{' '}
              on Autopilot.
            </h1>

            <p className="text-sm sm:text-base text-slate-200 leading-relaxed max-w-xl">
              RestaurantOS unifies interactive table QR dining, station-routed kitchen displays,
              split GST billing, recipe-based inventory, and multi-branch analytics inside one real-time SaaS platform.
            </p>

            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to={isLoggedIn ? dashboardHref : '/register'}
                className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-brand-500 via-orange-500 to-amber-500 hover:brightness-110 text-white font-display font-extrabold text-sm shadow-xl shadow-orange-500/30 flex items-center gap-2 transition-all active:scale-[0.98]"
              >
                {isLoggedIn ? 'Go to Operations Hub' : 'Launch 14-Day Free Trial'}
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                to="/qr/spice-t1-demo-qr-token"
                className="px-5 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-display font-bold text-sm flex items-center gap-2 backdrop-blur-sm transition-all"
              >
                <Play className="w-4 h-4 text-amber-300 fill-amber-300" />
                Experience Live QR Menu
              </Link>
              {!isLoggedIn && (
                <Link
                  to="/login"
                  className="px-4 py-3 text-xs font-extrabold text-amber-300 hover:text-white underline underline-offset-4"
                >
                  1-Click Staff Role Demo →
                </Link>
              )}
            </div>

            <div className="grid grid-cols-3 gap-4 pt-5 border-t border-white/15 max-w-lg">
              {[
                { val: '<120ms', lbl: 'Live KOT Sync' },
                { val: '100%', lbl: 'Tenant Isolated' },
                { val: '24 + 18', lbl: 'Menu Categories' },
              ].map((m) => (
                <div key={m.lbl}>
                  <p className="font-display text-xl sm:text-2xl font-extrabold text-white tabular-nums">{m.val}</p>
                  <p className="text-[11px] text-orange-200/80 font-semibold">{m.lbl}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Interactive Browser Frame Preview + Floating Notifications */}
          <div className="lg:col-span-6 relative animate-scale-pop">
            {/* Floating Live Toast Pill */}
            <div className="hidden xl:flex items-center gap-2.5 px-3.5 py-2 rounded-2xl bg-slate-900/95 border border-emerald-400/35 shadow-xl text-white text-xs font-bold absolute -top-4 left-4 z-20 animate-float-slow">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>ORD-0142 Ready on Tandoor</span>
            </div>
            <div className="hidden xl:flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-slate-900/95 border border-amber-400/35 shadow-xl text-amber-200 text-xs font-bold absolute -bottom-4 right-5 z-20">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
              <span>INV-01019 Paid · ₹409.50</span>
            </div>

            <div className="relative rounded-3xl bg-white/10 border border-white/15 p-2.5 backdrop-blur-xl shadow-2xl">
              <div className="rounded-[22px] bg-white text-slate-900 overflow-hidden shadow-inner">
                {/* Browser Dots + Preview Tabs */}
                <div className="bg-slate-950 px-4 py-3 flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-3">
                    <div className="hidden sm:flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <div className="flex items-center gap-1.5">
                      {Object.values(HERO_PREVIEWS).map((tab) => (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setHeroTab(tab.id)}
                          className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold transition-all ${
                            heroTab === tab.id
                              ? 'bg-gradient-to-r from-brand-500 to-amber-500 text-white shadow'
                              : 'text-slate-300 hover:bg-white/10'
                          }`}
                        >
                          {tab.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-emerald-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping" />
                    INTERACTIVE
                  </span>
                </div>

                <div key={heroTab} className="p-5 space-y-4 animate-fade-in">
                  <div className="flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <span className="inline-block px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-[10px] font-extrabold text-brand-700 mb-1.5">
                        {heroPreview.badge}
                      </span>
                      <h3 className="font-display text-lg font-extrabold text-slate-900">{heroPreview.title}</h3>
                      <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">{heroPreview.desc}</p>
                    </div>

                    {/* Live Ticking SVG Countdown Badge */}
                    <div className="hidden sm:flex flex-col items-center shrink-0 p-2 rounded-2xl bg-orange-50/70 border border-orange-200/80">
                      <div className="relative w-14 h-14 flex items-center justify-center">
                        <svg viewBox="0 0 60 60" className="w-full h-full">
                          <circle cx="30" cy="30" r="24" fill="none" stroke="#fed7aa" strokeWidth="4.5" />
                          <circle
                            cx="30"
                            cy="30"
                            r="24"
                            fill="none"
                            stroke="#ea580c"
                            strokeWidth="4.5"
                            strokeLinecap="round"
                            strokeDasharray={2 * Math.PI * 24}
                            strokeDashoffset={2 * Math.PI * 24 * (1 - heroPct / 100)}
                            transform="rotate(-90 30 30)"
                            className="transition-all duration-700"
                          />
                        </svg>
                        <span className="absolute font-display text-[11px] font-extrabold text-slate-900 tabular-nums">
                          {heroMm}:{heroSs}
                        </span>
                      </div>
                      <span className="text-[9px] font-extrabold text-brand-700 uppercase mt-0.5">Live ETA</span>
                    </div>
                  </div>

                  {heroPreview.items && (
                    <div className="space-y-2.5">
                      {heroPreview.items.map((dish) => {
                        const qty = heroSimQty[dish.id] || 0;
                        return (
                          <div
                            key={dish.id}
                            className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-slate-50 border border-slate-200/80 hover:border-brand-300 transition-colors"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <img
                                src={dish.img}
                                alt={dish.name}
                                className="w-12 h-12 rounded-xl object-cover shrink-0 border border-slate-200"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-extrabold text-slate-900 truncate">{dish.name}</p>
                                <p className="text-[11px] text-slate-500">{dish.tag}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2.5 shrink-0">
                              <span className="font-display font-extrabold text-sm text-brand-700 tabular-nums">
                                ₹{dish.price}
                              </span>
                              <button
                                type="button"
                                aria-label={`Add ${dish.name} in hero preview`}
                                onClick={() =>
                                  setHeroSimQty((prev) => ({ ...prev, [dish.id]: ((prev[dish.id] || 0) + 1) % 5 }))
                                }
                                className={`h-7 px-2.5 rounded-xl text-xs font-extrabold flex items-center gap-1 transition-all active:scale-90 ${
                                  qty > 0
                                    ? 'bg-brand-600 text-white shadow-sm'
                                    : 'bg-white border border-orange-200 text-brand-700 hover:bg-orange-50'
                                }`}
                              >
                                <Plus className="w-3.5 h-3.5" />
                                {qty > 0 && <span className="tabular-nums">{qty}</span>}
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {heroPreview.tickets && (
                    <div className="space-y-2.5">
                      {heroPreview.tickets.map((tk) => (
                        <div
                          key={tk.ord}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 border border-slate-200/80"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display font-extrabold text-xs text-slate-900">{tk.ord}</span>
                              <span className="text-[10px] text-slate-500">{tk.table}</span>
                            </div>
                            <p className="text-xs font-semibold text-slate-700 mt-0.5 truncate">{tk.dish}</p>
                          </div>
                          <div className="text-right shrink-0">
                            <span
                              className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold ${
                                tk.status === 'READY'
                                  ? 'bg-emerald-100 text-emerald-700'
                                  : tk.status === 'PREPARING'
                                  ? 'bg-orange-100 text-brand-700'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {tk.status}
                            </span>
                            <p className="text-[10px] text-slate-400 mt-0.5 tabular-nums">{tk.mins} elapsed</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {heroPreview.metrics && (
                    <div className="grid grid-cols-3 gap-2.5">
                      {heroPreview.metrics.map((m) => (
                        <div key={m.k} className="p-3.5 rounded-2xl bg-gradient-to-br from-slate-50 to-orange-50/50 border border-slate-200/80">
                          <p className="text-[10px] font-bold uppercase text-slate-500">{m.k}</p>
                          <p className="font-display text-lg font-extrabold text-slate-900 mt-1 tabular-nums">{m.v}</p>
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                            {m.delta}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs gap-2">
                    <span className="font-bold text-emerald-700 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {heroTab === 'qr' && heroSimCount > 0
                        ? `Table T1 Tray: ${heroSimCount} item(s) · ₹${heroSimTotal}`
                        : heroPreview.footerLabel}
                    </span>
                    <Link to="/qr/spice-t1-demo-qr-token" className="font-extrabold text-brand-600 hover:underline shrink-0">
                      Open Full QR →
                    </Link>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Impact Metrics Strip */}
      <section className="relative z-10 -mt-10 max-w-6xl mx-auto px-4 sm:px-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {[
            { num: '3x', title: 'Faster Table Turnaround', sub: 'Self-serve QR + instant bill settle', tone: 'text-brand-600' },
            { num: '0', title: 'Missed Kitchen KOTs', sub: 'Real-time station Socket.IO routing', tone: 'text-emerald-600' },
            { num: '690+', title: 'Curated Dish Catalogs', sub: 'Real dish photography & modifiers', tone: 'text-amber-600' },
            { num: '24/7', title: 'Multi-Branch Cloud Sync', sub: 'Live stock, GST & P&L reporting', tone: 'text-sky-600' },
          ].map((stat, idx) => (
            <Reveal key={stat.title} delay={idx * 70}>
              <div className="h-full bg-white rounded-2xl p-4 sm:p-5 border border-orange-100 shadow-lg shadow-orange-950/5 hover:-translate-y-0.5 transition-transform">
                <p className={`font-display text-2xl sm:text-3xl font-extrabold tabular-nums ${stat.tone}`}>{stat.num}</p>
                <p className="font-bold text-slate-900 text-xs sm:text-sm mt-1">{stat.title}</p>
                <p className="text-[11px] text-slate-500 mt-0.5">{stat.sub}</p>
              </div>
            </Reveal>
          ))}
        </div>

        {/* Trusted Brands Ribbon */}
        <div className="mt-8 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-xs font-extrabold uppercase tracking-wider text-slate-400">
          <span className="text-[11px] text-slate-500">Powering Modern Dining:</span>
          {PARTNER_BRANDS.map((brand) => (
            <span key={brand} className="text-slate-500/80 hover:text-brand-600 transition-colors">
              {brand}
            </span>
          ))}
        </div>
      </section>

      {/* 4. Continuous Scrolling Real-Photography Cuisine Marquee */}
      <section className="py-12 overflow-hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mb-5 flex items-center justify-between">
          <p className="text-xs font-extrabold uppercase tracking-wider text-brand-700 flex items-center gap-2">
            <Flame className="w-4 h-4" /> Pre-Built Categories &amp; Real Dish Photography
          </p>
          <span className="text-xs text-slate-500 font-semibold hidden sm:inline">Hover strip to pause</span>
        </div>
        <div className="relative">
          <div className="animate-marquee gap-4 px-2">
            {[...MARQUEE_DISHES, ...MARQUEE_DISHES].map((card, i) => (
              <div
                key={`${card.name}-${i}`}
                className="w-56 shrink-0 rounded-2xl bg-white border border-slate-200/80 shadow-sm overflow-hidden hover:border-brand-300 hover:shadow-md transition-all"
              >
                <div className="h-28 overflow-hidden relative">
                  <img src={card.img} alt={card.name} className="w-full h-full object-cover" />
                  <span className="absolute top-2 left-2 px-2 py-0.5 rounded-full bg-slate-950/75 text-amber-200 text-[10px] font-bold backdrop-blur-sm">
                    {card.tag}
                  </span>
                </div>
                <div className="p-3">
                  <p className="font-display font-extrabold text-xs text-slate-900 truncate">{card.name}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. Core Features Bento Grid */}
      <section id="features" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 sm:py-18 space-y-10 scroll-mt-16">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-brand-700 text-xs font-extrabold uppercase tracking-wider">
              <Sparkles className="w-3.5 h-3.5" /> Complete Hospitality Suite
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Everything Your Restaurant Needs Under One Roof
            </h2>
            <p className="text-sm sm:text-base text-slate-600">
              Designed for speed during rush hour, precision in the kitchen, and delight at every guest table.
            </p>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {FEATURES.map((feat, idx) => {
            const Icon = feat.icon;
            return (
              <Reveal key={feat.title} delay={idx * 65}>
                <div className="group h-full bg-white rounded-3xl p-6 border border-slate-200/80 shadow-sm hover:shadow-xl hover:border-orange-200 hover:-translate-y-1 transition-all duration-300">
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${feat.tone} text-white flex items-center justify-center shadow-lg mb-4 group-hover:scale-110 group-hover:rotate-3 transition-transform duration-300`}
                  >
                    <Icon className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-lg font-extrabold text-slate-900">{feat.title}</h3>
                  <p className="text-sm text-slate-600 mt-2 leading-relaxed">{feat.desc}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* 6. Interactive Dish Photography & Category Showcase */}
      <section id="gallery" className="relative overflow-hidden bg-white py-16 sm:py-20 border-y border-orange-100/80 scroll-mt-16">
        <div className="pointer-events-none absolute inset-0 bg-grid-light" />
        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
          <Reveal>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-brand-700 text-xs font-extrabold uppercase tracking-wider">
                  <UtensilsCrossed className="w-3.5 h-3.5" /> Visual Menu Experience
                </span>
                <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                  Appetizing Visual Menus Guests Love Ordering From
                </h2>
              </div>

              <div className="inline-flex p-1 rounded-2xl bg-slate-100 gap-1 overflow-x-auto max-w-full">
                {[
                  { id: 'all', label: 'All Highlights' },
                  { id: 'indian', label: 'Indian & Tandoor' },
                  { id: 'global', label: 'Pizza, Pasta & Asian' },
                  { id: 'drinks', label: 'Drinks & Mocktails' },
                  { id: 'desserts', label: 'Waffles & Classics' },
                ].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setGalleryGroup(g.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                      galleryGroup === g.id
                        ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow'
                        : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {galleryItems.slice(0, 8).map((dish, idx) => (
              <Link
                key={dish.name}
                to="/qr/spice-t1-demo-qr-token"
                style={{ animationDelay: `${idx * 45}ms` }}
                className="group animate-fade-slide-up rounded-3xl bg-[#fffaf5] border border-orange-100 overflow-hidden shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 flex flex-col justify-between"
              >
                <div className="relative h-44 overflow-hidden bg-slate-100">
                  <img
                    src={dish.img}
                    alt={dish.name}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-transparent" />
                  <span className="absolute top-3 left-3 px-2.5 py-0.5 rounded-full bg-white/95 text-[10px] font-extrabold text-slate-800 shadow">
                    {dish.cat}
                  </span>
                  <span className="absolute bottom-3 left-3 text-white text-[11px] font-bold flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-amber-300" /> ~{dish.prep}
                  </span>
                </div>
                <div className="p-4 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-display font-extrabold text-sm text-slate-900 truncate group-hover:text-brand-600 transition-colors">
                      {dish.name}
                    </h3>
                    <span className={`text-[11px] font-bold ${dish.veg ? 'text-emerald-600' : 'text-rose-600'}`}>
                      {dish.veg ? '● Pure Veg' : '● Non-Veg'}
                    </span>
                  </div>
                  <span className="font-display font-extrabold text-base text-slate-900 tabular-nums shrink-0">
                    {dish.price}
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Legacy vs RestaurantOS Comparison Matrix */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-10">
        <Reveal>
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold uppercase tracking-wider">
              <TrendingUp className="w-3.5 h-3.5" /> Before vs After
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
              Why Restaurants Upgrade From Legacy POS to RestaurantOS
            </h2>
          </div>
        </Reveal>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {COMPARISON_ROWS.map((row, idx) => (
            <Reveal key={row.area} delay={idx * 65}>
              <div className="h-full rounded-3xl bg-white border border-slate-200/90 p-5 sm:p-6 shadow-sm hover:shadow-md transition-shadow space-y-3">
                <h3 className="font-display font-extrabold text-base text-slate-900">{row.area}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-2xl bg-rose-50/70 border border-rose-200/80 text-rose-900">
                    <span className="block font-extrabold uppercase text-[10px] text-rose-600 mb-1">Legacy Setup</span>
                    {row.legacy}
                  </div>
                  <div className="p-3.5 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-emerald-950">
                    <span className="block font-extrabold uppercase text-[10px] text-emerald-700 mb-1">With RestaurantOS</span>
                    {row.modern}
                  </div>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </section>

      {/* 8. Interactive ROI & Revenue Lift Calculator */}
      <section id="roi" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 sm:pb-20 scroll-mt-16">
        <Reveal>
          <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-[#1f130d] to-[#2c1509] text-white p-7 sm:p-10 shadow-2xl border border-white/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-6 space-y-6">
              <div className="space-y-2">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                  <Calculator className="w-3.5 h-3.5" /> Interactive ROI Estimator
                </span>
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold">
                  Calculate Your Monthly QR &amp; Speed Uplift
                </h2>
                <p className="text-xs sm:text-sm text-orange-100/75">
                  Slide to match your restaurant floor and preview estimated monthly revenue lift from faster table turns and visual add-on upsells.
                </p>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-300">Dining Tables</span>
                    <span className="text-amber-300 tabular-nums">{roiTables} Tables</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={50}
                    value={roiTables}
                    onChange={(e) => setRoiTables(Number(e.target.value))}
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-300">Avg Daily Orders / Table</span>
                    <span className="text-amber-300 tabular-nums">{roiOrdersPerTable} Turns/Day</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={12}
                    value={roiOrdersPerTable}
                    onChange={(e) => setRoiOrdersPerTable(Number(e.target.value))}
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                </div>

                <div>
                  <div className="flex justify-between text-xs font-bold mb-1.5">
                    <span className="text-slate-300">Average Check Size</span>
                    <span className="text-amber-300 tabular-nums">₹{roiAvgCheck}</span>
                  </div>
                  <input
                    type="range"
                    min={250}
                    max={1500}
                    step={25}
                    value={roiAvgCheck}
                    onChange={(e) => setRoiAvgCheck(Number(e.target.value))}
                    className="w-full accent-orange-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 rounded-2xl bg-white/10 border border-white/15 p-6 backdrop-blur-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-orange-200/80">
                  Projected Monthly Revenue Lift (+16%)
                </p>
                <p className="font-display text-4xl font-extrabold text-emerald-300 mt-1.5 tabular-nums">
                  +₹{estMonthlyLift.toLocaleString()}
                </p>
                <p className="text-xs text-slate-300 mt-1">
                  From visual add-on pairings &amp; faster table turnover on ₹{monthlyBaseline.toLocaleString()}/mo volume
                </p>
              </div>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-5">
                <p className="text-xs font-bold text-slate-300">Staff Hours Saved / Week</p>
                <p className="font-display text-2xl font-extrabold text-amber-300 mt-1 tabular-nums">{estHoursSaved} hrs</p>
              </div>

              <div className="rounded-2xl bg-white/5 border border-white/10 p-5 flex flex-col justify-between gap-2">
                <p className="text-xs font-bold text-slate-300">Payback vs Growth Plan</p>
                <p className="font-display text-2xl font-extrabold text-white tabular-nums">
                  {Math.max(1, Math.round(estMonthlyLift / 2399))}× ROI
                </p>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      {/* 9. Interactive Auto-Advancing Guest-to-Kitchen Workflow */}
      <section id="workflow" className="bg-slate-950 text-white py-16 sm:py-20 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2 max-w-xl">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
                <Clock className="w-3.5 h-3.5" /> Interactive Order Simulator
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight">
                From QR Scan to Settled Check in 4 Seamless Steps
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setAutoPlayStep((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-slate-200 transition-colors"
              >
                <RotateCcw className={`w-3.5 h-3.5 ${autoPlayStep ? 'animate-spin' : ''}`} />
                {autoPlayStep ? 'Auto-Cycle: On' : 'Auto-Cycle: Paused'}
              </button>
              <Link
                to="/qr/spice-t1-demo-qr-token"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-brand-500 to-amber-500 text-xs font-extrabold text-white shadow-lg shadow-orange-500/20"
              >
                Launch QR Table Demo <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 space-y-2.5">
              {WORKFLOW_STEPS.map((st, idx) => {
                const isSel = activeStep === idx;
                return (
                  <button
                    key={st.step}
                    type="button"
                    onClick={() => {
                      setAutoPlayStep(false);
                      setActiveStep(idx);
                    }}
                    className={`w-full text-left p-4 rounded-2xl border transition-all flex items-center gap-3.5 ${
                      isSel
                        ? 'bg-gradient-to-r from-brand-600/30 to-amber-500/20 border-brand-400 shadow-lg'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <span
                      className={`w-10 h-10 rounded-xl font-display font-extrabold text-sm flex items-center justify-center shrink-0 ${
                        isSel
                          ? 'bg-gradient-to-br from-brand-500 to-amber-500 text-white'
                          : 'bg-white/10 text-slate-300'
                      }`}
                    >
                      {st.step}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-display font-extrabold text-sm text-white truncate">{st.title}</p>
                      <p className="text-xs text-slate-400 truncate">{st.subtitle}</p>
                    </div>
                    <span className="text-[10px] font-extrabold px-2 py-0.5 rounded-full bg-white/10 text-amber-200">
                      {st.stage}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="lg:col-span-7">
              <div
                key={currentStep.step}
                className="h-full rounded-3xl bg-gradient-to-br from-[#1f130d] to-slate-900 border border-white/15 p-7 sm:p-9 flex flex-col justify-between gap-6 animate-fade-in"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <span className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 to-amber-500 text-white flex items-center justify-center shadow-lg shadow-orange-500/30">
                      <currentStep.icon className="w-6 h-6" />
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-xs font-extrabold text-emerald-300">
                      LIVE STAGE: {currentStep.stage}
                    </span>
                  </div>

                  {/* Animated Stage Progress Rail */}
                  <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-500 via-amber-400 to-emerald-400 transition-all duration-500"
                      style={{ width: `${((activeStep + 1) / WORKFLOW_STEPS.length) * 100}%` }}
                    />
                  </div>

                  <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-white">{currentStep.title}</h3>
                  <p className="text-sm sm:text-base text-orange-100/80 leading-relaxed">{currentStep.detail}</p>
                </div>

                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs font-bold text-amber-200 flex items-center gap-2">
                    <Zap className="w-4 h-4 text-amber-400" />
                    {currentStep.highlight}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setAutoPlayStep(false);
                      setActiveStep((s) => (s + 1) % WORKFLOW_STEPS.length);
                    }}
                    className="text-xs font-extrabold text-white hover:text-amber-300"
                  >
                    Next Step →
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 10. Role Showcase with Real Photography */}
      <section id="roles" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-8 scroll-mt-16">
        <Reveal>
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-orange-100 text-brand-700 text-xs font-extrabold uppercase tracking-wider">
                <Users className="w-3.5 h-3.5" /> Built For Every Team Member
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Tailored Workspaces for Each Hospitality Role
              </h2>
            </div>

            <div className="inline-flex p-1 rounded-2xl bg-white border border-slate-200 shadow-sm gap-1 overflow-x-auto max-w-full">
              {ROLE_SHOWCASE.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setActiveRole(r.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-extrabold whitespace-nowrap transition-all ${
                    activeRole === r.id
                      ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white shadow'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {r.role}
                </button>
              ))}
            </div>
          </div>
        </Reveal>

        <div
          key={currentRole.id}
          className="animate-fade-in grid grid-cols-1 lg:grid-cols-12 gap-6 items-center bg-white rounded-3xl border border-slate-200/90 p-6 sm:p-8 shadow-lg shadow-slate-900/5"
        >
          <div className="lg:col-span-7 space-y-5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-xs font-extrabold text-emerald-700">
              <BarChart3 className="w-3.5 h-3.5" /> {currentRole.stat}
            </span>
            <h3 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
              {currentRole.headline}
            </h3>
            <ul className="space-y-3">
              {currentRole.points.map((pt) => (
                <li key={pt} className="flex items-start gap-2.5 text-sm text-slate-700">
                  <span className="w-5 h-5 rounded-full bg-orange-100 text-brand-600 flex items-center justify-center shrink-0 mt-0.5">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                  <span>{pt}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                to="/login"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-brand-600 to-amber-500 text-white text-xs font-extrabold shadow-md shadow-orange-500/20 flex items-center gap-1.5 hover:brightness-105 transition-all"
              >
                Try {currentRole.role} Demo <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                to="/qr/spice-t1-demo-qr-token"
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-extrabold transition-colors"
              >
                Inspect Guest QR View
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative rounded-2xl overflow-hidden h-64 sm:h-72 border border-slate-200 shadow-inner">
              <img
                src={currentRole.img}
                alt={currentRole.role}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent flex items-end p-5">
                <div className="text-white">
                  <p className="text-xs font-bold text-amber-300 uppercase tracking-wider">{currentRole.role}</p>
                  <p className="font-display font-extrabold text-base">Live Spice Garden Demo Environment</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 11. Built For Every Venue Format + Architecture Pillars */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16 space-y-12">
        <Reveal>
          <div className="space-y-6">
            <div className="text-center space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Scales Effortlessly Across Every Dining Format
              </h2>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
              {VENUE_TYPES.map((v) => {
                const Icon = v.icon;
                return (
                  <div
                    key={v.name}
                    className="bg-white rounded-2xl p-4 border border-slate-200/80 hover:border-brand-300 hover:-translate-y-0.5 transition-all text-center space-y-2 shadow-sm"
                  >
                    <span className="w-10 h-10 rounded-xl bg-orange-50 text-brand-600 flex items-center justify-center mx-auto">
                      <Icon className="w-5 h-5" />
                    </span>
                    <p className="font-display font-extrabold text-xs text-slate-900">{v.name}</p>
                    <p className="text-[11px] text-slate-500 leading-snug">{v.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </Reveal>

        <Reveal>
          <div className="rounded-3xl bg-white border border-slate-200/90 p-6 sm:p-8 shadow-sm">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-slate-900 text-amber-400 flex items-center justify-center">
                  <Cpu className="w-5 h-5" />
                </span>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-slate-900">
                    Enterprise Cloud Architecture, Zero Hardware Lock-In
                  </h3>
                  <p className="text-xs text-slate-500">Powered by React, Node.js, Prisma, MySQL &amp; Socket.IO</p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {PLATFORM_PILLARS.map((pl) => {
                const Icon = pl.icon;
                return (
                  <div key={pl.title} className="p-4 rounded-2xl bg-slate-50 border border-slate-200/70 space-y-2 hover:border-brand-200 transition-colors">
                    <Icon className="w-5 h-5 text-brand-600" />
                    <p className="font-display font-extrabold text-sm text-slate-900">{pl.title}</p>
                    <p className="text-xs text-slate-600 leading-relaxed">{pl.desc}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </Reveal>
      </section>

      {/* 12. Transparent Pricing with Monthly/Annual Toggle */}
      <section id="pricing" className="bg-gradient-to-b from-orange-50/60 to-white py-16 sm:py-20 border-y border-orange-100 scroll-mt-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
          <Reveal>
            <div className="text-center max-w-2xl mx-auto space-y-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold uppercase tracking-wider">
                Simple SaaS Pricing
              </span>
              <h2 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                Start Free for 14 Days. Upgrade As You Grow.
              </h2>

              <div className="inline-flex items-center p-1 rounded-full bg-white border border-slate-200 shadow-sm">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all ${
                    billingCycle === 'monthly' ? 'bg-slate-900 text-white' : 'text-slate-600'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-4 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                    billingCycle === 'annual' ? 'bg-gradient-to-r from-brand-600 to-amber-500 text-white' : 'text-slate-600'
                  }`}
                >
                  Annual <span className="px-1.5 py-0.5 rounded-full bg-white/25 text-[10px]">Save 20%</span>
                </button>
              </div>
            </div>
          </Reveal>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {PRICING_TIERS.map((tier, idx) => {
              const price = billingCycle === 'annual' ? tier.annual : tier.monthly;
              return (
                <Reveal key={tier.name} delay={idx * 75}>
                  <div
                    className={`relative h-full rounded-3xl p-7 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 ${
                      tier.popular
                        ? 'bg-gradient-to-b from-slate-950 to-[#1f130d] text-white border-2 border-brand-500 shadow-2xl shadow-orange-950/20'
                        : 'bg-white text-slate-900 border border-slate-200 shadow-sm'
                    }`}
                  >
                    {tier.popular && (
                      <span className="absolute -top-3.5 right-6 px-3.5 py-1 rounded-full bg-gradient-to-r from-brand-500 to-amber-500 text-white text-[10px] font-extrabold uppercase tracking-wider shadow">
                        Most Popular
                      </span>
                    )}

                    <div className="space-y-4">
                      <div>
                        <h3 className="font-display text-xl font-extrabold">{tier.name}</h3>
                        <p className={`text-xs mt-1 ${tier.popular ? 'text-orange-100/75' : 'text-slate-500'}`}>
                          {tier.desc}
                        </p>
                      </div>

                      <div className="flex items-baseline gap-1">
                        <span className="font-display text-4xl font-extrabold tabular-nums">
                          ₹{price.toLocaleString()}
                        </span>
                        <span className={`text-xs ${tier.popular ? 'text-slate-400' : 'text-slate-500'}`}>
                          /month
                        </span>
                      </div>

                      <ul className="space-y-2.5 pt-2">
                        {tier.features.map((f) => (
                          <li key={f} className="flex items-start gap-2.5 text-xs">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                tier.popular ? 'text-emerald-400' : 'text-emerald-600'
                              }`}
                            />
                            <span className={tier.popular ? 'text-slate-200' : 'text-slate-700'}>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <Link
                      to="/register"
                      className={`mt-7 w-full py-3 rounded-2xl text-center text-xs font-extrabold transition-all ${
                        tier.popular
                          ? 'bg-gradient-to-r from-brand-500 to-amber-500 text-white shadow-lg shadow-orange-500/30 hover:brightness-110'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      Start Free 14-Day Trial
                    </Link>
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* 13. Testimonials & FAQ Accordion */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 sm:py-20 space-y-16">
        <div className="space-y-8">
          <Reveal>
            <div className="text-center space-y-2">
              <h2 className="font-display text-3xl font-extrabold text-slate-900">
                Loved by Modern Hospitality Teams
              </h2>
            </div>
          </Reveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {TESTIMONIALS.map((tm, idx) => (
              <Reveal key={tm.author} delay={idx * 70}>
                <div className="h-full bg-white rounded-3xl p-6 border border-slate-200/90 shadow-sm hover:shadow-md transition-shadow flex flex-col justify-between gap-5">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex gap-0.5 text-amber-400">
                        {[1, 2, 3, 4, 5].map((s) => (
                          <Star key={s} className="w-4 h-4 fill-current" />
                        ))}
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full bg-orange-50 text-brand-700 text-[10px] font-extrabold">
                        {tm.metric}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed">&ldquo;{tm.quote}&rdquo;</p>
                  </div>
                  <div className="pt-3 border-t border-slate-100">
                    <p className="font-display font-extrabold text-sm text-slate-900">{tm.author}</p>
                    <p className="text-xs text-slate-500">{tm.role}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>

        <div id="faq" className="max-w-3xl mx-auto space-y-6 scroll-mt-16">
          <Reveal>
            <div className="text-center space-y-2">
              <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900">
                Frequently Asked Questions
              </h2>
            </div>
          </Reveal>
          <div className="space-y-2.5">
            {FAQS.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.q}
                  className="bg-white rounded-2xl border border-slate-200/90 overflow-hidden transition-shadow hover:shadow-sm"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? -1 : idx)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left"
                  >
                    <span className="font-display font-extrabold text-sm text-slate-900">{item.q}</span>
                    <ChevronDown
                      className={`w-4 h-4 text-slate-500 shrink-0 transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-brand-600' : ''
                      }`}
                    />
                  </button>
                  {isOpen && (
                    <div className="px-5 pb-4 text-xs sm:text-sm text-slate-600 leading-relaxed animate-fade-in">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 14. Final CTA Banner & Multi-Column Footer */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-14">
        <Reveal>
          <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-slate-950 via-[#22120a] to-brand-900 px-6 py-10 sm:px-12 sm:py-12 text-white shadow-2xl">
            <div className="pointer-events-none absolute -right-12 -top-12 w-60 h-60 rounded-full bg-amber-500/20 blur-3xl" />
            <div className="relative flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
              <div className="space-y-2 max-w-2xl">
                <h2 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight">
                  Ready to Modernize Every Table, Kitchen Station &amp; Bill?
                </h2>
                <p className="text-xs sm:text-sm text-orange-100/80">
                  Launch your isolated tenant workspace in under 60 seconds or jump into our live Spice Garden demo.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  to="/register"
                  className="px-6 py-3 rounded-2xl bg-gradient-to-r from-brand-500 to-amber-500 text-white font-display font-extrabold text-sm shadow-lg shadow-orange-500/30 hover:brightness-110 transition-all"
                >
                  Create Free Account →
                </Link>
                <Link
                  to="/qr/spice-t1-demo-qr-token"
                  className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-display font-bold text-sm transition-all"
                >
                  Open QR Demo
                </Link>
              </div>
            </div>
          </div>
        </Reveal>
      </section>

      <footer className="bg-slate-950 text-slate-400 border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 md:grid-cols-4 gap-8 text-xs">
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 text-white">
              <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-brand-500 to-amber-500 flex items-center justify-center font-display font-extrabold">
                R
              </span>
              <span className="font-display font-extrabold text-base">RestaurantOS</span>
            </div>
            <p className="leading-relaxed">
              Multi-tenant SaaS Cloud POS, live KDS, interactive QR dining &amp; inventory management.
            </p>
          </div>

          <div className="space-y-2">
            <p className="font-extrabold text-white uppercase tracking-wider">Product</p>
            <button type="button" onClick={() => scrollToSection('features')} className="block hover:text-white">Features</button>
            <button type="button" onClick={() => scrollToSection('gallery')} className="block hover:text-white">Menu Showcase</button>
            <button type="button" onClick={() => scrollToSection('roi')} className="block hover:text-white">ROI Calculator</button>
            <button type="button" onClick={() => scrollToSection('pricing')} className="block hover:text-white">Pricing</button>
          </div>

          <div className="space-y-2">
            <p className="font-extrabold text-white uppercase tracking-wider">Live Demos</p>
            <Link to="/qr/spice-t1-demo-qr-token" className="block text-amber-300 hover:text-white">Table T1 QR Menu</Link>
            <Link to="/login" className="block hover:text-white">1-Click Staff Role Login</Link>
            <Link to="/register" className="block hover:text-white">Launch New Tenant</Link>
          </div>

          <div className="space-y-2">
            <p className="font-extrabold text-white uppercase tracking-wider">Platform Guarantees</p>
            <p className="flex items-center gap-1.5"><ShieldCheck className="w-3.5 h-3.5 text-emerald-400" /> Strict Tenant Isolation</p>
            <p className="flex items-center gap-1.5"><Globe className="w-3.5 h-3.5 text-sky-400" /> Bilingual EN / हिंदी</p>
            <p className="flex items-center gap-1.5"><Bell className="w-3.5 h-3.5 text-amber-400" /> Real-Time Socket.IO Events</p>
          </div>
        </div>
        <div className="border-t border-white/10 py-4 text-center text-[11px] text-slate-500">
          © {new Date().getFullYear()} RestaurantOS Hospitality Cloud. All rights reserved.
        </div>
      </footer>

      {showTop && (
        <button
          type="button"
          aria-label="Scroll back to top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-5 right-5 z-40 w-11 h-11 rounded-2xl bg-gradient-to-br from-brand-600 to-amber-500 text-white shadow-xl shadow-orange-500/30 flex items-center justify-center hover:scale-110 active:scale-95 transition-all animate-scale-pop"
        >
          <ArrowUp className="w-5 h-5" />
        </button>
      )}
    </div>
  );
}
