'use client';
import { useEffect } from 'react';
import { X, Loader2, Inbox } from 'lucide-react';
import {
  Users, Apple, Truck, Star, Leaf, Shield, Wallet, Clock, MapPin, Heart, Award, Package, Smile, Phone, Gift, Zap,
} from 'lucide-react';

const ICONS = { users: Users, apple: Apple, truck: Truck, star: Star, leaf: Leaf, shield: Shield, wallet: Wallet, clock: Clock, mappin: MapPin, heart: Heart, award: Award, package: Package, smile: Smile, phone: Phone, gift: Gift, zap: Zap };
export const Icon = ({ name, className = 'h-6 w-6' }) => { const C = ICONS[name] || Leaf; return <C className={className} />; };

export const Spinner = ({ className = 'h-5 w-5' }) => <Loader2 className={`animate-spin ${className}`} />;
export const PageSpinner = () => <div className="flex min-h-[40vh] items-center justify-center"><Spinner className="h-8 w-8 text-brand-600" /></div>;

export function Modal({ open, onClose, title, children, size = 'max-w-md', hideClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const esc = (e) => e.key === 'Escape' && !hideClose && onClose?.();
    document.addEventListener('keydown', esc);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', esc); document.body.style.overflow = ''; };
  }, [open, onClose, hideClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-end justify-center bg-black/40 backdrop-blur-[2px] sm:items-center sm:p-4" onClick={() => !hideClose && onClose?.()}>
      <div className={`max-h-[92vh] w-full ${size} overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl`} onClick={(e) => e.stopPropagation()}>
        {(title || !hideClose) && (
          <div className="sticky top-0 z-10 flex items-center justify-between bg-white px-6 pt-5 pb-2">
            <h3 className="text-lg font-bold text-stone-900">{title}</h3>
            {!hideClose && <button onClick={onClose} className="rounded-full p-2 text-stone-400 hover:bg-stone-100" aria-label="Close"><X className="h-5 w-5" /></button>}
          </div>
        )}
        <div className="px-6 pb-6">{children}</div>
      </div>
    </div>
  );
}

export const Empty = ({ icon: I = Inbox, title, text, children }) => (
  <div className="flex flex-col items-center justify-center gap-3 py-16 text-center">
    <div className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-50 text-brand-600"><I className="h-8 w-8" /></div>
    <p className="text-lg font-semibold text-stone-800">{title}</p>
    {text && <p className="max-w-sm text-sm text-stone-500">{text}</p>}
    {children}
  </div>
);

export const Field = ({ label, error, children, className = '' }) => (
  <div className={className}>{label && <label className="label">{label}</label>}{children}{error && <p className="mt-1 text-xs text-red-600">{error}</p>}</div>
);
