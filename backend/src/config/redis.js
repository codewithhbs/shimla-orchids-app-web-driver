import Redis from 'ioredis';
import { env } from './env.js';
import { logger } from './logger.js';

export function createRedis(options = {}) {
  const client = new Redis(env.REDIS_URL, options);
  client.on('error', (err) => logger.error({ err }, 'Redis error'));
  return client;
}

export const redis = createRedis();
// BullMQ requires maxRetriesPerRequest: null for workers
export const queueConnection = createRedis({ maxRetriesPerRequest: null });
