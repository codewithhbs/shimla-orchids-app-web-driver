import { timingSafeEqual } from 'node:crypto';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import { queues } from '../queues/index.js';
import { env } from '../config/env.js';

const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function mountBullBoard(app, path = '/admin/queues') {
  if (!env.BULL_BOARD_PASSWORD) return;
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(path);
  createBullBoard({ queues: Object.values(queues).map((q) => new BullMQAdapter(q)), serverAdapter });
  const expected = 'Basic ' + Buffer.from(`${env.BULL_BOARD_USER}:${env.BULL_BOARD_PASSWORD}`).toString('base64');
  app.use(path, (req, res, next) => {
    if (same(Buffer.from(req.headers.authorization || '').toString(), expected)) return next();
    res.set('WWW-Authenticate', 'Basic').status(401).end();
  }, serverAdapter.getRouter());
}
