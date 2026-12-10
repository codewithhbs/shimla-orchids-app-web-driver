import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { zustandStorage } from '../lib/storage';

// The delivery location chosen on "Select Location". It decides which store's stock & prices the
// catalog shows (`?store=`), so every catalog request reads `storeId` from here.
export const useLocation = create(persist((set) => ({
  place: null, // { lat, lng, label, address, area, city, pincode, state }
  storeId: null,
  storeName: null,
  serviceable: null,
  deliveryCharge: 0,
  freeDeliveryAbove: 0,
  minOrder: 0,
  setFromLocate: (r, extra = {}) => set({
    place: {
      lat: r.lat, lng: r.lng,
      label: extra.label || r.address?.area || r.address?.city || 'Current location',
      address: extra.address || r.address?.address || '',
      area: r.address?.area, city: r.address?.city, pincode: r.address?.pincode, state: r.address?.state,
    },
    serviceable: r.serviceable,
    storeId: r.store?.id || null,
    storeName: r.store?.name || null,
    deliveryCharge: r.deliveryCharge || 0,
    freeDeliveryAbove: r.freeDeliveryAbove || 0,
    minOrder: r.minOrder || 0,
  }),
}), { name: 'location', storage: createJSONStorage(() => zustandStorage) }));

// Params for catalog endpoints; falls back to the server's default store when none is set.
export const storeParams = () => {
  const id = useLocation.getState().storeId;
  return id ? { store: id } : {};
};
