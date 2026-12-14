'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { User, Package, Wallet, MapPin, Bell, Headphones, LogOut } from 'lucide-react';
import { useApp } from '@/context/Providers';
import RequireLogin from '@/components/RequireLogin';

const NAV = [
  { href: '/account', label: 'Profile', icon: User },
  { href: '/orders', label: 'My orders', icon: Package },
  { href: '/account/wallet', label: 'Wallet', icon: Wallet },
  { href: '/account/addresses', label: 'Addresses', icon: MapPin },
  { href: '/account/notifications', label: 'Notifications', icon: Bell },
  { href: '/account/support', label: 'Help & support', icon: Headphones },
];

export default function AccountShell({ children }) {
  const path = usePathname();
  const { user, logout, unread, isVendor } = useApp();
  return (
    <div className="container-x py-8">
      <RequireLogin title="Log in to your account">
        {isVendor ? children : (
        <div className="grid gap-6 lg:grid-cols-[260px_1fr]">
          <aside className="lg:sticky lg:top-32 lg:self-start">
            <div className="card mb-3 hidden p-5 lg:block"><p className="text-lg font-bold">{user?.name || 'Hello!'}</p><p className="text-sm text-stone-500">+91 {user?.mobile}</p></div>
            <nav className="no-scrollbar card flex gap-1 overflow-x-auto p-2 lg:flex-col">
              {NAV.map(({ href, label, icon: I }) => (
                <Link key={href} href={href} className={`flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold ${path === href ? 'bg-brand-50 text-brand-800' : 'text-stone-600 hover:bg-stone-50'}`}>
                  <I className="h-4 w-4" />{label}{href.endsWith('notifications') && unread > 0 && <span className="ml-auto rounded-full bg-red-500 px-1.5 text-[11px] text-white">{unread}</span>}
                </Link>))}
              <button onClick={logout} className="flex shrink-0 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"><LogOut className="h-4 w-4" />Logout</button>
            </nav>
          </aside>
          <div className="min-w-0">{children}</div>
        </div>
        )}
      </RequireLogin>
    </div>
  );
}
