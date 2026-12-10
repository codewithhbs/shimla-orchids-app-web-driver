// All amounts are integer paise. Prices include GST

// Split total across weights; parts always add up to total
export function allocate(total, weights) {
  const sum = weights.reduce((a, b) => a + b, 0);
  if (!sum) return weights.map(() => 0);
  let seen = 0;
  let given = 0;
  return weights.map((w) => {
    seen += w;
    const part = Math.round((total * seen) / sum) - given;
    given += part;
    return part;
  });
}

export const includedTax = (amount, percent = 0) => Math.round((amount * percent) / (100 + percent));

// Discount per item; older orders without it are split proportionally
export function itemDiscounts(order) {
  if (order.items.every((i) => i.discount !== undefined && i.discount !== null)) return order.items.map((i) => i.discount);
  return allocate(order.discount || 0, order.items.map((i) => i.total));
}

const norm = (s) => String(s || '').trim().toLowerCase();

export function gstBreakup(order, businessState) {
  const customerState = order.addressSnapshot?.state;
  const interState = Boolean(norm(businessState) && norm(customerState) && norm(businessState) !== norm(customerState));
  const split = (tax) => (interState ? { cgst: 0, sgst: 0, igst: tax } : { cgst: Math.floor(tax / 2), sgst: tax - Math.floor(tax / 2), igst: 0 });
  const line = (name, hsn, quantity, rate, discount, amount, percent) => {
    const tax = includedTax(amount, percent);
    return { name, hsn: hsn || '', quantity, rate, discount, amount, percent, tax, taxable: amount - tax, ...split(tax) };
  };
  const discounts = itemDiscounts(order);
  const lines = order.items.map((i, n) => line(`${i.name} (${i.label})`, i.hsn, i.quantity, i.price, discounts[n], i.total - discounts[n], i.taxPercent || 0));
  if (order.deliveryCharge) lines.push(line('Delivery charge', order.deliveryHsn, 1, order.deliveryCharge, 0, order.deliveryCharge, order.deliveryTaxPercent || 0));
  const totals = Object.fromEntries(['taxable', 'cgst', 'sgst', 'igst', 'tax', 'amount', 'discount'].map((k) => [k, lines.reduce((s, l) => s + l[k], 0)]));
  return { interState, lines, totals };
}
