import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import {
  LayoutDashboard, ShoppingBag, PlusCircle, FolderTree, Apple, Boxes, Store, MapPinned, Clock, Handshake, Factory, ClipboardList, Wallet,
  Users, Truck, UserCog, ShieldCheck, CreditCard, Undo2, TicketPercent, Image, Megaphone, ShoppingCart, DatabaseZap, LifeBuoy, Star, FileText, Newspaper, Tags,
  HelpCircle, Menu as MenuIcon, Search, Shuffle, Settings as Cog, ImagePlus, History, BarChart3, Smartphone, MapPin, Map, LogOut, Menu, X, Bell,
  Globe, PlugZap, Bike, Inbox, Rocket, Wrench,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { API_URL, store, get } from '../api/client.js';
import { rupees } from '../lib/format.js';
import Logo from './Logo.jsx';

const NAV = [
  { group: 'Overview', items: [
    { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
    { to: '/reports', label: 'Reports', icon: BarChart3, perm: ['dashboard.read', 'inventory.read', 'payments.read'] },
  ] },
  { group: 'Orders', items: [
    { to: '/orders', label: 'All Orders', icon: ShoppingBag, perm: 'orders.read', end: true, badge: 'orders' },
    { to: '/orders/new', label: 'Create Order', icon: PlusCircle, perm: 'orders.write' },
  ] },
  { group: 'Catalog', items: [
    { to: '/catalog/categories', label: 'Categories', icon: FolderTree, perm: 'catalog.read' },
    { to: '/catalog/products', label: 'Products', icon: Apple, perm: 'catalog.read' },
    { to: '/inventory', label: 'Inventory', icon: Boxes, perm: 'inventory.read' },
  ] },
  { group: 'Stores & Delivery', items: [
    { to: '/stores', label: 'Stores', icon: Store, perm: 'stores.read' },
    { to: '/service-areas', label: 'Service Areas', icon: MapPinned, perm: 'stores.read' },
    { to: '/delivery-slots', label: 'Delivery Slots', icon: Clock, perm: 'stores.read' },
  ] },
  { group: 'Procurement', items: [
    { to: '/vendors', label: 'Vendors', icon: Handshake, perm: 'vendors.read' },
    { to: '/suppliers', label: 'Suppliers', icon: Factory, perm: 'suppliers.read' },
    { to: '/purchase-orders', label: 'Purchase Orders', icon: ClipboardList, perm: 'purchases.read' },
    { to: '/supplier-payments', label: 'Supplier Payments', icon: Wallet, perm: 'payments.read' },
  ] },
  { group: 'People', items: [
    { to: '/customers', label: 'Customers', icon: Users, perm: 'customers.read' },
    { to: '/drivers', label: 'Delivery Partners', icon: Truck, perm: 'drivers.read', end: true },
    { to: '/partner-applications', label: 'Partner Applications', icon: Bike, perm: 'support.read' },
    { to: '/staff', label: 'Staff', icon: UserCog, perm: '*' },
    { to: '/roles', label: 'Roles & Permissions', icon: ShieldCheck, perm: '*' },
  ] },
  { group: 'Finance', items: [
    { to: '/payments', label: 'Payments', icon: CreditCard, perm: 'payments.read' },
    { to: '/refunds', label: 'Refunds', icon: Undo2, perm: 'payments.read' },
  ] },
  { group: 'Marketing', items: [
    { to: '/coupons', label: 'Coupons', icon: TicketPercent, perm: 'marketing.read' },
    { to: '/banners', label: 'Banners', icon: Image, perm: 'marketing.read' },
    { to: '/broadcast', label: 'Push Broadcast', icon: Megaphone, perm: 'marketing.write' },
    { to: '/cart-reminders', label: 'Cart Reminders', icon: ShoppingCart, perm: 'marketing.read' },
  ] },
  { group: 'Support', items: [
    { to: '/tickets', label: 'Tickets', icon: LifeBuoy, perm: 'support.read' },
    { to: '/reviews', label: 'Reviews', icon: Star, perm: 'support.read' },
    { to: '/enquiries', label: 'Contact Enquiries', icon: Inbox, perm: 'support.read' },
  ] },
  { group: 'Mobile Apps', items: [
    { to: '/onboarding', label: 'Onboarding Screens', icon: Smartphone, perm: 'cms.read' },
    { to: '/location-access', label: 'Location Access', icon: MapPin, perm: 'customers.read' },
    { to: '/app-updates', label: 'App Updates (OTA)', icon: Rocket, perm: 'settings.write' },
    { to: '/maintenance', label: 'Maintenance Mode', icon: Wrench, perm: 'settings.write' },
    { to: '/system-health', label: 'Cache & Jobs', icon: DatabaseZap, perm: 'settings.read' },
  ] },
  { group: 'Website CMS', items: [


    { to: '/website', label: 'Website Content', icon: Globe, perm: 'cms.read' },
    { to: '/cms/pages', label: 'Pages', icon: FileText, perm: 'cms.read' },
    { to: '/cms/blogs', label: 'Blog Posts', icon: Newspaper, perm: 'cms.read' },
    { to: '/cms/hero-banners', label: 'Hero Banners', icon: Image, perm: 'cms.read' },
    { to: '/cms/blog-categories', label: 'Blog Categories', icon: Tags, perm: 'cms.read' },
    { to: '/cms/faqs', label: 'FAQs', icon: HelpCircle, perm: 'cms.read' },
    { to: '/cms/menus', label: 'Menus', icon: MenuIcon, perm: 'cms.read' },
    { to: '/cms/seo', label: 'SEO Meta', icon: Search, perm: 'cms.read' },
    { to: '/cms/redirects', label: 'Redirects', icon: Shuffle, perm: 'cms.read' },
  ] },
  { group: 'System', items: [
    { to: '/settings', label: 'Settings', icon: Cog, perm: 'settings.read', end: true },
    { to: '/settings/google-maps', label: 'Google Maps', icon: Map, perm: 'settings.read' },
    { to: '/integrations', label: 'Integrations / API Keys', icon: PlugZap, perm: 'settings.write' },
    { to: '/media', label: 'Media Library', icon: ImagePlus, perm: 'media.read' },
    { to: '/audit-logs', label: 'Audit Logs', icon: History, perm: '*' },
  ] },
];

const allowed = (can, perm) => !perm || (Array.isArray(perm) ? perm.some(can) : can(perm));

function beep() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.18].forEach((t) => {
      const o = ctx.createOscillator(); const g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      g.gain.setValueAtTime(0.2, ctx.currentTime + t); g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + t + 0.15);
      o.start(ctx.currentTime + t); o.stop(ctx.currentTime + t + 0.16);
    });
  } catch { /* audio blocked */ }
}

