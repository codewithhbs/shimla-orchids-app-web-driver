'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  MapPin, ChevronDown, ChevronRight, Search, ShoppingBag, User, Bell, Menu, X, Phone, LogOut,
  Package, Home, LayoutGrid, Bike, Mail, Leaf, Apple, Carrot, Newspaper, CircleHelp, Zap,
} from 'lucide-react';
import { useApp } from '@/context/Providers';
import { rupees, telHref } from '@/lib/format';
import Logo from './Logo';

const ACCOUNT_LINKS = [
  ['/account', 'My profile', User],
  ['/orders', 'My orders', Package],
  ['/account/addresses', 'Addresses', MapPin],
  ['/account/notifications', 'Notifications', Bell],
  ['/account/support', 'Help & support', Phone],
];

function categoryIcon(name = '') {
  if (/veg/i.test(name)) return Carrot;
  if (/fruit/i.test(name)) return Apple;
  return Leaf;
}

function Count({ value, className = '' }) {
  if (!value) return null;
  return (
    <span className={`absolute flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-apple px-1 text-[10px] font-bold leading-none text-white ring-2 ring-white ${className}`}>
      {value > 9 ? '9+' : value}
    </span>
  );
}

function SearchBox({ className = '', onDone }) {
  const router = useRouter();
  const [q, setQ] = useState('');

  const submit = (e) => {
    e.preventDefault();
    router.push(`/products?q=${encodeURIComponent(q.trim())}`);
    onDone?.();
  };

  return (
    <form role="search" onSubmit={submit} className={`group flex h-11 min-w-0 items-center rounded-full border border-brand-700/15 bg-brand-50/60 pl-4 pr-1 transition focus-within:border-brand-600 focus-within:bg-white focus-within:ring-4 focus-within:ring-brand-100 lg:h-12 ${className}`}>
      <Search className="h-[18px] w-[18px] shrink-0 text-brand-700" />
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        aria-label="Search products"
        placeholder="Search apples, mangoes, tomatoes…"
        className="h-full w-full min-w-0 bg-transparent px-3 text-sm text-stone-800 outline-none placeholder:text-stone-400"
      />
      {q && (
        <button type="button" onClick={() => setQ('')} aria-label="Clear search" className="rounded-full p-1.5 text-stone-400 hover:text-stone-700">
          <X className="h-4 w-4" />
        </button>
      )}
      <button type="submit" aria-label="Search" className="flex h-9 shrink-0 items-center rounded-full bg-brand-700 px-3 text-sm font-semibold text-white transition hover:bg-brand-800 lg:h-10 lg:px-5">
        <Search className="h-4 w-4 lg:hidden" />
        <span className="hidden lg:inline">Search</span>
      </button>
    </form>
  );
}

