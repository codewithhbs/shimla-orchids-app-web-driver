import { createServer } from 'node:http';
import { env } from './config/env.js';
import { logger } from './config/logger.js';
import { connectDB, disconnectDB } from './config/db.js';
import { redis } from './config/redis.js';
import { app } from './app.js';
import { initSocket } from './sockets/index.js';
import { onShutdown } from './utils/shutdown.js';
import { startCacheBus, stopCacheBus } from './services/cache.js';

await connectDB();
startCacheBus();
const server = createServer(app);
const io = initSocket(server);
server.listen(env.PORT, () => logger.info(`API on :${env.PORT}`));

onShutdown(async () => {
  await new Promise((resolve) => io.close(resolve));
  await stopCacheBus();
  await disconnectDB();
  await redis.quit();
});
