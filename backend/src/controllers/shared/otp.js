import crypto from 'node:crypto';
import { redis } from '../../config/redis.js';

const key = (orderId) => `delivery:otp:${orderId}`;

export async function createDeliveryOtp(orderId) {
  await redis.set(key(orderId), String(crypto.randomInt(1000, 10000)), 'EX', 86400, 'NX');
  return redis.get(key(orderId));
}
export const getDeliveryOtp = (orderId) => redis.get(key(orderId));
export const clearDeliveryOtp = (orderId) => redis.del(key(orderId), `${key(orderId)}:tries`);

export async function checkDeliveryOtp(orderId, otp) {
  const tries = await redis.incr(`${key(orderId)}:tries`);
  if (tries === 1) await redis.expire(`${key(orderId)}:tries`, 900);
  if (tries > 5) return 'locked';
  return (await redis.get(key(orderId))) === otp ? 'ok' : 'wrong';
}
