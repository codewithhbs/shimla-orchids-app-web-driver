'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import toast, { Toaster } from 'react-hot-toast';
import { api, get, post, put, tokens, deviceId } from '@/lib/api';
import { getSocket, closeSocket } from '@/lib/socket';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);
export const useSite = () => useContext(Ctx).site;

const LOC_KEY = 'so_location';
const CART_KEY = 'so_guest_cart';
const CONSENT_KEY = 'so_consent';
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };

export default function Providers({ site, children }) {
  /* ---------- auth ---------- */
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const afterLogin = useRef(null);
  const [vendor, setVendor] = useState(null); // { mobile, state: null (customer) | 'approved' | 'blocked' }

  /* ---------- location ---------- */
  const [location, setLocationState] = useState(null); // { label, pincode, lat, lng, store, storeName, serviceable, deliveryCharge, freeDeliveryAbove, minOrder }
  const [locOpen, setLocOpen] = useState(false);

  /* ---------- cart ---------- */
  const [cart, setCart] = useState({ items: [], subtotal: 0 });
  const [unread, setUnread] = useState(0);

  const setLocation = useCallback((l) => { setLocationState(l); localStorage.setItem(LOC_KEY, JSON.stringify(l)); }, []);

  const loadCart = useCallback(async (logged) => {
    if (logged) {
      try { setCart(await get('/cart')); } catch { /* ignore */ }
    } else setCart(read(CART_KEY, { items: [], subtotal: 0 }));
  }, []);

  const loadUnread = useCallback(async () => {
    if (!tokens.get()) return setUnread(0);
    try { const r = await api('/notifications', { params: { limit: 30 } }); setUnread(r.data.filter((n) => !n.readAt).length); return r.data; } catch { return null; }
  }, []);

  const fetchVendor = useCallback(async (mobile) => {
    const r = await get('/me/vendor-status').catch(() => null);
    setVendor({ mobile, state: r?.state || null });
    // read by the script in layout.js, so a vendor never sees a shop page even while it loads
    if (r?.state) localStorage.setItem('so_vendor', '1');
    else if (r) localStorage.removeItem('so_vendor');
  }, []);

  // boot
  useEffect(() => {
    const l = read(LOC_KEY, null);
    if (l) setLocationState(l);
    else if (site.location?.enabled !== false) setTimeout(() => setLocOpen(true), 900);
    (async () => {
      if (tokens.get()) {
        try {
          const me = await get('/me');
          await fetchVendor(me.mobile); // known before anything renders, so vendors never see the shop
          setUser(me); await loadCart(true); loadUnread();
        } catch { tokens.clear(); localStorage.removeItem('so_vendor'); loadCart(false); }
      } else loadCart(false);
      setReady(true);
    })();
    const out = () => { localStorage.removeItem('so_vendor'); setUser(null); loadCart(false); };
    window.addEventListener('auth:logout', out);
    return () => window.removeEventListener('auth:logout', out);
  }, [loadCart, loadUnread, site.location?.enabled, fetchVendor]);

  useEffect(() => { if (user && vendor?.mobile !== user.mobile) fetchVendor(user.mobile); }, [user?.mobile]); // eslint-disable-line react-hooks/exhaustive-deps

  const unreadRef = useRef(0);
  useEffect(() => { unreadRef.current = unread; }, [unread]);

  // poll notifications
  useEffect(() => {
    if (!user) return undefined;
    const t = setInterval(async () => {
      const before = unreadRef.current;
      const list = await loadUnread();
      if (list && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
        const fresh = list.filter((n) => !n.readAt).length;
        if (fresh > before) new Notification(list[0].title, { body: list[0].body || '', icon: site.brand?.favicon || '/icon.svg' });
      }
    }, 45000);
    return () => clearInterval(t);
  }, [user, loadUnread, site.brand?.favicon]);
  // realtime: order status + support replies
  useEffect(() => {
    if (!user) { closeSocket(); return undefined; }
    const s = getSocket();
    if (!s) return undefined;
    const label = { accepted: 'confirmed', processing: 'being packed', ready: 'ready', out_for_delivery: 'out for delivery', delivered: 'delivered', cancelled: 'cancelled' };
    const onStatus = (p) => { if (p.status && label[p.status]) toast(`Your order is ${label[p.status]}`, { icon: '📦' }); loadUnread(); };
    const onTicket = () => { toast('Support replied to your ticket', { icon: '💬' }); loadUnread(); };
    s.on('order:status', onStatus); s.on('ticket:reply', onTicket);
    return () => { s.off('order:status', onStatus); s.off('ticket:reply', onTicket); };
  }, [user, loadUnread]);
  /* ---------- consent log (for admin Location Access) ---------- */
  const logConsent = useCallback(async (status, extra = {}, source = 'home') => {
    const body = { deviceId: deviceId(), status, source, platform: 'web', appVersion: 'web', osVersion: navigator.platform?.slice(0, 30), deviceModel: navigator.userAgent.slice(0, 60), ...extra };
    localStorage.setItem(CONSENT_KEY, JSON.stringify(body));
    api('/location-consent', { method: 'POST', body }).catch(() => {});
  }, []);

  /* ---------- auth actions ---------- */
  const requireLogin = useCallback((then) => {
    if (user) { then?.(); return true; }
    afterLogin.current = then || null;
    setAuthOpen(true);
    return false;
  }, [user]);

  const onLoggedIn = useCallback(async ({ user: u, accessToken, refreshToken }) => {
    tokens.set({ accessToken, refreshToken });
    await fetchVendor(u.mobile);
    setUser(u);
    setAuthOpen(false);
    // merge guest cart
    const guest = read(CART_KEY, { items: [] });
    for (const i of guest.items) {
      try { await put('/cart/items', { variant: i.variant, quantity: i.quantity, ...(location?.store && { store: location.store }) }); } catch { /* out of stock */ }
    }
    localStorage.removeItem(CART_KEY);
    await loadCart(true);
    loadUnread();
    // link location consent to the account
    const c = read(CONSENT_KEY, null);
    if (c) api('/location-consent', { method: 'POST', body: c }).catch(() => {});
    const fn = afterLogin.current; afterLogin.current = null; fn?.();
  }, [loadCart, loadUnread, location?.store, fetchVendor]);

  const logout = useCallback(async () => {
    try { await post('/auth/logout', {}); } catch { /* ignore */ }
    tokens.clear(); localStorage.removeItem('so_vendor'); setUser(null); setUnread(0); loadCart(false);
    toast.success('Logged out');
  }, [loadCart]);

  /* ---------- cart actions ---------- */
  const qtyOf = useCallback((variantId) => cart.items.find((i) => String(i.variant) === String(variantId))?.quantity || 0, [cart.items]);

  const setQty = useCallback(async (variant, quantity, snap) => {
    if (!location?.serviceable && !location?.store && site.location?.enabled !== false && !read(LOC_KEY, null)) { setLocOpen(true); }
    if (user) {
      try { setCart(await put('/cart/items', { variant: variant._id || variant, quantity, ...(location?.store && { store: location.store }) })); }
      catch (e) { toast.error(e.message); }
      return;
    }
    const id = String(variant._id || variant);
    setCart((c) => {
      let items = c.items.filter((i) => String(i.variant) !== id);
      if (quantity > 0) {
        const prev = c.items.find((i) => String(i.variant) === id);
        const base = prev || { variant: id, ...snap };
        const at = c.items.findIndex((i) => String(i.variant) === id);
        const line = { ...base, quantity, total: (base.price || 0) * quantity, available: true };
        items = at >= 0 ? c.items.map((i) => (String(i.variant) === id ? line : i)) : [...c.items, line];
      }
      const next = { items, subtotal: items.reduce((s, i) => s + i.total, 0) };
      localStorage.setItem(CART_KEY, JSON.stringify(next));
      return next;
    });
  }, [user, location, site.location?.enabled]);

  const clearCart = useCallback(async () => {
    if (user) { try { await api('/cart', { method: 'DELETE' }); } catch { /* ignore */ } }
    localStorage.removeItem(CART_KEY);
    setCart({ items: [], subtotal: 0 });
  }, [user]);

  const count = cart.items.reduce((s, i) => s + i.quantity, 0);

  const vendorState = user && vendor?.mobile === user.mobile ? vendor.state : user ? undefined : null; // undefined = still checking
  const isVendor = Boolean(vendorState);
  const ordersPath = isVendor ? '/vendor/orders' : '/orders';
  const supportPath = isVendor ? '/vendor/support' : '/account/support';
  const refreshVendor = useCallback(() => (user ? fetchVendor(user.mobile) : null), [user, fetchVendor]);

  const value = useMemo(() => ({
    site, user, setUser, ordersPath, supportPath, isVendor, vendorState, refreshVendor, ready, authOpen, setAuthOpen, requireLogin, onLoggedIn, logout,
    location, setLocation, locOpen, setLocOpen, logConsent,
    cart, count, qtyOf, setQty, clearCart, reloadCart: () => loadCart(Boolean(user)),
    unread, setUnread, loadUnread,
  }), [site, user, ordersPath, supportPath, isVendor, vendorState, refreshVendor, ready, authOpen, requireLogin, onLoggedIn, logout, location, setLocation, locOpen, logConsent, cart, count, qtyOf, setQty, clearCart, loadCart, unread, loadUnread]);

  return (
    <Ctx.Provider value={value}>
      {children}
      <Toaster position="top-center" toastOptions={{ style: { borderRadius: 14, fontSize: 14 } }} />
    </Ctx.Provider>
  );
}
