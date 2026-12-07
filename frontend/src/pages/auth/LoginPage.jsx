import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShieldCheck,
  Store,
  ArrowRight,
  Sparkles,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Crown,
  ShoppingBag,
  Utensils,
  ChefHat,
  Package,
  Loader2,
  CheckCircle2,
  QrCode,
  ArrowLeft,
} from 'lucide-react';
import { api } from '../../services/api';
import { useAuthStore } from '../../store/authStore';
import { Button, Card } from '../../components/ui/Primitives';

const DEMO_ACCOUNTS = [
  {
    label: 'Super Admin',
    email: 'superadmin@restaurantos.io',
    pass: 'Admin@123',
    tenant: 'Platform Control',
    role: 'Super Admin',
    icon: ShieldCheck,
    accent: 'from-violet-500 to-purple-600',
    featured: true,
  },
  {
    label: 'Spice Garden (Owner)',
    email: 'owner@spicegarden.in',
    pass: 'Demo@123',
    tenant: 'Spice Garden',
    role: 'Owner · All Branches',
    icon: Crown,
    accent: 'from-brand-500 to-amber-500',
  },
  {
    label: 'Spice Garden (Cashier)',
    email: 'cashier@spicegarden.in',
    pass: 'Demo@123',
    tenant: 'Spice Garden',
    role: 'POS & Billing',
    icon: ShoppingBag,
    accent: 'from-emerald-500 to-teal-600',
  },
  {
    label: 'Spice Garden (Waiter)',
    email: 'waiter@spicegarden.in',
    pass: 'Demo@123',
    tenant: 'Spice Garden',
    role: 'Tables & Floor',
    icon: Utensils,
    accent: 'from-sky-500 to-blue-600',
  },
  {
    label: 'Spice Garden (Chef)',
    email: 'chef@spicegarden.in',
    pass: 'Demo@123',
    tenant: 'Spice Garden',
    role: 'KDS Kitchen Display',
    icon: ChefHat,
    accent: 'from-orange-500 to-rose-500',
  },
  {
    label: 'Spice Garden (Inventory)',
    email: 'inventory@spicegarden.in',
    pass: 'Demo@123',
    tenant: 'Spice Garden',
    role: 'Stock & Suppliers',
    icon: Package,
    accent: 'from-amber-500 to-yellow-600',
  },
  {
    label: 'Food Palace (Owner)',
    email: 'owner@foodpalace.in',
    pass: 'Demo@123',
    tenant: 'Food Palace',
    role: 'Tenant 2 Isolation',
    icon: Store,
    accent: 'from-indigo-500 to-cyan-600',
  },
];

