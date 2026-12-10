import rateLimit from 'express-rate-limit';
import { RedisStore } from 'rate-limit-redis';
import { redis } from '../config/redis.js';
import { env } from '../config/env.js';

export const limiter = (name, max = env.RATE_LIMIT_MAX, windowMs = env.RATE_LIMIT_WINDOW_MS) =>
  rateLimit({
    windowMs,
    limit: max,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    passOnStoreError: true,
    store: new RedisStore({ prefix: `rl:${name}:`, sendCommand: (...args) => redis.call(...args) }),
    message: { success: false, message: 'Too many requests' },
  });
