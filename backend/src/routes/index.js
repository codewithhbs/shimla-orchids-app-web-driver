import { Router } from 'express';
import mongoose from 'mongoose';
import { redis } from '../config/redis.js';
import admin from './admin/index.js';
import customer from './customer/index.js';
import driver from './driver/index.js';
import * as ota from '../controllers/ota.controller.js';

const router = Router();

router.get('/health', async (req, res) => {
  const mongo = mongoose.connection.readyState === 1;
  const cache = await redis.ping().then(() => true).catch(() => false);
  res.status(mongo && cache ? 200 : 503).json({ mongo, redis: cache });
});

// Self-hosted OTA (expo-updates protocol): device + deploy endpoints
router.get('/ota/manifest', ota.manifest);
router.get('/ota/assets/:id/*path', ota.asset);
router.post('/ota/publish', ota.deployAuth, ota.uploadFiles, ota.publish);

router.use('/admin', admin);
router.use('/customer', customer);
router.use('/driver', driver);

export default router;
