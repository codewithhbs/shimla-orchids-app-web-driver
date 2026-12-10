export const variantLabel = (v) => (v ? `${v.product?.name ? `${v.product.name} – ` : ''}${v.label}${v.sku ? ` (${v.sku})` : ''}` : '');
export const userLabel = (u) => (u ? `${u.name || 'Unnamed'} · ${u.mobile}` : '');
export const ORDER_STATUS = ['pending_payment', 'placed', 'accepted', 'processing', 'ready', 'out_for_delivery', 'delivered', 'completed', 'cancelled', 'payment_failed'];
export const FLOW = {
  placed: ['accepted', 'cancelled'], accepted: ['processing', 'cancelled'], processing: ['ready', 'cancelled'],
  ready: ['out_for_delivery', 'cancelled'], out_for_delivery: ['delivered', 'cancelled'], delivered: ['completed'],
};
export const UNITS = ['g', 'kg', 'ml', 'l', 'piece', 'bunch', 'pack'];
export const PERMISSIONS = [
  ['dashboard', ['read']], ['orders', ['read', 'write', 'assign']], ['catalog', ['read', 'write']], ['inventory', ['read', 'write']],
  ['stores', ['read', 'write']], ['vendors', ['read', 'write']], ['suppliers', ['read', 'write']], ['purchases', ['read', 'write']],
  ['payments', ['read', 'write']], ['customers', ['read', 'write']], ['drivers', ['read', 'write']], ['marketing', ['read', 'write']],
  ['support', ['read', 'write']], ['cms', ['read', 'write']], ['media', ['read', 'write']], ['settings', ['read', 'write']],
];
export const csv = (rows, cols, name) => {
  const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = [cols.map((c) => esc(c[0])).join(','), ...rows.map((r) => cols.map((c) => esc(c[1](r))).join(','))].join('\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([`﻿${text}`], { type: 'text/csv' })), download: name });
  a.click();
};
