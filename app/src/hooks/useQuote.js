import { useEffect, useRef, useState } from 'react';
import { post, errMsg } from '../api/client';
import { useCart } from '../store/cart';
import { useCheckout } from '../store/checkout';
import { toast } from '../components/Toast';

// Server-side price quote (coupon, delivery charge, tax, total) for the selected address.
// Re-runs when cart contents, address or coupon change, but waits until pending cart writes finish.
export function useQuote(addressId) {
  const coupon = useCheckout((s) => s.coupon);
  const pending = useCart((s) => s.pending);
  const sig = useCart((s) => JSON.stringify(s.qty));
  const [state, setState] = useState({ quote: null, loading: false, error: null });
  const seq = useRef(0);

  useEffect(() => {
    if (!addressId || pending > 0 || sig === '{}') return undefined;
    const id = ++seq.current;
    setState((s) => ({ ...s, loading: true }));
    const t = setTimeout(async () => {
      try {
        const quote = await post('/checkout/quote', { address: addressId, ...(coupon && { coupon }) });
        if (id === seq.current) setState({ quote, loading: false, error: null });
      } catch (e) {
        if (id !== seq.current) return;
        const msg = errMsg(e);
        // An invalid coupon shouldn't block checkout: drop it and quote again without it
        if (coupon && /coupon/i.test(msg)) { toast(msg, 'error'); useCheckout.getState().set({ coupon: null }); return; }
        setState({ quote: null, loading: false, error: msg });
      }
    }, 250);
    return () => clearTimeout(t);
  }, [addressId, coupon, pending, sig]);
  return state;
}
