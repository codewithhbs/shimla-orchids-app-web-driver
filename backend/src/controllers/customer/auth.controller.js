import crypto from 'node:crypto';
import { z } from 'zod';
import { User, Device, Address, Cart, Order } from '../../models/index.js';
import { redis } from '../../config/redis.js';
import { env } from '../../config/env.js';
import { logger } from '../../config/logger.js';
import { queues } from '../../queues/index.js';
import { issueTokens, readRefresh, rotateTokens, revokeSession, revokeAll } from '../../utils/session.js';
import { ok } from '../../utils/response.js';
import { ApiError } from '../../utils/ApiError.js';

const mobile = z.string().regex(/^[6-9]\d{9}$/);
export const schemas = {
  send: z.object({ mobile }),
  verify: z.object({ mobile, otp: z.string().regex(/^\d{6}$/) }),
  refresh: z.object({ refreshToken: z.string().min(10) }),
  device: z.object({ token: z.string().min(10), platform: z.enum(['android', 'ios', 'web']) }),
  profile: z.object({ name: z.string().trim().max(80), email: z.email(), gender: z.string().max(20), dob: z.coerce.date(), avatar: z.string().max(500) }).partial(),
};

const hash = (v) => crypto.createHmac('sha256', env.JWT_ACCESS_SECRET).update(v).digest('hex');
const k = (type, m) => `customer:${type}:${m}`;

async function check(m) {
  const user = await User.findOne({ mobile: m });
  if (user && (!user.isActive || user.type !== 'customer')) throw new ApiError(403, 'This number cannot use the customer app');
  return user;
}

export async function sendOtp(req, res) {
  const { mobile: m } = req.valid.body;
  await check(m);
  const wait = await redis.set(k('wait', m), 1, 'EX', Number(process.env.OTP_RESEND_SECONDS || 30), 'NX');
  if (!wait) throw new ApiError(429, 'Wait before resending');
  // const otp = String(crypto.randomInt(100000, 1000000));
  const otp = String(123456); // for testing
  console.log(`Sending OTP to ${m}: ${otp}`); // Log the OTP for debugging purposes
  await redis.set(k('otp', m), hash(otp), 'EX', Number(process.env.OTP_EXPIRES_SECONDS || 300));
  if (env.NODE_ENV === 'development') logger.info(`DEV OTP ${m}: ${otp}`);
  else await queues.sms.add('otp', { mobile: m, otp }, { removeOnComplete: true, removeOnFail: true });
  ok(res, { sent: true });
}

// Sign in and sign up: mobile + OTP only
export async function verifyOtp(req, res) {
  const { mobile: m, otp } = req.valid.body;
  console.log("Verify OTP Request:", req.valid.body)
  const tries = await redis.incr(k('tries', m));
  if (tries === 1) await redis.expire(k('tries', m), 900);
  if (tries > Number(process.env.OTP_MAX_ATTEMPTS || 5)) throw new ApiError(429, 'Too many attempts');
  if ((await redis.get(k('otp', m))) !== hash(otp)) throw new ApiError(400, 'Invalid OTP');
  if (!(await redis.del(k('otp', m)))) throw new ApiError(400, 'OTP already used');
  await redis.del(k('tries', m));
  let user = await check(m);
  console.log("User:", user)
  const isNew = !user;
  user ??= new User({ mobile: m, type: 'customer' });
  user.lastLoginAt = new Date();
  await user.save();
  ok(res, { user, isNew, ...(await issueTokens(user)) });
}

export async function refresh(req, res) {
  const decoded = readRefresh(req.valid.body.refreshToken);
  const user = await User.findOne({ _id: decoded.sub, type: 'customer', isActive: true });
  if (!user) throw new ApiError(401, 'Not allowed');
  ok(res, await rotateTokens(decoded, user));
}

export const me = async (req, res) => ok(res, req.user);

export async function updateMe(req, res) {
  req.user.set(req.valid.body);
  await req.user.save();
  ok(res, req.user);
}

export async function registerDevice(req, res) {
  const { token, platform } = req.valid.body;
  await Device.findOneAndUpdate({ token }, { user: req.user._id, platform, app: 'customer' }, { upsert: true, runValidators: true });
  ok(res, { saved: true });
}

export async function logout(req, res) {
  if (req.body?.token) await Device.deleteOne({ token: String(req.body.token), user: req.user._id });
  await revokeSession(req.user.id, req.sid);
  ok(res, { loggedOut: true });
}

export async function logoutAll(req, res) {
  await Device.deleteMany({ user: req.user._id });
  await revokeAll(req.user._id);
  ok(res, { loggedOut: true });
}

// Orders stay for accounts; personal data on the profile is removed
export async function deleteAccount(req, res) {
  if (await Order.exists({ user: req.user._id, status: { $nin: ['delivered', 'completed', 'cancelled', 'payment_failed'] } })) {
    throw new ApiError(409, 'You have active orders');
  }
  await Promise.all([Address, Cart, Device].map((m) => m.deleteMany({ user: req.user._id })));
  await User.updateOne(
    { _id: req.user._id },
    { $set: { mobile: `deleted-${req.user.id}`, isActive: false, deletedAt: new Date() }, $unset: { name: 1, email: 1, avatar: 1, gender: 1, dob: 1 } },
  );
  await revokeAll(req.user._id);
  ok(res, { deleted: true });
}