export default function Header({ categories = [] }) {
  const { site, user, setAuthOpen, location, setLocOpen, count, cart, unread, logout } = useApp();
  const [menu, setMenu] = useState(false);
  const [acct, setAcct] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const acctRef = useRef(null);
  const path = usePathname();
  const a = site.announcement;
  const phone = site.contact?.phones?.[0];
  const email = site.contact?.supportEmail;

  useEffect(() => { setMenu(false); setAcct(false); }, [path]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') { setMenu(false); setAcct(false); } };
    const onDown = (e) => { if (!acctRef.current?.contains(e.target)) setAcct(false); };
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  useEffect(() => {
    if (!menu) return undefined;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previous; };
  }, [menu]);

  const nav = [
    { href: '/products', label: 'Shop all', icon: LayoutGrid },
    ...categories.slice(0, 5).map((c) => ({ href: `/products?category=${encodeURIComponent(c.slug)}`, label: c.name, icon: categoryIcon(c.name) })),
    // { href: '/blog', label: 'Blog', icon: Newspaper },
    // { href: '/delivery-partner', label: 'Become a partner', icon: Bike },
    { href: '/contact', label: 'Contact', icon: Mail },
  ];

  const drawer = [
    { href: '/', label: 'Home', icon: Home },
    ...nav,
    ...(user ? [{ href: '/orders', label: 'My orders', icon: Package }, { href: '/account', label: 'My account', icon: User }] : []),
    { href: '/faqs', label: 'FAQs', icon: CircleHelp },
  ];

  return (
    <>
      {a?.enabled && a.text && (
        <div className="bg-gradient-to-r from-brand-900 via-brand-800 to-brand-900 text-white">
          <div className="container-x flex h-9 items-center justify-center gap-4 text-xs font-medium md:justify-between">
            <p className="flex min-w-0 items-center gap-2">
              <Leaf className="h-3.5 w-3.5 shrink-0 text-lime-300" />
              {a.link ? <Link href={a.link} className="truncate hover:underline">{a.text}</Link> : <span className="truncate">{a.text}</span>}
            </p>
            <div className="hidden shrink-0 items-center gap-5 text-white/80 md:flex">
              {phone && <a href={telHref(phone)} className="flex items-center gap-1.5 hover:text-white"><Phone className="h-3.5 w-3.5" />{phone}</a>}
              {email && <a href={`mailto:${email}`} className="hidden items-center gap-1.5 hover:text-white lg:flex"><Mail className="h-3.5 w-3.5" />{email}</a>}
            </div>
          </div>
        </div>
      )}

      <header className={`sticky top-0 z-40 border-b bg-white/95 backdrop-blur transition-shadow ${scrolled ? 'border-transparent shadow-lg shadow-brand-900/10' : 'border-brand-700/10'}`}>
        <div className="container-x flex h-16 items-center gap-2 sm:gap-3 lg:h-20 lg:gap-5">
          <button type="button" className="-ml-2 shrink-0 rounded-xl p-2 text-brand-900 hover:bg-brand-50 lg:hidden" onClick={() => setMenu(true)} aria-label="Open menu" aria-expanded={menu}>
            <Menu className="h-6 w-6" />
          </button>

          <div className="shrink-0 [&_img]:h-10 [&_img]:w-auto lg:[&_img]:h-22">
            <Logo brand={site.brand} />
          </div>

          <button type="button" onClick={() => setLocOpen(true)} className="flex min-w-0 flex-1 items-center gap-2 rounded-2xl px-1 py-1.5 text-left transition hover:bg-brand-50 sm:max-w-[240px] sm:px-2 lg:w-[210px] lg:flex-none">
            <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-50 sm:flex">
              <MapPin className="h-5 w-5 text-apple" />
            </span>
            <span className="min-w-0">
              <span className="block text-[10px] font-bold uppercase tracking-wider text-brand-700">Deliver to</span>
              <span className="flex items-center gap-1 text-[13px] font-semibold text-stone-800 sm:text-sm">
                <span className="truncate">{location?.label || 'Select location'}</span>
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
              </span>
            </span>
          </button>

          <SearchBox className="hidden flex-1 lg:flex" />

          <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
            {user && (
              <Link href="/account/notifications" className="relative rounded-full p-2.5 text-brand-900 hover:bg-brand-50" aria-label="Notifications">
                <Bell className="h-5 w-5" />
                <Count value={unread} className="right-0 top-0" />
              </Link>
            )}

            {user ? (
              <div ref={acctRef} className="relative hidden sm:block">
                <button type="button" onClick={() => setAcct((v) => !v)} aria-expanded={acct} aria-label="Account menu" className="flex items-center gap-2 rounded-full py-1 pl-1 pr-2 hover:bg-brand-50">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-700 text-sm font-bold text-white">{(user.name || 'U')[0].toUpperCase()}</span>
                  <span className="hidden max-w-[100px] truncate text-sm font-semibold xl:block">{user.name || 'My account'}</span>
                  <ChevronDown className={`h-4 w-4 text-stone-400 transition-transform ${acct ? 'rotate-180' : ''}`} />
                </button>
                {acct && (
                  <div className="absolute right-0 top-14 w-60 overflow-hidden rounded-2xl border border-brand-700/10 bg-white py-2 shadow-2xl shadow-brand-900/15">
                    {ACCOUNT_LINKS.map(([href, label, I]) => (
                      <Link key={href} href={href} onClick={() => setAcct(false)} className="flex items-center gap-3 px-4 py-2.5 text-sm text-stone-700 hover:bg-brand-50 hover:text-brand-800">
                        <I className="h-4 w-4 text-brand-600" />{label}
                      </Link>
                    ))}
                    <button type="button" onClick={logout} className="mt-1 flex w-full items-center gap-3 border-t border-stone-100 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50">
                      <LogOut className="h-4 w-4" />Logout
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button type="button" onClick={() => setAuthOpen(true)} aria-label="Login or sign up" className="hidden h-11 items-center gap-2 rounded-full border border-brand-700/20 px-3 text-sm font-semibold text-brand-900 transition hover:border-brand-700 hover:bg-brand-50 sm:flex">
                <User className="h-5 w-5" />
                <span className="hidden xl:inline">Login / Sign up</span>
              </button>
            )}

            <Link href="/cart" aria-label="Cart" className="flex h-11 items-center gap-2.5 rounded-full bg-brand-700 px-3.5 text-white shadow-md shadow-brand-700/25 transition hover:bg-brand-800 active:scale-95 sm:px-5">
              <span className="relative">
                <ShoppingBag className="h-5 w-5" />
                <Count value={count} className="-right-2.5 -top-2.5" />
              </span>
              <span className="hidden text-sm font-bold sm:block">{count ? rupees(cart.subtotal) : 'Cart'}</span>
            </Link>
          </div>
        </div>

        <div className="container-x pb-3 lg:hidden">
          <SearchBox />
        </div>

        <nav aria-label="Main" className="hidden border-t border-brand-700/10 lg:block">
          <div className="container-x flex h-12 items-center gap-4">
            <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto">
              {nav.map(({ href, label, icon: I }) => (
                <Link key={href} href={href} aria-current={path === href ? 'page' : undefined} className={`flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-sm font-semibold transition ${path === href ? 'bg-brand-800 text-white' : 'text-stone-600 hover:bg-brand-50 hover:text-brand-800'}`}>
                  <I className="h-4 w-4" />{label}
                </Link>
              ))}
            </div>
            <span className="hidden shrink-0 items-center gap-1.5 rounded-full bg-lime-100 px-3 py-1.5 text-xs font-bold text-brand-900 xl:flex">
              <Zap className="h-3.5 w-3.5 fill-current" />Fast delivery in minutes
            </span>
          </div>
        </nav>
      </header>

      <div className={`fixed inset-0 z-50 lg:hidden ${menu ? 'visible' : 'invisible'} transition-all duration-300`}>
        <div className={`absolute inset-0 bg-black/50 transition-opacity duration-300 ${menu ? 'opacity-100' : 'opacity-0'}`} onClick={() => setMenu(false)} />
        <aside className={`relative flex h-full w-[84%] max-w-sm flex-col bg-white shadow-2xl transition-transform duration-300 ${menu ? 'translate-x-0' : '-translate-x-full'}`}>
          <div className="flex items-center justify-between border-b border-brand-700/10 px-5 py-4">
            <div className="[&_img]:h-11 [&_img]:w-auto" onClick={() => setMenu(false)}><Logo brand={site.brand} /></div>
            <button type="button" onClick={() => setMenu(false)} aria-label="Close menu" className="rounded-full p-2 hover:bg-stone-100"><X className="h-5 w-5" /></button>
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain p-4">
            <div className="mb-4 rounded-2xl bg-gradient-to-br from-brand-800 to-brand-700 p-4 text-white">
              <p className="font-bold">{user ? user.name || 'Hello!' : 'Welcome!'}</p>
              <p className="text-sm text-white/75">{user ? `+91 ${user.mobile}` : 'Fresh groceries at your doorstep'}</p>
              {!user && (
                <button type="button" onClick={() => { setMenu(false); setAuthOpen(true); }} className="mt-3 w-full rounded-full bg-white py-2.5 text-sm font-bold text-brand-800">Login / Sign up</button>
              )}
            </div>

            {drawer.map(({ href, label, icon: I }) => (
              <Link key={href} href={href} onClick={() => setMenu(false)} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-[15px] font-semibold ${path === href ? 'bg-brand-50 text-brand-800' : 'text-stone-700 hover:bg-stone-50'}`}>
                <I className="h-5 w-5 text-brand-700" />
                <span className="flex-1">{label}</span>
                <ChevronRight className="h-4 w-4 text-stone-300" />
              </Link>
            ))}

            {user && (
              <button type="button" onClick={() => { setMenu(false); logout(); }} className="mt-2 flex w-full items-center gap-3 rounded-xl px-3 py-3 font-semibold text-red-600 hover:bg-red-50">
                <LogOut className="h-5 w-5" />Logout
              </button>
            )}
          </div>

          {phone && (
            <a href={telHref(phone)} className="flex items-center justify-center gap-2 border-t border-brand-700/10 py-4 text-sm font-bold text-brand-800">
              <Phone className="h-4 w-4" />{phone}
            </a>
          )}
        </aside>
      </div>
    </>
  );
}

export function MobileTabBar() {
  const { count, user, setAuthOpen } = useApp();
  const path = usePathname();
  const items = [['/', 'Home', Home], ['/products', 'Shop', LayoutGrid], ['/cart', 'Cart', ShoppingBag], ['/orders', 'Orders', Package], ['/account', 'Account', User]];

  if (path.startsWith('/checkout')) return null;

  return (
    <nav aria-label="Bottom" className="fixed inset-x-0 bottom-0 z-40 border-t border-brand-700/10 bg-white pb-[env(safe-area-inset-bottom)] shadow-[0_-6px_20px_rgba(16,47,29,0.08)] sm:hidden">
      <div className="grid grid-cols-5">
        {items.map(([href, label, I]) => {
          const active = href === '/' ? path === '/' : path.startsWith(href);
          const isCart = href === '/cart';
          const needsLogin = (href === '/orders' || href === '/account') && !user;
          const inner = (
            <span className={`flex h-14 flex-col items-center justify-end gap-0.5 pb-1.5 text-[11px] font-semibold ${active ? 'text-brand-700' : 'text-stone-500'}`}>
              {isCart ? (
                <span className="relative -mt-6 flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-700 text-white shadow-lg ring-4 ring-white">
                  <I className="h-5 w-5" />
                  <Count value={count} className="-right-0.5 -top-0.5" />
                </span>
              ) : (
                <span className={`flex h-7 w-12 items-center justify-center rounded-full ${active ? 'bg-brand-100' : ''}`}><I className="h-5 w-5" /></span>
              )}
              {label}
            </span>
          );
          return needsLogin
            ? <button type="button" key={href} onClick={() => setAuthOpen(true)}>{inner}</button>
            : <Link key={href} href={href}>{inner}</Link>;
        })}
      </div>
    </nav>
  );
}

export function PartnerIcon() { return <Bike className="h-5 w-5" />; }