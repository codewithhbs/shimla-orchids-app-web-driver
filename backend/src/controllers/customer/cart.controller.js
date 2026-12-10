import { z } from 'zod';
import { Cart, Store, Address, ProductVariant } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';
import { priceItems, quote, resolveArea } from '../shared/checkout.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
export const schemas = {
  item: z.object({ variant: id, quantity: z.number().int().min(0).max(50), store: id.optional() }),
  quote: z.object({ address: id, coupon: z.string().max(30).optional() }),
};

async function view(cart) {
  if (!cart) return { items: [], subtotal: 0 };
  const items = await priceItems(cart.store, cart.items);
  return { store: cart.store, items, subtotal: items.filter((i) => i.available).reduce((s, i) => s + i.total, 0) };
}

export const get = async (req, res) => ok(res, await view(await Cart.findOne({ user: req.user._id })));

// quantity 0 removes the item
export async function setItem(req, res) {
  const { variant, quantity, store } = req.valid.body;
  let cart = await Cart.findOne({ user: req.user._id });
  const storeId = store || cart?.store || (await Store.findOne({ isDefault: true }))?._id;
  if (!(await Store.exists({ _id: storeId, isActive: true }))) throw new ApiError(422, 'Store not available');
  cart ??= new Cart({ user: req.user._id, store: storeId, items: [] });
  cart.store = storeId;
  const index = cart.items.findIndex((i) => String(i.variant) === variant);
  if (!quantity) { if (index >= 0) cart.items.splice(index, 1); }
  else {
    if (!(await ProductVariant.exists({ _id: variant, isActive: true }))) throw new ApiError(404, 'Item not found');
    const [line] = await priceItems(storeId, [{ variant, quantity }]);
    if (!line.available) throw new ApiError(409, 'Not enough stock');
    if (index >= 0) cart.items[index].quantity = quantity;
    else cart.items.push({ variant, quantity });
    if (cart.items.length > 100) throw new ApiError(409, 'Cart is full');
  }
  cart.reminders = 0;
  await cart.save();
  ok(res, await view(cart));
}

export async function clear(req, res) {
  await Cart.deleteOne({ user: req.user._id });
  ok(res, { items: [], subtotal: 0 });
}

export async function checkoutQuote(req, res) {
  const address = await Address.findOne({ _id: req.valid.body.address, user: req.user._id });
  if (!address) throw new ApiError(404, 'Address not found');
  const area = await resolveArea(address);
  if (!area) throw new ApiError(422, 'We do not deliver to this address yet');
  const cart = await Cart.findOne({ user: req.user._id });
  if (!cart?.items.length) throw new ApiError(409, 'Cart is empty');
  const { coupon, ...result } = await quote({ userId: req.user._id, area, items: cart.items, couponCode: req.valid.body.coupon });
  ok(res, { ...result, coupon: coupon?.code, store: area.store._id });
}
