import { logger } from '../config/logger.js';

export function onShutdown(close) {
  let closing = false;
  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, async () => {
      if (closing) return;
      closing = true;
      logger.info(`${signal} received, closing`);
      setTimeout(() => process.exit(1), 10000).unref();
      try { await close(); process.exit(0); } catch (err) { logger.error({ err }); process.exit(1); }
    });
  }
}
