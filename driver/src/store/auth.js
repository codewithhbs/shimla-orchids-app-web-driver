import { create } from 'zustand';
import { get as apiGet, post, loadTokens, saveTokens, setLogoutHandler } from '../api/client';
import { setJSON, getJSON } from '../lib/storage';

// Rider session. status: 'loading' → 'guest' | 'authed'. `profile` = DriverProfile (store, vehicle, verified, online)
export const useAuth = create((set, getState) => ({
  status: 'loading',
  user: getJSON('user'),
  profile: getJSON('profile'),
  async bootstrap() {
    const t = await loadTokens();
    if (!t?.accessToken) return set({ status: 'guest', user: null, profile: null });
    set({ status: 'authed' });
    getState().refreshMe();
  },
  async refreshMe() {
    try {
      const { data } = await apiGet('/me');
      setJSON('user', data.user); setJSON('profile', data.profile);
      set({ user: data.user, profile: data.profile });
      return data;
    } catch { return null; /* offline: keep cache */ }
  },
  setProfile(patch) {
    const profile = { ...getState().profile, ...patch };
    setJSON('profile', profile);
    set({ profile });
  },
  async signIn({ user, accessToken, refreshToken }) {
    await saveTokens({ accessToken, refreshToken });
    setJSON('user', user);
    set({ status: 'authed', user });
    await getState().refreshMe();
  },
  async signOut({ remote = true, pushToken } = {}) {
    // Stop location + bubble first so nothing keeps posting with a dead token
    const { stopDuty } = await import('../lib/tracking');
    await stopDuty();
    if (remote) await post('/auth/logout', pushToken ? { token: pushToken } : {}).catch(() => {});
    await saveTokens(null);
    setJSON('user', null); setJSON('profile', null);
    set({ status: 'guest', user: null, profile: null });
  },
}));

setLogoutHandler(() => useAuth.getState().signOut({ remote: false }));
