import { Worker } from 'bullmq';
import { createRedis } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import notification from './notification.worker.js';
import sms from './sms.worker.js';
import order from './order.worker.js';
import invoice from './invoice.worker.js';
import email from './email.worker.js';

export function startWorkers() {
  return Object.entries({ notification, sms, order, invoice, email }).map(([name, handler]) => {
    const worker = new Worker(name, handler, {
      connection: createRedis({ maxRetriesPerRequest: null }),
      prefix: env.QUEUE_PREFIX,
      concurrency: env.QUEUE_CONCURRENCY,
    });
    worker.on('failed', (job, err) => logger.error({ err, queue: name, jobId: job?.id }, 'Job failed'));
    worker.on('error', (err) => logger.error({ err, queue: name }, 'Worker error'));
    return worker;
  });
}
