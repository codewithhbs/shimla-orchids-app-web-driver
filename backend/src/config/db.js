import mongoose from 'mongoose';
import { env } from './env.js';
import { logger } from './logger.js';

mongoose.set('strictQuery', true);

export async function connectDB() {
  await mongoose.connect(env.MONGO_URI, { autoIndex: !env.isProd, serverSelectionTimeoutMS: 10000 });
  logger.info('MongoDB connected');
}

export const disconnectDB = () => mongoose.disconnect();
