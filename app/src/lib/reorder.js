import { router } from 'expo-router';
import { useCart } from '../store/cart';
import { haptic } from './haptics';
import { toast } from '../components/Toast';

// Adds every item of a past order back to the cart (server re-checks stock & current price).
export function reorder(order) {
  const set = useCart.getState().setQty;
  order.items.forEach((i) => set(i.variant, i.quantity, { name: i.name, label: i.label, image: i.image, price: i.price, mrp: i.price }));
  haptic.success();
  toast('Items added to cart', 'success');
  setTimeout(() => router.push('/cart'), 350);
}
