import { create } from 'zustand';
import { get as apiGet, put, del, errMsg } from '../api/client';
import { getJSON, setJSON } from '../lib/storage';
import { useLocation } from './location';
import { haptic } from '../lib/haptics';
import { toast } from '../components/Toast';
import { useAuth } from './auth';

// Server-backed cart with optimistic updates.
// Stepper taps update `qty` immediately (instant UI) and are debounced per variant (300 ms), so tapping
// "+" five times sends one PUT with quantity 5 instead of five requests. The server response is the
// source of truth for prices/availability; on failure the line is reverted.
const timers = new Map();

const fromView = (view) => ({
  lines: view?.items || [],
  subtotal: view?.subtotal || 0,
  qty: Object.fromEntries((view?.items || []).map((i) => [String(i.variant), i.quantity])),
});

export const useCart = create((set, get) => ({
  ...fromView(getJSON('cart')),
  loading: false,
  pending: 0,
  async load() {
    set({ loading: true });
    try {
      const { data } = await apiGet('/cart');
      setJSON('cart', data);
      set({ ...fromView(data), loading: false });
    } catch { set({ loading: false }); }
  },
  count() { return Object.values(get().qty).reduce((s, q) => s + q, 0); },
  // `line` = { name, label, image, price, mrp } so new items show in the cart before the server replies
  setQty(variant, quantity, line) {
    const id = String(variant);
    const prev = get().qty[id] || 0;
    if (quantity === prev) return;
    haptic.tap();
    set((s) => {
      const qty = { ...s.qty };
      if (quantity > 0) qty[id] = quantity; else delete qty[id];
      let lines = s.lines;
      if (quantity > 0 && !lines.some((l) => String(l.variant) === id) && line) lines = [...lines, { ...line, variant: id, quantity, available: true, total: line.price * quantity }];
      lines = lines.filter((l) => qty[String(l.variant)]).map((l) => ({ ...l, quantity: qty[String(l.variant)], total: l.price * qty[String(l.variant)] }));
      return { qty, lines, subtotal: lines.filter((l) => l.available).reduce((a, l) => a + l.total, 0) };
    });
    // Guest: keep the cart on the device only; it is merged into the account after login (syncGuest)
    if (useAuth.getState().status !== 'authed') {
      const { lines, subtotal } = get();
      setJSON('cart', { items: lines, subtotal });
      setJSON('cartGuest', true);
      return;
    }
    clearTimeout(timers.get(id));
    timers.set(id, setTimeout(async () => {
      timers.delete(id);
      const q = get().qty[id] || 0;
      set((s) => ({ pending: s.pending + 1 }));
      try {
        const storeId = useLocation.getState().storeId;
        const view = await put('/cart/items', { variant: id, quantity: q, ...(storeId && { store: storeId }) });
        setJSON('cart', view);
        // Only apply if no newer taps are waiting, otherwise we'd overwrite them
        if (!timers.size) set(fromView(view));
      } catch (e) {
        toast(errMsg(e), 'error');
        haptic.error();
        get().load();
      } finally {
        set((s) => ({ pending: s.pending - 1 }));
      }
    }, 300));
  },
  // After login: push guest items to the server cart (keeping the larger quantity), then load the real cart
  async syncGuest() {
    const items = getJSON('cartGuest', false) ? get().lines.filter((l) => l.available !== false) : [];
    if (items.length) {
      set((s) => ({ pending: s.pending + 1 }));
      try {
        let server = {};
        try {
          const { data } = await apiGet('/cart');
          server = Object.fromEntries((data?.items || []).map((i) => [String(i.variant), i.quantity]));
        } catch { /* treat as empty */ }
        const storeId = useLocation.getState().storeId;
        for (const l of items) {
          const quantity = Math.max(l.quantity, server[String(l.variant)] || 0);
          try { await put('/cart/items', { variant: String(l.variant), quantity, ...(storeId && { store: storeId }) }); } catch { /* skip unavailable item */ }
        }
      } finally { set((s) => ({ pending: s.pending - 1 })); }
    }
    setJSON('cartGuest', false);
    await get().load();
  },
  async clear() {
    set({ lines: [], qty: {}, subtotal: 0 });
    setJSON('cart', null);
    if (useAuth.getState().status !== 'authed') { setJSON('cartGuest', false); return; }
    await del('/cart').catch(() => {});
  },
  reset() { setJSON('cart', null); setJSON('cartGuest', false); set({ lines: [], qty: {}, subtotal: 0 }); },
}));

// Selector hooks: components subscribe to one number, so a change to another item doesn't re-render them.
export const useQty = (variant) => useCart((s) => (variant ? s.qty[String(variant)] || 0 : 0));
export const useCartCount = () => useCart((s) => Object.values(s.qty).reduce((a, q) => a + q, 0));