export default function Layout() {
  const { user, logout, can } = useAuth();
  const [open, setOpen] = useState(false);
  const [newOrders, setNewOrders] = useState(0);
  const [unread, setUnread] = useState(0);
  const { pathname } = useLocation();
  const nav = useNavigate();
  const navRef = useRef(nav);
  navRef.current = nav;
  const flat = NAV.flatMap((g) => g.items);
  const current = [...flat].sort((a, b) => b.to.length - a.to.length).find((i) => (i.end ? pathname === i.to : pathname.startsWith(i.to)));

  // live orders
  useEffect(() => {
    if (!can('orders.read')) return undefined;
    const socket = io(new URL(API_URL).origin, { auth: (cb) => cb({ token: store.get()?.accessToken }), transports: ['websocket', 'polling'] });
    socket.on('order:new', (o) => {
      beep();
      setNewOrders((n) => n + 1);
      window.dispatchEvent(new Event('order:new'));
      toast((t) => (
        <button className="text-left" onClick={() => { toast.dismiss(t.id); navRef.current(`/orders/${o.id}`); }}>
          <p className="font-semibold">🛒 New order {o.number}</p><p className="text-sm text-stone-500">{rupees(o.total)} · tap to open</p>
        </button>
      ), { duration: 10000 });
    });
    socket.on('enquiry:new', (q) => { beep(); toast(`${q.type === 'partner' ? '🛵 New partner application' : '✉️ New enquiry'} – ${q.name}`, { duration: 8000 }); });
    return () => socket.disconnect();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?._id]);

  useEffect(() => { if (pathname.startsWith('/orders')) setNewOrders(0); }, [pathname]);

  // unread notifications
  useEffect(() => {
    const load = () => get('/notifications', { limit: 50 }).then((r) => setUnread((r.data || []).filter((n) => !n.readAt).length)).catch(() => {});
    load();
    const t = setInterval(load, 60000);
    window.addEventListener('notifications:read', load);
    window.addEventListener('order:new', load);
    return () => { clearInterval(t); window.removeEventListener('notifications:read', load); window.removeEventListener('order:new', load); };
  }, []);

  const sidebar = (
    <aside className="flex h-full w-64 flex-col border-r border-stone-200 bg-white">
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-stone-100 px-5"><Logo small /><button className="lg:hidden" onClick={() => setOpen(false)}><X className="h-5 w-5" /></button></div>
      <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
        {NAV.map((g) => {
          const items = g.items.filter((i) => allowed(can, i.perm));
          if (!items.length) return null;
          return (
            <div key={g.group}>
              <p className="mb-1.5 px-3 text-[11px] font-bold uppercase tracking-wider text-stone-400">{g.group}</p>
              {items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink key={to} to={to} end={end} onClick={() => setOpen(false)}
                  className={({ isActive }) => `mb-0.5 flex items-center gap-3 rounded-xl px-3 py-2 text-sm font-medium transition ${isActive ? 'bg-brand-700 text-white shadow-sm' : 'text-stone-600 hover:bg-brand-50 hover:text-brand-800'}`}>
                  <Icon className="h-[18px] w-[18px] shrink-0" /><span className="flex-1 truncate">{label}</span>
                  {badge === 'orders' && newOrders > 0 && <span className="rounded-full bg-apple px-2 py-0.5 text-[10px] font-bold text-white">{newOrders}</span>}
                </NavLink>
              ))}
            </div>
          );
        })}
      </nav>
      <div className="border-t border-stone-100 p-3">
        <div className="flex items-center gap-3 rounded-xl px-3 py-2">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800">{(user?.name || 'A')[0]}</div>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{user?.name || 'Admin'}</p><p className="truncate text-xs text-stone-500">{user?.role?.name} · {user?.mobile}</p></div>
          <button title="Logout" onClick={logout} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"><LogOut className="h-4 w-4" /></button>
        </div>
      </div>
    </aside>
  );

  return (
    <div className="flex h-screen overflow-hidden bg-white">
      <div className="hidden lg:block">{sidebar}</div>
      {open && <div className="fixed inset-0 z-40 flex bg-black/30 lg:hidden" onClick={() => setOpen(false)}><div onClick={(e) => e.stopPropagation()}>{sidebar}</div></div>}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center gap-3 border-b border-stone-200 bg-white px-4 lg:px-8">
          <button className="rounded-lg p-2 hover:bg-stone-100 lg:hidden" onClick={() => setOpen(true)}><Menu className="h-5 w-5" /></button>
          <p className="flex-1 text-sm font-medium text-stone-500">{current?.label || 'Admin'}</p>
          {can('orders.read') && newOrders > 0 && <Link to="/orders?unseen=true" className="hidden rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-800 sm:block">{newOrders} new order{newOrders > 1 ? 's' : ''}</Link>}
          <Link to="/notifications" className="relative rounded-lg p-2 text-stone-500 hover:bg-stone-100">
            <Bell className="h-5 w-5" />{unread > 0 && <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-apple px-1 text-[10px] font-bold text-white">{unread > 9 ? '9+' : unread}</span>}
          </Link>
        </header>
        <main className="flex-1 overflow-y-auto bg-white px-4 py-6 lg:px-8"><div className="mx-auto max-w-7xl"><Outlet /></div></main>
      </div>
    </div>
  );
}
