import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { createRedis } from '../config/redis.js';
import { env } from '../config/env.js';
import { logger } from '../config/logger.js';
import { User } from '../models/index.js';
import { checkAccess } from '../utils/session.js';
import orderSocket from './order.socket.js';
import driverSocket from './driver.socket.js';

let io;

export function initSocket(httpServer) {
  const pub = createRedis();
  const sub = pub.duplicate();
  sub.on('error', (err) => logger.error({ err }, 'Redis sub error'));
  io = new Server(httpServer, { cors: { origin: env.origins, credentials: true }, adapter: createAdapter(pub, sub) });

  io.use(async (socket, next) => {
    try {
      const { sub: id, sid } = await checkAccess(socket.handshake.auth?.token);
      socket.data.sid = sid;
      const user = await User.findById(id);
      if (!user?.isActive) throw new Error('inactive');
      socket.data.user = user;
      next();
    } catch {
      next(new Error('Unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const { user } = socket.data;
    socket.join([`user:${user.id}`, `sid:${socket.data.sid}`]);
    if (user.type === 'staff') {
      socket.join(user.stores.length ? user.stores.map((s) => `admins:${s}`) : 'admins:all');
    }
    orderSocket(io, socket);
    if (user.type === 'driver') driverSocket(io, socket);
  });

  return io;
}

export function getIO() {
  if (!io) throw new Error('Socket not initialized');
  return io;
}
