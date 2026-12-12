export const rupees = (paise = 0) => `₹${(Number(paise || 0) / 100).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '');
export const date = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { dateStyle: 'medium' }) : '');
export const ago = (d) => {
  const s = Math.round((Date.now() - new Date(d)) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return date(d);
};
export const off = (mrp, price) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);
export const img = (src) => (src && /^(https?:|data:|blob:|\/)/.test(src) ? src : '');
export const telHref = (p) => `tel:${String(p || '').replace(/[^\d+]/g, '')}`;
export const slotLabel = (s) => (s ? `${new Date(`${s.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${s.start}–${s.end}` : '');
export const STATUS_LABEL = {
  pending_payment: 'Awaiting payment', placed: 'Order placed', accepted: 'Confirmed', processing: 'Packing', ready: 'Ready to ship',
  out_for_delivery: 'Out for delivery', delivered: 'Delivered', completed: 'Completed', cancelled: 'Cancelled', payment_failed: 'Payment failed',
};

export const badgeColor = (b) => ({ 'new arrival': 'bg-blue-600', imported: 'bg-violet-600', 'best seller': 'bg-amber-600', 'limited stock': 'bg-red-600' }[b.toLowerCase()] || 'bg-green-700');
