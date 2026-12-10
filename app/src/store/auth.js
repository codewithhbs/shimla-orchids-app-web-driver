import { create } from 'zustand';
import { get as apiGet, post, patch, loadTokens, saveTokens, setLogoutHandler } from '../api/client';
import { setJSON, getJSON } from '../lib/storage';

// status: 'loading' → 'guest' | 'authed'
export const useAuth = create((set, getState) => ({
  status: 'loading',
  user: getJSON('user'), // cached profile so Profile/Home render instantly offline
  async bootstrap() {
    const t = await loadTokens();
    if (!t?.accessToken) return set({ status: 'guest', user: null });
    set({ status: 'authed' });
    getState().refreshMe();
  },
  async refreshMe() {
    try {
      const { data } = await apiGet('/me');
      setJSON('user', data);
      set({ user: data });
    } catch { /* offline: keep cached user */ }
  },
  async signIn({ user, accessToken, refreshToken }) {
    await saveTokens({ accessToken, refreshToken });
    setJSON('user', user);
    set({ status: 'authed', user });
  },
  async updateProfile(body) {
    const user = await patch('/me', body);
    setJSON('user', user);
    set({ user });
    return user;
  },
  setUser(user) { setJSON('user', user); set({ user }); },
  async signOut({ remote = true, pushToken } = {}) {
    if (remote) await post('/auth/logout', pushToken ? { token: pushToken } : {}).catch(() => {});
    await saveTokens(null);
    setJSON('user', null);
    set({ status: 'guest', user: null });
    // Lazy import avoids a require cycle (stores import each other on logout only)
    const { useCart } = await import('./cart');
    const { useWishlist } = await import('./wishlist');
    useCart.getState().reset();
    useWishlist.getState().reset();
  },
}));

// Refresh token rejected → behave like a logout without calling the server again
setLogoutHandler(() => useAuth.getState().signOut({ remote: false }));