export function LoginPage() {
  const navigate = useNavigate();
  const setSession = useAuthStore((s) => s.setSession);
  const [email, setEmail] = useState('owner@spicegarden.in');
  const [password, setPassword] = useState('Demo@123');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [activeDemoEmail, setActiveDemoEmail] = useState('');

  const performLogin = async (loginEmail, loginPassword, demoEmail = '') => {
    setError('');
    setLoading(true);
    setActiveDemoEmail(demoEmail);
    try {
      const res = await api.post('/auth/login', {
        email: loginEmail.trim(),
        password: loginPassword,
      });
      const data = res.data.data;
      setSession(data);
      if ((data.user.isSuperAdmin || data.platformProfile) && !data.activeTenant) {
        navigate('/platform/dashboard');
      } else if (data.activeTenant?.role === 'KITCHEN_STAFF') {
        navigate('/kds');
      } else if (data.activeTenant?.role === 'CASHIER') {
        navigate('/pos');
      } else if (data.activeTenant?.role === 'WAITER') {
        navigate('/tables');
      } else if (data.activeTenant?.role === 'INVENTORY_MANAGER') {
        navigate('/inventory');
      } else {
        navigate('/dashboard');
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid email or password. Please try again.');
    } finally {
      setLoading(false);
      setActiveDemoEmail('');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row">
      {/* Left Brand Showcase (Pinned full-height on desktop) */}
      <div className="relative overflow-hidden hidden lg:w-1/2 lg:sticky lg:top-0 lg:h-screen p-8 sm:p-10 lg:p-14 lg:flex flex-col justify-between bg-gradient-to-br from-slate-950 via-[#1d110a] to-brand-950 text-white">
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-70" />
        <div className="pointer-events-none absolute -right-24 -top-24 w-96 h-96 rounded-full bg-brand-500/20 blur-3xl animate-float-slow" />
        <div className="pointer-events-none absolute -left-20 bottom-10 w-72 h-72 rounded-full bg-amber-500/15 blur-3xl animate-float-slow" />

        <div className="relative z-10 animate-fade-slide-up">
          <div className="flex items-center justify-between gap-3">
            <Link to="/" className="flex items-center gap-3 group">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-brand-500 via-orange-500 to-amber-500 flex items-center justify-center font-display font-extrabold text-xl shadow-lg shadow-brand-500/30 group-hover:scale-105 transition-transform">
                R
              </div>
              <div>
                <h1 className="font-display text-2xl font-extrabold tracking-tight">RestaurantOS</h1>
                <p className="text-xs text-orange-200/75">Multi-Tenant SaaS Hospitality Platform</p>
              </div>
            </Link>
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-bold text-amber-200 transition-all backdrop-blur-sm"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Home
            </Link>
          </div>

          <div className="mt-10 lg:mt-14 max-w-xl space-y-5">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-brand-500/15 border border-brand-400/30 text-amber-200 text-xs font-bold">
              <Sparkles className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
              Cloud Hospitality OS · Live Socket Sync
            </div>
            <h2 className="font-display text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-[1.12] tracking-tight">
              Run every branch, kitchen station, POS &amp; QR table from{' '}
              <span className="bg-gradient-to-r from-orange-400 via-amber-300 to-yellow-200 bg-clip-text text-transparent">
                one unified OS.
              </span>
            </h2>
            <p className="text-slate-300 text-sm leading-relaxed max-w-lg">
              Strict multi-tenant isolation between restaurants, station-routed Kitchen Display System,
              split GST billing, recipe-based stock deduction, and bilingual (EN / हिंदी) operations.
            </p>

            <div className="flex flex-wrap gap-2 pt-1">
              {['Live QR Ordering', 'Real-Time KDS', 'GST Split Billing', 'Multi-Branch Sync'].map((pill) => (
                <span
                  key={pill}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-orange-100 backdrop-blur-sm"
                >
                  <CheckCircle2 className="w-3 h-3 text-emerald-400" /> {pill}
                </span>
              ))}
            </div>

            {/* Live Capability Telemetry Strip */}
            <div className="grid grid-cols-3 gap-3 pt-4">
              {[
                { val: '<120ms', lbl: 'Live KOT Sync' },
                { val: '100%', lbl: 'Tenant Isolated' },
                { val: 'EN / हिं', lbl: 'Bilingual POS & QR' },
              ].map((stat) => (
                <div
                  key={stat.lbl}
                  className="p-3.5 rounded-2xl bg-white/[0.06] border border-white/10 backdrop-blur-sm"
                >
                  <p className="font-display text-lg sm:text-xl font-extrabold text-amber-300 tabular-nums">
                    {stat.val}
                  </p>
                  <p className="text-[11px] text-slate-300/80 font-medium mt-0.5">{stat.lbl}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10 mt-10 pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>RBAC &amp; JWT Multi-Tenant Security</span>
          </div>
          <Link
            to="/qr/spice-t1-demo-qr-token"
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-amber-200 font-bold transition-colors"
          >
            <QrCode className="w-3.5 h-3.5 text-amber-300" />
            Try Live Guest QR Menu
          </Link>
        </div>
      </div>

      {/* Right Login & Demo Switcher Column */}
      <div className="relative flex-1 bg-slate-50 bg-grid-light p-6 sm:p-8 lg:p-12 flex items-center justify-center overflow-y-auto">
        <div className="pointer-events-none absolute -top-24 right-0 w-80 h-80 rounded-full bg-orange-200/35 blur-3xl" />

        <div className="relative w-full max-w-md space-y-5 animate-scale-pop">
          <div className="lg:hidden flex items-center justify-between">
            <Link to="/" className="flex items-center gap-2.5">
              <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-brand-500 to-amber-500 text-white flex items-center justify-center font-extrabold shadow-lg shadow-brand-500/20">
                R
              </span>
              <span>
                <span className="block font-display font-extrabold text-slate-900">RestaurantOS</span>
                <span className="block text-[10px] font-semibold text-slate-500">Hospitality Platform</span>
              </span>
            </Link>
            <Link
              to="/"
              className="w-10 h-10 rounded-xl border border-slate-200 bg-white text-slate-600 flex items-center justify-center"
              aria-label="Go to home"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
          </div>

          <Card className="p-5 sm:p-7 space-y-5 rounded-3xl border-slate-200/90 shadow-[0_20px_50px_rgba(15,23,42,0.08)]">
            <div>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-orange-50 border border-orange-200 text-[10px] font-extrabold uppercase tracking-wider text-brand-700 mb-2">
                Staff &amp; Owner Portal
              </span>
              <h2 className="font-display text-2xl font-extrabold text-slate-900 tracking-tight">
                Sign in to RestaurantOS
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                New restaurant?{' '}
                <Link to="/register" className="text-brand-600 font-bold hover:underline">
                  Create your SaaS tenant →
                </Link>
              </p>
            </div>

            {error && (
              <div className="animate-scale-pop p-3 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-bold flex items-center justify-between gap-2">
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => setError('')}
                  className="text-rose-500 hover:text-rose-800 underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                performLogin(email, password, '');
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="owner@restaurant.com"
                    className="w-full pl-10 pr-3.5 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">Password</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-10 py-2.5 text-sm rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/20 focus:border-brand-500 transition-all"
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    onClick={() => setShowPassword((s) => !s)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 transition-colors"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <Button type="submit" disabled={loading} className="w-full py-3 rounded-2xl">
                {loading && !activeDemoEmail ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Signing in...
                  </>
                ) : (
                  <>
                    Sign In <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </Button>
            </form>
          </Card>

          {/* 1-Click Demo Role Switcher */}
          <Card className="p-5 rounded-3xl border-slate-200/90 shadow-sm">
            <div className="flex items-center justify-between gap-2 mb-3">
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                1-Click Demo Logins (All Roles)
              </p>
              <span className="text-[10px] font-bold text-brand-600 bg-orange-50 px-2 py-0.5 rounded-full border border-orange-200">
                Instant Access
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((acc) => {
                const Icon = acc.icon;
                const isActive = activeDemoEmail === acc.email;
                return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={loading}
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword(acc.pass);
                      performLogin(acc.email, acc.pass, acc.email);
                    }}
                    className={`group text-left p-2.5 rounded-2xl border transition-all duration-200 flex items-center gap-2.5 hover:-translate-y-0.5 active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${
                      acc.featured ? 'sm:col-span-2 bg-violet-50/50 border-violet-200 hover:border-violet-400' : 'border-slate-200 bg-slate-50/70 hover:bg-orange-50/70 hover:border-brand-300'
                    }`}
                  >
                    <span
                      className={`w-8 h-8 rounded-xl bg-gradient-to-br ${acc.accent} text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform`}
                    >
                      {isActive ? <Loader2 className="w-4 h-4 animate-spin" /> : <Icon className="w-4 h-4" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-extrabold text-slate-800 group-hover:text-brand-700 truncate">
                        {acc.label}
                      </p>
                      <p className="text-[10px] text-slate-500 truncate">{acc.role}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
