import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from './services/api';
import { useAuthStore } from './store/authStore';
import { AppLayout } from './layouts/AppLayout';
import { PlatformLayout } from './layouts/PlatformLayout';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { SuperAdminPage } from './pages/super-admin/SuperAdminPage';
import { DashboardPage } from './pages/restaurant/DashboardPage';
import { PosPage } from './pages/pos/PosPage';
import { KdsPage } from './pages/kitchen/KdsPage';
import { TablesQrPage } from './pages/tables/TablesQrPage';
import { MenuManagerPage } from './pages/menu/MenuManagerPage';
import { BillingPage } from './pages/billing/BillingPage';
import { InventoryPage } from './pages/inventory/InventoryPage';
import { CustomersReservationsPage } from './pages/customers/CustomersReservationsPage';
import { ReportsPage } from './pages/reports/ReportsPage';
import { SettingsPage } from './pages/settings/SettingsPage';
import { CustomerQrPage } from './pages/qr/CustomerQrPage';
import { LandingPage } from './pages/public/LandingPage';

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
        </SessionBootstrapper>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
