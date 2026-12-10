import Link from 'next/link';
import { img } from '@/lib/format';

export default function Logo({ brand, dark = false, className = '' }) {
  const src = img(dark ? brand.logoDark || brand.logo : brand.logo);
  return (
    <Link href="/" className={`flex shrink-0 items-center gap-2 ${className}`} aria-label={brand.name}>
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt={brand.name} className="h-10 w-auto max-w-[180px] object-contain" />
      ) : (
        <>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-brand-700 text-xl">🍎</span>
          <span className="leading-tight">
            <span className={`block text-base font-extrabold tracking-tight ${dark ? 'text-white' : 'text-brand-800'}`}>{brand.name}</span>
            <span className={`block text-[10px] font-semibold uppercase tracking-[0.18em] ${dark ? 'text-brand-200' : 'text-apple'}`}>{brand.tagline?.slice(0, 26)}</span>
          </span>
        </>
      )}
    </Link>
  );
}
