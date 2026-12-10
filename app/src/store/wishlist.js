import { create } from 'zustand';
import { get as apiGet, post, del, errMsg } from '../api/client';
import { getJSON, setJSON } from '../lib/storage';
import { haptic } from '../lib/haptics';
import { toast } from '../components/Toast';
import { useAuth } from './auth';
import { requireAuth } from '../lib/flow';

// Wishlist = set of product ids. Toggling is optimistic; the heart fills instantly.
export const useWishlist = create((set, get) => ({
  ids: getJSON('wishlist', []),
  async load() {
    try { const { data } = await apiGet('/wishlist'); setJSON('wishlist', data); set({ ids: data }); } catch { /* offline */ }
  },
  async toggle(productId) {
    if (useAuth.getState().status !== 'authed') { requireAuth(null, 'Login to save favourites'); return; }
    const id = String(productId);
    const had = get().ids.includes(id);
    const ids = had ? get().ids.filter((x) => x !== id) : [id, ...get().ids];
    set({ ids }); setJSON('wishlist', ids);
    had ? haptic.light() : haptic.success();
    try {
      if (had) await del(`/wishlist/${id}`); else await post('/wishlist', { product: id });
    } catch (e) {
      set({ ids: get().ids.filter((x) => x !== id).concat(had ? [id] : []) });
      toast(errMsg(e), 'error');
    }
  },
  reset() { setJSON('wishlist', []); set({ ids: [] }); },
}));
export const useIsWished = (id) => useWishlist((s) => s.ids.includes(String(id)));