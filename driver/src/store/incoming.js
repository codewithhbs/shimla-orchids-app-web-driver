// Deliveries waiting for the rider's Accept / Deny. Server state is the source of truth: the queue is
// rebuilt from GET /deliveries on launch/foreground, and grows from socket `delivery:assigned` or a push.
import { create } from 'zustand';
import { get as apiGet } from '../api/client';
import { setActiveOrder } from '../lib/tracking';

export const useIncoming = create((set, getState) => ({
  queue: [],
  async refresh() {
    try {
      const { data } = await apiGet('/deliveries', { limit: 50 });
      set({ queue: (data || []).filter((d) => d.status === 'assigned') });
      // The order in hand is the one whose customer sees our live location
      const live = (data || []).find((d) => ['picked_up', 'arrived'].includes(d.status)) || (data || []).find((d) => d.status === 'accepted');
      setActiveOrder(live?.order?._id || null);
    } catch { /* offline */ }
  },
  async add(id) {
    if (!id || getState().queue.some((d) => d._id === id)) return;
    try {
      const { data } = await apiGet(`/deliveries/${id}`);
      if (data?.status === 'assigned' && !getState().queue.some((d) => d._id === id)) set({ queue: [...getState().queue, data] });
    } catch { getState().refresh(); }
  },
  remove(id) { set({ queue: getState().queue.filter((d) => d._id !== id && String(d.order?._id || d.order) !== id) }); },
}));
