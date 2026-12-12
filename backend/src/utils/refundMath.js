import { allocate } from './tax.js';

// Money the customer paid for each line, after its share of the coupon (paise)
export function lineNets(order) {
  const items = order.items;
  const stored = items.reduce((s, i) => s + (i.discount || 0), 0);
  const shares = !stored && order.discount ? allocate(order.discount, items.map((i) => i.total)) : items.map((i) => i.discount || 0);
  return items.map((i, k) => i.total - (shares[k] || 0));
}

// Refunded quantity per variant across all non-rejected refunds
export function refundedQty(refunds) {
  const map = new Map();
  for (const r of refunds) {
    if (r.status === 'rejected') continue;
    for (const i of r.items || []) map.set(String(i.variant), (map.get(String(i.variant)) || 0) + i.quantity);
  }
  return map;
}

export const refundedAmount = (refunds) => refunds.filter((r) => r.status !== 'rejected').reduce((s, r) => s + r.amount, 0);

// wanted: [{ variant, quantity }] -> refund rows. Unit amounts always add up exactly to the line total
export function refundLines(order, refunds, wanted) {
  const nets = lineNets(order);
  const done = refundedQty(refunds);
  const seen = new Set();
  return wanted.map(({ variant, quantity }) => {
    const k = order.items.findIndex((i) => String(i.variant) === String(variant));
    if (k < 0 || seen.has(k)) throw Object.assign(new Error('Item is not in this order'), { status: 422 });
    seen.add(k);
    const item = order.items[k];
    const before = done.get(String(variant)) || 0;
    if (quantity < 1 || before + quantity > item.quantity) throw Object.assign(new Error(`Only ${item.quantity - before} of ${item.name} can be refunded`), { status: 409 });
    const upto = (n) => Math.floor((nets[k] * n) / item.quantity);
    return { variant: item.variant, name: item.name, label: item.label, quantity, amount: upto(before + quantity) - upto(before) };
  });
}
