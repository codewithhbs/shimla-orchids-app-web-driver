import { randomUUID } from 'node:crypto';
import { redis } from '../config/redis.js';
import { getIO } from '../sockets/index.js';
import { signAccess, signRefresh, verifyAccess, verifyRefresh } from './jwt.js';
import { ApiError } from './ApiError.js';

// A session lives in Redis. Deleting it kills access and refresh tokens at once
const key = (userId, sid) => `session:${userId}:${sid}`;
const index = (userId) => `sessions:${userId}`;

function pair(user, sid, rid) {
  const refreshToken = signRefresh(user, sid, rid);
  const { exp, iat } = verifyRefresh(refreshToken);
  return { tokens: { accessToken: signAccess(user, sid), refreshToken }, ttl: exp - iat };
}

export async function issueTokens(user) {
  const sid = randomUUID();
  const rid = randomUUID();
  const { tokens, ttl } = pair(user, sid, rid);
  const id = String(user._id);
  await redis.multi().set(key(id, sid), rid, 'EX', ttl).sadd(index(id), sid).expire(index(id), ttl).exec();
  return tokens;
}

export async function checkAccess(token) {
  const decoded = verifyAccess(token);
  if (!decoded.sid || !(await redis.exists(key(decoded.sub, decoded.sid)))) throw new Error('Session ended');
  return decoded;
}

export function readRefresh(token) {
  try { return verifyRefresh(token); } catch { throw new ApiError(401, 'Invalid refresh token'); }
}

// Swap rid atomically. A reused old refresh token ends the session
const ROTATE = `
local current = redis.call('get', KEYS[1])
if not current then return 0 end
if current ~= ARGV[1] then redis.call('del', KEYS[1]) return -1 end
redis.call('set', KEYS[1], ARGV[2], 'EX', ARGV[3])
redis.call('expire', KEYS[2], ARGV[3])
return 1`;

export async function rotateTokens(decoded, user) {
  const { sid, rid, sub } = decoded;
  if (!sid || !rid) throw new ApiError(401, 'Please login again');
  const next = randomUUID();
  const { tokens, ttl } = pair(user, sid, next);
  const result = await redis.eval(ROTATE, 2, key(sub, sid), index(sub), rid, next, ttl);
  if (result !== 1) {
    if (result === -1) disconnect(`sid:${sid}`);
    throw new ApiError(401, 'Session ended. Please login again');
  }
  return tokens;
}

function disconnect(room) {
  try { getIO().in(room).disconnectSockets(true); } catch { /* no socket server in this process */ }
}

export async function revokeSession(userId, sid) {
  await redis.multi().del(key(userId, sid)).srem(index(userId), sid).exec();
  disconnect(`sid:${sid}`);
}

export async function revokeAll(userId) {
  const id = String(userId);
  const sids = await redis.smembers(index(id));
  await redis.del(index(id), ...sids.map((sid) => key(id, sid)));
  disconnect(`user:${id}`);
}
