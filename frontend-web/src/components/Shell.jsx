'use client';
import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Headphones, LogOut, ShoppingBag, Store } from 'lucide-react';
import { useApp } from '@/context/Providers';
import Logo from './Logo';
import { PageSpinner } from './ui';

// The vendor portal (/vendor/...) is a separate site from the shop. Vendor accounts stay inside it (plus policy pages)
const isPortal = (path) => path === '/vendor' || path.startsWith('/vendor/');

// Shop links that vendors may still open, for example from a notification
function portalPath(path, query) {
  const order = path.match(/^\/orders\/([^/]+)/);
  if (order) return `/vendor/orders/${order[1]}${query}`;
  return path === '/account/support' ? `/vendor/support${query}` : '/vendor';
}

export default function Shell({ header, footer, children }) {
  const { user, isVendor, site, logout } = useApp();
  const path = usePathname();
  const router = useRouter();
  const blocked = isVendor && !isPortal(path) && !path.startsWith('/p/');

  useEffect(() => { if (blocked) router.replace(portalPath(path, window.location.search)); }, [blocked, path, router]);

  if (!isVendor && !isPortal(path)) return <>{header}<main className="flex-1">{children}</main>{footer}</>;

  const link = 'flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-bold text-stone-700 hover:bg-stone-50';
  return (
    <>
      <header className="sticky top-0 z-40 border-b border-stone-100 bg-white">
        <div className="container-x flex h-16 items-center justify-between gap-2">
          <div className="min-w-0"><Logo brand={site.brand} /></div>
          <nav className="flex items-center">
            {isVendor ? <>
              <Link href="/vendor" className={link}><Store className="h-4 w-4" /><span className="hidden sm:inline">Portal</span></Link>
              <Link href="/vendor/support" className={link}><Headphones className="h-4 w-4" /><span className="hidden sm:inline">Support</span></Link>
            </> : <Link href="/" className={link}><ShoppingBag className="h-4 w-4" />Shop</Link>}
            {user && <button onClick={logout} className={`${link} !text-red-600`}><LogOut className="h-4 w-4" /><span className="hidden sm:inline">Logout</span></button>}
          </nav>
        </div>
      </header>
      <main className="flex-1">{blocked ? <PageSpinner /> : children}</main>
    </>
  );
}
