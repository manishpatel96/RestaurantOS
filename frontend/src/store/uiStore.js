import { create } from 'zustand';

export const useUiStore = create((set) => ({
  toast: null, // { type: 'error' | 'success', message: string }
  showToast: (message, type = 'success') => {
    set({ toast: { type, message, id: Date.now() } });
    setTimeout(() => {
      set((state) => (state.toast?.message === message ? { toast: null } : state));
    }, 4500);
  },
  clearToast: () => set({ toast: null }),
}));
