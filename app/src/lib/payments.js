import { post } from '../api/client';
import { openRazorpay } from './razorpay';

// Razorpay checkout → server signature verification. Used by checkout and "Pay now" on pending orders.
export async function payOnline(order, payment, method, user, mutate) {
  const res = await openRazorpay(payment, { user, method });
  await post('/payments/verify', res);
  mutate?.((k) => String(Array.isArray(k) ? k[0] : k).includes('/orders'));
  return order;
}
