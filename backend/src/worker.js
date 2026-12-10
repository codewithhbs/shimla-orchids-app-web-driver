import { logger } from './config/logger.js';
import { connectDB, disconnectDB } from './config/db.js';
import { startWorkers } from './workers/index.js';
import { registerSchedules } from './queues/schedules.js';
import { onShutdown } from './utils/shutdown.js';
import { startCacheBus, stopCacheBus } from './services/cache.js';

await connectDB();
startCacheBus();
const workers = startWorkers();
await registerSchedules();
logger.info('Workers running');

onShutdown(async () => {
  await Promise.all(workers.map((w) => w.close()));
  await stopCacheBus();
  await disconnectDB();
});
