import { Queue } from 'bullmq';
import { queueConnection } from '../config/redis.js';
import { env } from '../config/env.js';

const make = (name) =>
  new Queue(name, {
    connection: queueConnection,
    prefix: env.QUEUE_PREFIX,
    defaultJobOptions: {
      attempts: 3,
      backoff: { type: 'exponential', delay: 3000 },
      removeOnComplete: 500,
      removeOnFail: 2000,
    },
  });

export const queues = {
  notification: make('notification'),
  sms: make('sms'),
  order: make('order'),
  invoice: make('invoice'),
  email: make('email'),
};
