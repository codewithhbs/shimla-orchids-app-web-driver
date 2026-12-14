// Vendor credit ledger. All amounts in paise.
// Payments clear the oldest delivered bill first (FIFO). Due date = delivery date + creditDays.
const DAY = 86_400_000;
const deliveredAt = (o) => [...(o.statusHistory || [])].reverse().find((h) => h.status === 'delivered')?.at || null;

export function buildAccount({ creditLimit = 0, creditDays = 0 }, orders, payments, now = new Date()) {
  let pool = payments.reduce((s, p) => s + p.amount, 0);
  const bills = orders
    .map((o) => ({ order: String(o._id), number: o.number, date: o.createdAt, total: o.total, delivered: deliveredAt(o) }))
    // delivered first (oldest delivery first), then not yet delivered
    .sort((a, b) => (new Date(a.delivered || 8.64e15) - new Date(b.delivered || 8.64e15)) || (new Date(a.date) - new Date(b.date)))
    .map(({ delivered, ...b }) => {
      const used = Math.min(pool, b.total);
      pool -= used;
      const balance = b.total - used;
      const dueDate = delivered ? new Date(new Date(delivered).getTime() + creditDays * DAY) : null;
      return { ...b, balance, dueDate, overdue: Boolean(balance > 0 && dueDate && dueDate < now) };
    });
  const outstanding = bills.reduce((s, b) => s + b.balance, 0);
  const overdue = bills.reduce((s, b) => s + (b.overdue ? b.balance : 0), 0);

  let running = 0;
  const entries = [
    ...orders.map((o) => ({ date: o.createdAt, type: 'order', ref: o.number, amount: o.total })),
    ...payments.map((p) => ({ date: p.paidAt, type: p.mode === 'credit_note' ? 'credit note' : 'payment', ref: p.reference || p.mode, amount: -p.amount })),
  ]
    .sort((a, b) => new Date(a.date) - new Date(b.date))
    .map((e) => ({ ...e, balance: (running += e.amount) }));

  return {
    creditLimit, creditDays, outstanding, overdue,
    advance: pool, // paid more than billed
    available: Math.max(creditLimit - outstanding + pool, 0),
    bills: bills.filter((b) => b.balance > 0),
    entries,
  };
}
