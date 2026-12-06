'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Locale, UserProfile } from '@estora/shared-types';

interface AuthState {
  user: UserProfile | null;
  accessToken: string | null;
  setSession: (user: UserProfile, accessToken: string) => void;
  clearSession: () => void;
  updateUser: (user: UserProfile) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      user: null,
      accessToken: null,
      setSession: (user, accessToken) => set({ user, accessToken }),
      clearSession: () => set({ user: null, accessToken: null }),
      updateUser: (user) => set({ user }),
    }),
    { name: 'estora-auth-session' },
  ),
);

interface LocaleState {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  toggleLocale: () => void;
}

export const useLocaleStore = create<LocaleState>()(
  persist(
    (set, get) => ({
      locale: 'en',
      setLocale: (locale) => set({ locale }),
      toggleLocale: () => set({ locale: get().locale === 'en' ? 'ar' : 'en' }),
    }),
    { name: 'estora-locale' },
  ),
);

interface CompareState {
  selectedIds: string[];
  toggleCompareId: (id: string) => void;
  clearCompare: () => void;
}

export const useCompareStore = create<CompareState>((set, get) => ({
  selectedIds: [],
  toggleCompareId: (id) => {
    const current = get().selectedIds;
    if (current.includes(id)) {
      set({ selectedIds: current.filter((x) => x !== id) });
    } else if (current.length < 4) {
      set({ selectedIds: [...current, id] });
    }
  },
  clearCompare: () => set({ selectedIds: [] }),
}));

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: 'default' | 'success' | 'error';
}

interface ToastState {
  toasts: ToastItem[];
  pushToast: (toast: Omit<ToastItem, 'id'>) => void;
  dismissToast: (id: string) => void;
}

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  pushToast: (toast) => {
    const id = Math.random().toString(36).slice(2, 9);
    set((s) => ({ toasts: [...s.toasts, { ...toast, id }] }));
    setTimeout(() => {
      set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) }));
    }, 4500);
  },
  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));

interface IntroState {
  replayRequested: number;
  requestReplay: () => void;
}

export const useIntroStore = create<IntroState>((set) => ({
  replayRequested: 0,
  requestReplay: () => set((s) => ({ replayRequested: s.replayRequested + 1 })),
}));
