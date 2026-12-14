'use client';
import { loadScript } from '@/lib/api';

export const CARD = 'rounded-2xl border border-stone-100 bg-white p-4';
export const FIELD = 'w-full rounded-xl border border-stone-200 bg-white p-3 text-sm outline-none focus:border-green-600';
export const BTN = 'flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-5 text-sm font-bold text-white hover:bg-green-500 disabled:bg-stone-200 disabled:text-stone-400';

// Resolves when the Razorpay window is closed or the payment is verified
export async function payWithRazorpay(payment, { user, site, description, verify }) {
  await loadScript('https://checkout.razorpay.com/v1/checkout.js');
  return new Promise((resolve, reject) => {
    new window.Razorpay({
      key: payment.key, amount: payment.amount, currency: payment.currency, name: payment.name || site.brand?.name,
      description, order_id: payment.razorpayOrderId,
      prefill: { name: user?.name, email: user?.email, contact: user?.mobile }, theme: { color: payment.color || '#16a34a' },
      handler: (r) => verify(r).then(() => resolve(true), reject),
      modal: { ondismiss: () => resolve(false) },
    }).open();
  });
}
