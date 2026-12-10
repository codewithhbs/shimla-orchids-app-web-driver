// Small product helpers shared by cards, add button, filters.
import { offPercent } from './format';

export const firstVariant = (p) => p?.variants?.find((v) => v.available > 0) || p?.variants?.[0];
export const lineOf = (p, v) => ({ name: p.name, label: v.label, image: p.images?.[0], price: v.price, mrp: v.mrp });
export const inStock = (p) => Boolean(p?.variants?.some((v) => v.available > 0));
export const bestOff = (p) => (p?.variants || []).reduce((m, v) => Math.max(m, offPercent(v.mrp, v.price)), 0);
