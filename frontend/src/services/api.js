import axios from 'axios';
import { useAuthStore } from '../store/authStore';
import { useUiStore } from '../store/uiStore';

export const api = axios.create({
  baseURL: '/api',
  withCredentials: true,
});

api.interceptors.request.use((config) => {
  const { accessToken, activeTenant, activeBranchId, supportSession } = useAuthStore.getState();
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  if (activeTenant?.restaurantId) {
    config.headers['X-Restaurant-Id'] = activeTenant.restaurantId;
  }
  if (activeBranchId) {
    config.headers['X-Branch-Id'] = activeBranchId;
  }
  if (supportSession?.id) {
    config.headers['X-Support-Session-Id'] = supportSession.id;
  }
  return config;
});

let refreshPromise = null;

api.interceptors.response.use(
  (res) => res,
  async (err) => {
    const original = err.config;
    if (
      err.response?.status === 401 &&
      !original._retry &&
      !original.url?.includes('/auth/login') &&
      !original.url?.includes('/auth/refresh') &&
      !original.url?.includes('/public/qr')
    ) {
      original._retry = true;
      try {
        if (!refreshPromise) {
          refreshPromise = axios.post('/api/auth/refresh', {}, { withCredentials: true });
        }
        const res = await refreshPromise;
        refreshPromise = null;
        useAuthStore.getState().setSession(res.data.data);
        original.headers.Authorization = `Bearer ${res.data.data.accessToken}`;
        return api(original);
      } catch (refreshErr) {
        refreshPromise = null;
        useAuthStore.getState().clearSession();
        return Promise.reject(refreshErr);
      }
    }
    const method = (original?.method || '').toLowerCase();
    if (
      ['post', 'put', 'patch', 'delete'].includes(method) &&
      !original?.url?.includes('/auth/login') &&
      !original?.url?.includes('/auth/logout') &&
      !original?.url?.includes('/auth/locale')
    ) {
      const msg = err.response?.data?.message || err.message || 'Action failed';
      useUiStore.getState().showToast(msg, 'error');
    }
    return Promise.reject(err);
  }
);
