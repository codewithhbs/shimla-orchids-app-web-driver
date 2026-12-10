// Server-controlled app state (maintenance). Updated from three places so the lock is instant:
// /app-status on launch + foreground, any API reply with code MAINTENANCE, and the `app:maintenance` socket event.
import { create } from 'zustand';
import axios from 'axios';
import { BASE, setMaintenanceHandler } from '../api/client';

export const useAppStatus = create((set) => ({
  maintenance: false,
  title: '',
  message: '',
  until: null,
  set: (s) => set({ maintenance: Boolean(s.maintenance), title: s.title || '', message: s.message || '', until: s.until || null }),
}));

// Plain axios (not the app client) so it works logged out and never triggers token refresh
export async function checkAppStatus() {
  try {
    const r = await axios.get(`${BASE}/app-status`, { timeout: 8000 });
    useAppStatus.getState().set(r.data?.data || {});
  } catch { /* offline: keep last known state */ }
}

setMaintenanceHandler((d) => useAppStatus.getState().set({ ...d, maintenance: true }));
