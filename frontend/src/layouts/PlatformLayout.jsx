import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Building2,
  Users,
  Shield,
  CreditCard,
  Receipt,
  LifeBuoy,
  BarChart3,
  Megaphone,
  Plug,
  Activity,
  FileSearch,
  Settings,
  LogOut,
  Menu,
  X,
  ArrowLeftRight,
  ShieldAlert,
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { useUiStore } from '../store/uiStore';
import { api } from '../services/api';
import { Badge } from '../components/ui/Primitives';
import { applyTenantBrandingTheme } from '../utils/brandingTheme';

export const PLATFORM_MODULES = [
  { id: 'dashboard', label: 'Dashboard Overview', icon: LayoutDashboard, perms: ['dashboard.view', 'analytics.view'] },
  { id: 'restaurants', label: 'Business Management', icon: Building2, perms: ['tenants.view'] },
  { id: 'users', label: 'Platform Users & RBAC', icon: Users, perms: ['platform_users.view', 'roles.view'] },
  { id: 'subscriptions', label: 'Subscriptions & Plans', icon: CreditCard, perms: ['subscriptions.view'] },
  { id: 'billing', label: 'Financial & Invoices', icon: Receipt, perms: ['billing.view'] },
  { id: 'support', label: 'Support Center', icon: LifeBuoy, perms: ['support.view'] },
  { id: 'analytics', label: 'Analytics & Reports', icon: BarChart3, perms: ['analytics.view'] },
  { id: 'marketing', label: 'Marketing & CMS', icon: Megaphone, perms: ['marketing.view', 'cms.manage'] },
  { id: 'integrations', label: 'Integrations & API', icon: Plug, perms: ['integrations.view'] },
  { id: 'monitoring', label: 'System Monitoring', icon: Activity, perms: ['system.health.view'] },
  { id: 'security', label: 'Security & Audit', icon: FileSearch, perms: ['audit_logs.view', 'platform_users.view'] },
  { id: 'settings', label: 'Global Settings', icon: Settings, perms: ['settings.view'] },
];

export function PlatformLayout({ children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { user, platformProfile, activeTenant, supportSession, clearSession, endSupportSession, hasPlatformPermission } =
    useAuthStore();
  const { toast, clearToast } = useUiStore();

  const currentSection = location.pathname.replace(/^\/platform\/?/, '').split('/')[0] || 'dashboard';

  useEffect(() => {
    applyTenantBrandingTheme({ isPlatformMode: true });
  }, []);

  const visibleModules = PLATFORM_MODULES.filter((m) => hasPlatformPermission(...m.perms));

  const handleLogout = async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      // ignore
    }
    clearSession();
    navigate('/login');
  };

  const handleExitSupport = async () => {
    if (supportSession?.id) {
      await api.post(`/platform/support-sessions/${supportSession.id}/end`).catch(() => {});
    }
    endSupportSession();
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-30 lg:hidden animate-fade-in"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Pinned Platform Super Admin Sidebar */}
      <aside
        className={`no-print fixed lg:top-0 lg:h-screen lg:shrink-0 inset-y-0 left-0 z-40 w-64 bg-gradient-to-b from-slate-950 via-[#120d22] to-slate-950 text-slate-200 flex flex-col border-r border-white/10 transition-transform duration-300 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/10">
          <Link to="/platform/dashboard" className="flex items-center gap-2.5 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-violet-500 via-purple-500 to-fuchsia-500 flex items-center justify-center text-white font-extrabold shadow-lg shadow-violet-500/30 group-hover:scale-105 transition-transform">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="font-display font-extrabold text-white text-sm block leading-none tracking-tight">
                RestaurantOS
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-violet-300/80">
                Platform Control
              </span>
            </div>
          </Link>
          <button onClick={() => setSidebarOpen(false)} className="lg:hidden text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-4 py-3 border-b border-white/10 bg-white/[0.03] space-y-1">
          <span className="text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            Active Platform Role
          </span>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-violet-200 truncate">
              {platformProfile?.roleName || 'Platform Super Admin'}
            </span>
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          </div>
          {platformProfile?.department && (
            <p className="text-[11px] text-slate-400 truncate">{platformProfile.department}</p>
          )}
        </div>

        <nav className="flex-1 overflow-y-auto custom-scrollbar p-3 space-y-1">
          {visibleModules.map((mod) => {
            const Icon = mod.icon;
            const active = currentSection === mod.id;
            return (
              <Link
                key={mod.id}
                to={`/platform/${mod.id}`}
                onClick={() => setSidebarOpen(false)}
                className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 text-white shadow-lg shadow-violet-600/25 translate-x-0.5'
                    : 'text-slate-300 hover:bg-white/5 hover:text-white hover:translate-x-0.5'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 transition-transform duration-200 ${active ? 'scale-110' : 'group-hover:scale-110'}`} />
                <span className="truncate">{mod.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-2.5 bg-white/[0.02]">
          {activeTenant && (
            <Link
              to="/dashboard"
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/30 text-amber-200 text-xs font-bold transition-all"
            >
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Open Tenant View ({activeTenant.name})
            </Link>
          )}

          <div className="flex items-center gap-2.5 pt-1">
            <span className="w-8 h-8 rounded-xl bg-slate-800 border border-white/10 text-violet-300 font-display font-extrabold text-xs flex items-center justify-center shrink-0">
              {(user?.fullName || 'S').slice(0, 1).toUpperCase()}
            </span>
            <div className="min-w-0">
              <p className="text-xs font-bold text-white truncate">{user?.fullName}</p>
              <p className="text-[10px] text-slate-400 truncate">{user?.email}</p>
            </div>
          </div>

          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-400/30 hover:text-rose-200 text-slate-300 text-xs font-bold transition-all"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 lg:ml-64 flex flex-col min-w-0 bg-gradient-to-br from-slate-50 via-white to-violet-50/30">
        {supportSession && (
          <div className="no-print bg-amber-500 text-slate-950 px-4 lg:px-8 py-2 text-xs font-extrabold flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <span className="flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 shrink-0" />
              Active Support Session ({supportSession.mode}) for {activeTenant?.name} — Reason: &ldquo;{supportSession.reason}&rdquo;
            </span>
            <button
              type="button"
              onClick={handleExitSupport}
              className="px-3 py-1 rounded-lg bg-slate-950 text-white hover:bg-slate-800 transition-colors"
            >
              End Support Session
            </button>
          </div>
        )}

        <header className="no-print h-14 sm:h-16 bg-white/95 backdrop-blur-md border-b border-slate-200/80 px-3 sm:px-4 lg:px-8 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden w-10 h-10 flex items-center justify-center rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <Badge tone="violet">{platformProfile?.roleName || 'PLATFORM SUPER ADMIN'}</Badge>
              <span className="hidden sm:inline text-xs font-semibold text-slate-400">
                SaaS Multi-Tenant Security Boundary
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <Badge tone="emerald">PROTECTED PANEL</Badge>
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
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
