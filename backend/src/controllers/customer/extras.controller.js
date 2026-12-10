// Customer extras used by the mobile app: wishlist, public coupons, wallet and avatar upload.
import mongoose from 'mongoose';
import crypto from 'node:crypto';
import { processImage } from '../../services/images.js';
import { z } from 'zod';
import { PutObjectCommand } from '@aws-sdk/client-s3';
import { User, Coupon, WalletTxn } from '../../models/index.js';
import { ok } from '../../utils/response.js';
import { paginate } from '../../utils/pagination.js';
import { ApiError } from '../../utils/ApiError.js';
import { razorpay, getIntegration, getR2 } from '../../services/integrations.js';
import { validSignature } from './payment.controller.js';

const id = z.string().regex(/^[a-f\d]{24}$/i);
export const schemas = {
  wish: z.object({ product: id }),
  topup: z.object({ amount: z.number().int().min(1000).max(5000000) }), // ₹10 – ₹50,000 in paise
  verify: z.object({ razorpay_order_id: z.string(), razorpay_payment_id: z.string(), razorpay_signature: z.string() }),
};

/* ---------- Wishlist (product ids; app loads prices via /products?ids=) ---------- */
export async function wishlist(req, res) {
  const u = await User.findById(req.user._id).select('wishlist').lean();
  ok(res, (u?.wishlist || []).map(String));
}
export async function addWish(req, res) {
  await User.updateOne({ _id: req.user._id }, { $addToSet: { wishlist: req.valid.body.product } });
  wishlist(req, res);
}
export async function removeWish(req, res) {
  if (!/^[a-f\d]{24}$/i.test(req.params.product)) throw new ApiError(422, 'Invalid product');
  await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: req.params.product } });
  wishlist(req, res);
}

/* ---------- Coupons visible in the app ---------- */
export async function coupons(req, res) {
  const now = new Date();
  const store = /^[a-f\d]{24}$/i.test(String(req.query.store || '')) ? req.query.store : null;
  const rows = await Coupon.find({
    isActive: true, isPublic: { $ne: false },
    $and: [
      { $or: [{ startsAt: null }, { startsAt: { $lte: now } }] },
      { $or: [{ endsAt: null }, { endsAt: { $gte: now } }] },
      ...(store ? [{ $or: [{ stores: { $size: 0 } }, { stores: store }] }] : []),
    ],
  }).select('code type value maxDiscount minOrder title description endsAt usageLimit used').sort('minOrder').lean();
  ok(res, rows.filter((c) => !c.usageLimit || c.used < c.usageLimit).map(({ used, usageLimit, ...c }) => c));
}

/* ---------- Wallet ---------- */
export async function wallet(req, res) {
  const { page, limit, skip } = paginate(req.query);
  const filter = { user: req.user._id, status: 'success', ...(req.query.reason && { reason: String(req.query.reason) }) };
  const [u, rows, total] = await Promise.all([
    User.findById(req.user._id).select('walletBalance').lean(),
    WalletTxn.find(filter).sort('-createdAt').skip(skip).limit(limit).populate('order', 'number').lean(),
    WalletTxn.countDocuments(filter),
  ]);
  ok(res, { balance: u?.walletBalance || 0, transactions: rows }, 200, { page, limit, total });
}

// Step 1: create a Razorpay order for the top-up (balance changes only after verification)
export async function topup(req, res) {
  const { amount } = req.valid.body;
  const rzp = await getIntegration('razorpay');
  const rp = await (await razorpay()).orders.create({ amount, currency: 'INR', receipt: `wallet-${req.user.id}-${Date.now()}`.slice(0, 40) });
  await WalletTxn.create({ user: req.user._id, type: 'credit', reason: 'topup', amount, status: 'pending', razorpayOrderId: rp.id, note: 'Wallet top-up' });
  ok(res, { key: rzp.keyId, name: rzp.businessName, color: rzp.themeColor, razorpayOrderId: rp.id, amount, currency: 'INR' }, 201);
}

// Idempotent: only the first caller flips pending → success (app verify and webhook can both call this)
export async function creditTopup(razorpayOrderId, razorpayPaymentId, amount) {
  let txn;
  await mongoose.connection.transaction(async (session) => {
    txn = await WalletTxn.findOneAndUpdate(
      { razorpayOrderId, reason: 'topup', status: 'pending', ...(amount && { amount }) },
      { status: 'success', razorpayPaymentId }, { returnDocument: 'after', session },
    );
    if (!txn) { txn = await WalletTxn.findOne({ razorpayOrderId }).session(session); return; }
    const u = await User.findByIdAndUpdate(txn.user, { $inc: { walletBalance: txn.amount } }, { returnDocument: 'after', session });
    txn.balanceAfter = u.walletBalance;
    await txn.save({ session });
  });
  return txn;
}

export async function verifyTopup(req, res) {
  const { razorpay_order_id: o, razorpay_payment_id: p, razorpay_signature: s } = req.valid.body;
  if (!validSignature(`${o}|${p}`, s, (await getIntegration('razorpay')).keySecret)) throw new ApiError(400, 'Payment verification failed');
  if (!(await WalletTxn.exists({ razorpayOrderId: o, user: req.user._id }))) throw new ApiError(404, 'Top-up not found');
  const txn = await creditTopup(o, p);
  const u = await User.findById(req.user._id).select('walletBalance').lean();
  ok(res, { transaction: txn, balance: u.walletBalance });
}

/* ---------- Avatar upload (multipart "file") → R2 public bucket ---------- */
export async function avatar(req, res) {
  if (!req.file || !req.file.mimetype.startsWith('image/')) throw new ApiError(422, 'Image required');
  const { client, cfg } = await getR2();
  if (!client || !cfg.publicBucket) throw new ApiError(503, 'File storage is not configured');
  const img = await processImage(req.file.buffer, 'avatar');
  const key = `avatars/${req.user.id}-${crypto.randomBytes(4).toString('hex')}.${img.ext}`;
  await client.send(new PutObjectCommand({ Bucket: cfg.publicBucket, Key: key, Body: img.buffer, ContentType: img.contentType, CacheControl: 'public, max-age=31536000, immutable' }));
  const url = `${String(cfg.publicUrl || '').replace(/\/$/, '')}/${key}`;
  const user = await User.findByIdAndUpdate(req.user._id, { avatar: url }, { returnDocument: 'after' }).select('-wishlist');
  ok(res, user);
}
