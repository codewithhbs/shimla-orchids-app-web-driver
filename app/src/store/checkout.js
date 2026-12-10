import { create } from 'zustand';

// In-progress checkout choices (address → slot → summary → payment). Not persisted on purpose:
// prices, slots and coupons must be re-validated by the server each time.
export const useCheckout = create((set) => ({
  address: null, // full address doc
  slot: null, // slot doc or null = fast delivery
  coupon: null, // code string
  set: (patch) => set(patch),
  reset: () => set({ slot: null, coupon: null }),
}));
