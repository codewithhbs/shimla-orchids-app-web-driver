import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { zustandStorage } from '../lib/storage';

// Small UI preferences that must survive restarts (MMKV, synchronous → no flash on launch).
export const usePrefs = create(persist((set, get) => ({
  onboarded: false,
  locationAsked: false,
  guest: false, // browsing without an account (Skip on login)
  notifications: true,
  recentSearches: [],
  set: (patch) => set(patch),
  addSearch: (q) => {
    const t = q.trim();
    if (t.length < 2) return;
    set({ recentSearches: [t, ...get().recentSearches.filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8) });
  },
  clearSearches: () => set({ recentSearches: [] }),
}), { name: 'prefs', storage: createJSONStorage(() => zustandStorage) }));