import { Router } from 'express';
import * as c from '../../controllers/admin/auth.controller.js';
import { auth, allow } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { limiter } from '../../middlewares/rateLimit.js';

const router = Router();
const loginLimit = limiter('admin-login', 10);

router.post('/login', loginLimit, validate({ body: c.schemas.login }), c.login);
router.post('/refresh', validate({ body: c.schemas.refresh }), c.refresh);
router.use(auth, allow('staff'));
router.get('/me', c.me);
router.post('/change-password', validate({ body: c.schemas.changePassword }), c.changePassword);
router.patch('/me', c.updateMe);
router.post('/device', validate({ body: c.schemas.device }), c.registerDevice);
router.post('/logout', c.logout);
router.post('/logout-all', c.logoutAll);

export default router;
