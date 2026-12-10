// Razorpay native checkout (UPI intent apps, cards, netbanking, wallets).
// Resolves with the signed payment response, rejects with { cancelled: true } when the user backs out.
import RazorpayCheckout from 'react-native-razorpay';
import { colors } from '../theme';

export async function openRazorpay(p, { user, method } = {}) {
  const options = {
    key: p.key,
    order_id: p.razorpayOrderId,
    amount: p.amount,
    currency: p.currency || 'INR',
    name: p.name || 'Shimla Orchards',
    theme: { color: p.color || colors.primary },
    prefill: { contact: user?.mobile ? `+91${user.mobile}` : undefined, email: user?.email || undefined, name: user?.name || undefined, ...(method && { method }) },
    retry: { enabled: true, max_count: 2 },
  };
  try {
    return await RazorpayCheckout.open(options);
  } catch (e) {
    // code 0 / 2 = closed by user (varies by platform); description carries the gateway error otherwise
    const cancelled = e?.code === 0 || e?.code === 2 || /cancel/i.test(e?.description || '');
    const err = new Error(cancelled ? 'Payment cancelled' : (safeDesc(e) || 'Payment failed'));
    err.cancelled = cancelled;
    throw err;
  }
}
function safeDesc(e) {
  try { const d = typeof e?.description === 'string' ? JSON.parse(e.description) : e?.description; return d?.error?.description || d?.description; } catch { return e?.description; }
}
