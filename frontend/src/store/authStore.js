import { create } from 'zustand';

export const useAuthStore = create((set, get) => ({
  accessToken: localStorage.getItem('ros_token') || null,
  user: JSON.parse(localStorage.getItem('ros_user') || 'null'),
  tenants: JSON.parse(localStorage.getItem('ros_tenants') || '[]'),
  activeTenant: JSON.parse(localStorage.getItem('ros_active_tenant') || 'null'),
  activeBranchId: Number(localStorage.getItem('ros_branch_id')) || null,
  platformProfile: JSON.parse(localStorage.getItem('ros_platform_profile') || 'null'),
  supportSession: JSON.parse(localStorage.getItem('ros_support_session') || 'null'),
  bootstrapped: false,

  setSession: ({ accessToken, user, tenants, activeTenant, platformProfile }) => {
    const existingSupport = get().supportSession;
    const isSupportValid =
      existingSupport && existingSupport.expiresAt && new Date(existingSupport.expiresAt) > new Date();

    const effectiveTenant = isSupportValid ? get().activeTenant : activeTenant || null;
    const prevBranchId = get().activeBranchId;
    const validBranch = effectiveTenant?.branches?.find((b) => b.id === prevBranchId);
    const nextBranchId = validBranch?.id || effectiveTenant?.branches?.[0]?.id || null;

    if (accessToken) localStorage.setItem('ros_token', accessToken);
    localStorage.setItem('ros_user', JSON.stringify(user));
    localStorage.setItem('ros_tenants', JSON.stringify(tenants || []));
    localStorage.setItem('ros_active_tenant', JSON.stringify(effectiveTenant));
    localStorage.setItem('ros_platform_profile', JSON.stringify(platformProfile || null));
    if (nextBranchId) localStorage.setItem('ros_branch_id', String(nextBranchId));
    else localStorage.removeItem('ros_branch_id');

    if (!isSupportValid && existingSupport) {
      localStorage.removeItem('ros_support_session');
      localStorage.removeItem('ros_pre_support_tenant');
    }

    set({
      accessToken,
      user,
      tenants: tenants || [],
      activeTenant: effectiveTenant,
      activeBranchId: nextBranchId,
      platformProfile: platformProfile || null,
      supportSession: isSupportValid ? existingSupport : null,
      bootstrapped: true,
    });
  },

  setActiveBranch: (branchId) => {
    localStorage.setItem('ros_branch_id', String(branchId));
    set({ activeBranchId: Number(branchId) });
  },

  startSupportSession: (supportSession, tenantContext) => {
    const currentTenant = get().activeTenant;
    localStorage.setItem('ros_pre_support_tenant', JSON.stringify(currentTenant || null));
    localStorage.setItem('ros_support_session', JSON.stringify(supportSession));
    localStorage.setItem('ros_active_tenant', JSON.stringify(tenantContext));
    const branchId = tenantContext?.branches?.[0]?.id || null;
    if (branchId) localStorage.setItem('ros_branch_id', String(branchId));
    else localStorage.removeItem('ros_branch_id');

    set({
      supportSession,
      activeTenant: tenantContext,
      activeBranchId: branchId,
    });
  },

  endSupportSession: () => {
    const prevTenant = JSON.parse(localStorage.getItem('ros_pre_support_tenant') || 'null');
    localStorage.removeItem('ros_support_session');
    localStorage.removeItem('ros_pre_support_tenant');
    localStorage.setItem('ros_active_tenant', JSON.stringify(prevTenant));
    const branchId = prevTenant?.branches?.[0]?.id || null;
    if (branchId) localStorage.setItem('ros_branch_id', String(branchId));
    else localStorage.removeItem('ros_branch_id');

    set({
      supportSession: null,
      activeTenant: prevTenant,
      activeBranchId: branchId,
    });
  },

  setBootstrapped: (val) => set({ bootstrapped: val }),

  clearSession: () => {
    localStorage.removeItem('ros_token');
    localStorage.removeItem('ros_user');
    localStorage.removeItem('ros_tenants');
    localStorage.removeItem('ros_active_tenant');
    localStorage.removeItem('ros_branch_id');
    localStorage.removeItem('ros_platform_profile');
    localStorage.removeItem('ros_support_session');
    localStorage.removeItem('ros_pre_support_tenant');
    set({
      accessToken: null,
      user: null,
      tenants: [],
      activeTenant: null,
      activeBranchId: null,
      platformProfile: null,
      supportSession: null,
      bootstrapped: true,
    });
  },

  hasPermission: (...perms) => {
    const { activeTenant } = get();
    if (!activeTenant) return false;
    if (activeTenant.role === 'RESTAURANT_OWNER' || activeTenant.role === 'RESTAURANT_ADMIN') return true;
    return perms.some((p) => activeTenant.permissions?.includes(p));
  },

  hasPlatformPermission: (...perms) => {
    const { user, platformProfile } = get();
    if (!user) return false;
    if (user.isSuperAdmin || platformProfile?.roleCode === 'SUPER_ADMIN') return true;
    if (!platformProfile) return false;
    return perms.some((p) => platformProfile.permissions?.includes(p));
  },
}));
