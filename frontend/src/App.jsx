import React, { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from './services/api';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './layouts/AppLayout';
import { PlatformLayout } from './layouts/PlatformLayout';

const LoginPage = lazy(() => import('./pages/auth/LoginPage').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/auth/RegisterPage').then((m) => ({ default: m.RegisterPage })));
const SuperAdminPage = lazy(() => import('./pages/super-admin/SuperAdminPage').then((m) => ({ default: m.SuperAdminPage })));
const DashboardPage = lazy(() => import('./pages/restaurant/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const PosPage = lazy(() => import('./pages/pos/PosPage').then((m) => ({ default: m.PosPage })));
const KdsPage = lazy(() => import('./pages/kitchen/KdsPage').then((m) => ({ default: m.KdsPage })));
const TablesQrPage = lazy(() => import('./pages/tables/TablesQrPage').then((m) => ({ default: m.TablesQrPage })));
const MenuManagerPage = lazy(() => import('./pages/menu/MenuManagerPage').then((m) => ({ default: m.MenuManagerPage })));
const BillingPage = lazy(() => import('./pages/billing/BillingPage').then((m) => ({ default: m.BillingPage })));
const InventoryPage = lazy(() => import('./pages/inventory/InventoryPage').then((m) => ({ default: m.InventoryPage })));
const CustomersReservationsPage = lazy(() =>
  import('./pages/customers/CustomersReservationsPage').then((m) => ({ default: m.CustomersReservationsPage }))
);
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const SettingsPage = lazy(() => import('./pages/settings/SettingsPage').then((m) => ({ default: m.SettingsPage })));
const CustomerQrPage = lazy(() => import('./pages/qr/CustomerQrPage').then((m) => ({ default: m.CustomerQrPage })));
const LandingPage = lazy(() => import('./pages/public/LandingPage').then((m) => ({ default: m.LandingPage })));

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      retry: 1,
    },
  },
});

function ProtectedRoute({ children }) {
  const { accessToken, user } = useAuthStore();
  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }
  return children;
}

function PlatformProtectedRoute({ children }) {
  const { accessToken, user, platformProfile } = useAuthStore();
  if (!accessToken || !user) {
    return <Navigate to="/login" replace />;
  }
  if (!user.isSuperAdmin && !platformProfile) {
    return <Navigate to="/dashboard" replace />;
  }
  return children;
}

function SessionBootstrapper({ children }) {
  const { accessToken, bootstrapped, setSession, setBootstrapped, clearSession } = useAuthStore();

  useEffect(() => {
    if (!accessToken) {
      setBootstrapped(true);
      return;
    }
    api
      .get('/auth/me')
      .then((res) => setSession(res.data.data))
      .catch(() => clearSession());
  }, []);

  if (!bootstrapped && accessToken) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        Restoring RestaurantOS session...
      </div>
    );
  }
  return children;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <SessionBootstrapper>
          <Suspense
            fallback={
              <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
                Loading page...
              </div>
            }
          >
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/qr/:token" element={<CustomerQrPage />} />

              <Route
                path="/platform"
                element={
                  <PlatformProtectedRoute>
                    <PlatformLayout>
                      <SuperAdminPage />
                    </PlatformLayout>
                  </PlatformProtectedRoute>
                }
              />
              <Route
                path="/platform/:section"
                element={
                  <PlatformProtectedRoute>
                    <PlatformLayout>
                      <SuperAdminPage />
                    </PlatformLayout>
                  </PlatformProtectedRoute>
                }
              />
              <Route path="/super-admin" element={<Navigate to="/platform/dashboard" replace />} />

              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/pos" element={<PosPage />} />
                <Route path="/kds" element={<KdsPage />} />
                <Route path="/tables" element={<TablesQrPage />} />
                <Route path="/menu" element={<MenuManagerPage />} />
                <Route path="/billing" element={<BillingPage />} />
                <Route path="/inventory" element={<InventoryPage />} />
                <Route path="/customers" element={<CustomersReservationsPage />} />
                <Route path="/reports" element={<ReportsPage />} />
                <Route path="/settings" element={<SettingsPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </SessionBootstrapper>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
