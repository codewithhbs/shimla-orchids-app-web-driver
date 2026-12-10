import { Router } from 'express';
import { auth, allow } from '../../middlewares/auth.js';
import authRoutes from './auth.routes.js';
import users from './users.routes.js';
import catalog from './catalog.routes.js';
import orders from './orders.routes.js';
import content from './content.routes.js';
import app from './app.routes.js';
import site from './site.routes.js';

const router = Router();

router.use('/auth', authRoutes);
router.use(auth, allow('staff'));
router.use(users, catalog, orders, content, app, site);

export default router;
