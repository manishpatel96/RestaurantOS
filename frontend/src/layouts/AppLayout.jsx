import React, { useEffect, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  LayoutDashboard,
  ShoppingBag,
  ChefHat,
  QrCode,
  UtensilsCrossed,
  Receipt,
  Package,
  Users,
  BarChart3,
  Settings,
  ShieldCheck,
  LogOut,
  Globe,
  Building2,
  Menu,
  X,
  Radio,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useUiStore } from '../store/uiStore';
import { api } from '../services/api';
import { getSocket } from '../services/socket';
import { Badge } from '../components/ui/Primitives';
import { applyTenantBrandingTheme, resolveAssetUrl } from '../utils/brandingTheme';

export function AppLayout() {
  const { t, i18n } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [socketConnected, setSocketConnected] = useState(false);
  const { toast, clearToast } = useUiStore();

  const {
    user,
    tenants,
    activeTenant,
    activeBranchId,
    platformProfile,
    supportSession,
    setSession,
    setActiveBranch,
    endSupportSession,
    clearSession,
    hasPermission,
  } = useAuthStore();

  const tenantBranding = activeTenant?.branding || null;
  const activeBranchObj = activeTenant?.branches?.find((b) => b.id === Number(activeBranchId));
  const brandLogoUrl = resolveAssetUrl(activeBranchObj?.logoUrl || tenantBranding?.logoUrl || activeTenant?.logoUrl);
  const secondaryBg = tenantBranding?.secondaryColor || '#171923';
  const hideRosBranding = Boolean(tenantBranding?.hidePlatformBranding && activeTenant?.whiteLabelEnabled !== false);

  useEffect(() => {
    applyTenantBrandingTheme({
      branding: tenantBranding,
      name: activeTenant?.name || 'RestaurantOS',
      titleSuffix: activeTenant ? 'Dashboard' : '',
      isPlatformMode: !activeTenant && Boolean(user?.isSuperAdmin || platformProfile),
    });
  }, [activeTenant?.restaurantId, activeTenant?.name, tenantBranding, user?.isSuperAdmin, platformProfile]);

  useEffect(() => {
    const socket = getSocket();
    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    setSocketConnected(socket.connected);

    if (activeTenant?.restaurantId) {
      socket.emit('join:menu', { restaurantId: activeTenant.restaurantId });
    }
    if (activeTenant?.restaurantId && activeBranchId) {
      socket.emit('join:branch', {
        restaurantId: activeTenant.restaurantId,
        branchId: activeBranchId,
      });
      socket.emit('join:kds', {
        restaurantId: activeTenant.restaurantId,
        branchId: activeBranchId,
      });
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
    };
  }, [activeTenant?.restaurantId, activeBranchId]);

  const toggleLanguage = async () => {
    const next = i18n.language === 'hi' ? 'en' : 'hi';
    i18n.changeLanguage(next);
    localStorage.setItem('ros_locale', next);
    try {
      await api.patch('/auth/locale', { locale: next });
    } catch {
      // ignore if offline
    }
  };

  const handleSwitchTenant = async (restaurantId) => {
    const res = await api.post('/auth/switch-tenant', { restaurantId: Number(restaurantId) });
    setSession(res.data.data);
  };

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    navigate('/login');
  };

  const navItems = [
    ...(user?.isSuperAdmin || platformProfile
      ? [{ to: '/platform/dashboard', label: 'Platform Control Panel', icon: ShieldCheck, show: true }]
      : []),
    ...(activeTenant
      ? [
          {
            to: '/dashboard',
            label: t('nav.dashboard'),
            icon: LayoutDashboard,
            show: hasPermission('reports.view', 'order.view', 'restaurant.view'),
          },
          {
            to: '/pos',
            label: t('nav.pos'),
            icon: ShoppingBag,
            show: hasPermission('order.create', 'order.view'),
          },
          {
            to: '/kds',
            label: t('nav.kds'),
            icon: ChefHat,
            show: hasPermission('kitchen.view'),
          },
          {
            to: '/tables',
            label: t('nav.tables'),
            icon: QrCode,
            show: hasPermission('table.view'),
          },
          {
            to: '/menu',
            label: t('nav.menu'),
            icon: UtensilsCrossed,
            show: hasPermission('menu.view'),
          },
          {
            to: '/billing',
            label: t('nav.billing'),
            icon: Receipt,
            show: hasPermission('billing.view'),
          },
          {
            to: '/inventory',
            label: t('nav.inventory'),
            icon: Package,
            show: hasPermission('inventory.view'),
          },
          {
            to: '/customers',
            label: t('nav.customers'),
            icon: Users,
            show: hasPermission('customer.view'),
          },
          {
            to: '/reports',
            label: t('nav.reports'),
            icon: BarChart3,
            show: hasPermission('reports.view'),
          },
          {
            to: '/settings',
            label: t('nav.settings'),
            icon: Settings,
            show: hasPermission('restaurant.view', 'branch.view', 'staff.view'),
          },
        ]
      : []),
  ].filter((item) => item.show);

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile Overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-30 lg:hidden animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        style={{ background: `linear-gradient(180deg, ${secondaryBg} 0%, #090d16 100%)` }}
        className={`no-print fixed lg:top-0 lg:h-screen lg:shrink-0 inset-y-0 left-0 z-40 w-64 text-slate-200 flex flex-col border-r border-white/10 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to={user?.isSuperAdmin && !activeTenant ? '/platform/dashboard' : '/dashboard'} className="flex items-center gap-2.5 group min-w-0">
            {brandLogoUrl ? (
              <img
                src={brandLogoUrl}
                alt={activeTenant?.name || 'Brand Logo'}
                className="w-9 h-9 rounded-xl object-cover bg-white/95 p-0.5 shadow-lg shrink-0 group-hover:scale-105 transition-transform"
              />
            ) : (
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-brand-500 to-brand-400 flex items-center justify-center text-white font-extrabold shadow-lg shadow-brand-500/30 shrink-0 group-hover:scale-105 transition-transform">
                {(activeTenant?.name || 'R').slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <span className="font-display font-extrabold text-white text-base block leading-none tracking-tight truncate">
                {activeTenant?.name || 'RestaurantOS'}
              </span>
              <span className="text-[11px] text-white/60 font-medium truncate block mt-0.5">
                {hideRosBranding
                  ? activeTenant?.businessType || 'Hospitality Suite'
                  : activeTenant
                  ? 'Powered by RestaurantOS'
                  : 'SaaS Cloud POS'}
              </span>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white shrink-0">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tenant & Branch Switcher inside Sidebar */}
        {activeTenant && (
          <div className="p-4 border-b border-white/10 space-y-2.5 bg-white/[0.02]">
            <div>
              <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                {t('common.restaurant')}
              </label>
              {tenants.length > 1 ? (
                <select
                  value={activeTenant.restaurantId}
                  onChange={(e) => handleSwitchTenant(e.target.value)}
                  className="mt-1 w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-brand-500"
                >
                  {tenants.map((ten) => (
                    <option key={ten.restaurantId} value={ten.restaurantId}>
                      {ten.name}
                    </option>
                  ))}
                </select>
              ) : (
                <div className="mt-1 text-sm font-bold text-white flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-amber-400" />
                  <span className="truncate">{activeTenant.name}</span>
                </div>
              )}
            </div>

            {activeTenant.branches?.length > 0 && (
              <div>
                <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
                  {t('common.branch')}
                </label>
                <select
                  value={activeBranchId || ''}
                  onChange={(e) => setActiveBranch(e.target.value)}
                  className="mt-1 w-full bg-slate-900/90 border border-slate-700/80 rounded-xl px-2.5 py-1.5 text-xs text-white focus:outline-none focus:border-brand-500"
                >
                  {activeTenant.branches.map((br) => (
                    <option key={br.id} value={br.id}>
                      {br.name} ({br.code})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>
        )}

        <nav className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-brand-600 via-brand-500 to-brand-400 text-white shadow-lg shadow-brand-500/25 translate-x-0.5'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white hover:translate-x-0.5'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 transition-transform duration-200 ${active ? 'scale-110' : 'group-hover:scale-110'}`} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-slate-800 to-slate-700 border border-white/10 text-amber-300 font-display font-extrabold text-sm flex items-center justify-center shrink-0">
              {(user?.fullName || 'U').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-white truncate">{user?.fullName}</p>
              <p className="text-[11px] text-orange-200/70 truncate">
                {user?.isSuperAdmin ? 'Platform Super Admin' : activeTenant?.roleName}
              </p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/30 hover:text-rose-200 text-slate-300 text-xs font-bold transition-all active:scale-[0.98]"
          >
            <LogOut className="w-3.5 h-3.5" />
            {t('common.logout')}
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0 bg-gradient-to-br from-slate-50 via-white to-orange-50/20">
        {supportSession && (
          <div className="no-print bg-amber-500 text-slate-950 px-4 lg:px-8 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <span>
              SUPPORT IMPERSONATION ({supportSession.mode}) — Viewing {activeTenant?.name} · Reason: &ldquo;{supportSession.reason}&rdquo;
            </span>
            <button
              type="button"
              onClick={async () => {
                await api.post(`/platform/support-sessions/${supportSession.id}/end`).catch(() => {});
                endSupportSession();
                navigate('/platform/restaurants');
              }}
              className="px-3 py-1 rounded-lg bg-slate-950 text-white hover:bg-slate-800 transition-colors"
            >
              Exit Support Session
            </button>
          </div>
        )}
        <header className="no-print h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 transition-colors"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2">
              {activeTenant && (
                <Badge tone="orange">{activeTenant.role?.replace(/_/g, ' ')}</Badge>
              )}
              {user?.isSuperAdmin && <Badge tone="violet">SUPER ADMIN</Badge>}
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div
              className={`hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border transition-colors ${
                socketConnected
                  ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                  : 'bg-slate-100 text-slate-500 border-slate-200'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${socketConnected ? 'animate-pulse text-emerald-600' : ''}`} />
              {t('common.liveConnected')}
            </div>

            <button
              onClick={toggleLanguage}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:border-brand-300 hover:bg-orange-50/40 text-xs font-bold text-slate-700 transition-all active:scale-95"
            >
              <Globe className="w-3.5 h-3.5 text-brand-600" />
              {i18n.language === 'hi' ? 'हिंदी' : 'EN'}
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-8 max-w-[1600px] w-full mx-auto">
          {toast && (
            <div
              className={`no-print animate-scale-pop mb-4 px-4 py-3 rounded-2xl border text-sm font-bold flex items-center justify-between shadow-sm ${
                toast.type === 'error'
                  ? 'bg-rose-50 border-rose-200 text-rose-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              <span>{toast.message}</span>
              <button onClick={clearToast} className="text-xs underline ml-4">
                Dismiss
              </button>
            </div>
          )}
          <div key={location.pathname} className="animate-page-enter">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
