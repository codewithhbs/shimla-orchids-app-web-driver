// Money is stored in paise on the server.
export const rupees = (paise, { decimals = false } = {}) => {
  const v = (Number(paise) || 0) / 100;
  return `₹${v.toLocaleString('en-IN', { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: decimals || v % 1 ? 2 : 0 })}`;
};
export const offPercent = (mrp, price) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

// Order number → "#1234" (last 4 characters only). Use this everywhere an order id is shown.
export const shortId = (n) => {
  const s = String(n ?? '').replace(/^#/, '').trim();
  return s ? `#${s.slice(-4)}` : '';
};

const pad = (n) => String(n).padStart(2, '0');
export const time12 = (hhmm) => {
  if (!hhmm) return '';
  const [h, m] = String(hhmm).split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${pad(m)} ${h >= 12 ? 'PM' : 'AM'}`;
};
export const dateShort = (d) => (d ? new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
export const dateTime = (d) => (d ? new Date(d).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: 'numeric', minute: '2-digit' }) : '');
export const timeOnly = (d) => (d ? new Date(d).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : '');
export function ago(d) {
  const s = Math.max(1, Math.round((Date.now() - new Date(d)) / 1000));
  if (s < 60) return 'Just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} hr ago`;
  if (s < 172800) return 'Yesterday';
  return dateShort(d);
}
export const STATUS_LABEL = {
  pending_payment: 'Awaiting payment', placed: 'Order placed', accepted: 'Confirmed', processing: 'Packing',
  ready: 'Ready', out_for_delivery: 'Out for delivery', delivered: 'Delivered', completed: 'Delivered',
  cancelled: 'Cancelled', payment_failed: 'Payment failed',
};
export const stripHtml = (html = '') => String(html)
  .replace(/<\s*(br|\/p|\/h\d|\/li|\/div)\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '• ').replace(/<[^>]+>/g, '')
  .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
  .replace(/\n{3,}/g, '\n\n').trim();

// Google encoded polyline → [{latitude, longitude}]
export function decodePolyline(str) {
  if (!str) return [];
  let index = 0; let lat = 0; let lng = 0; const out = [];
  while (index < str.length) {
    for (const which of [0, 1]) {
      let b; let shift = 0; let result = 0;
      do { b = str.charCodeAt(index++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
      const d = result & 1 ? ~(result >> 1) : result >> 1;
      if (which === 0) lat += d; else lng += d;
    }
    out.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
  }
  return out;
}