import { Router } from 'express';
import * as a from '../../controllers/driver/auth.controller.js';
import * as d from '../../controllers/driver/delivery.controller.js';
import * as mapsC from '../../controllers/shared/maps.controller.js';
import { auth, allow } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { limiter } from '../../middlewares/rateLimit.js';
import { upload, imageUpload } from '../../middlewares/upload.js';
import { maintenance } from '../../middlewares/maintenance.js';
import { appStatus } from '../../services/maintenance.js';
import { ok } from '../../utils/response.js';

const router = Router();
const otpLimit = limiter('driver-otp', 10);
const body = (schema) => validate({ body: schema });

router.get('/app-status', async (req, res) => ok(res, await appStatus('driver')));
router.use(maintenance('driver'));

router.post('/auth/send-otp', otpLimit, body(a.schemas.send), a.sendOtp);
router.post('/auth/verify-otp', otpLimit, body(a.schemas.verify), a.verifyOtp);
router.post('/auth/refresh', body(a.schemas.refresh), a.refresh);

router.use(auth, allow('driver'));
router.post('/auth/logout', a.logout);
router.post('/auth/logout-all', a.logoutAll);
router.get('/me', a.me);
router.post('/me/device', body(a.schemas.device), a.registerDevice);
router.patch('/me/online', body(a.schemas.online), a.setOnline);
router.post('/location', body(d.schemas.location), d.location);

router.get('/deliveries', d.list);
router.get('/deliveries/:id', d.get);
router.post('/deliveries/:id/accept', d.accept);
router.post('/deliveries/:id/reject', body(d.schemas.reason), d.reject);
router.post('/deliveries/:id/pickup', d.pickup);
router.post('/deliveries/:id/arrived', d.arrived);
router.post('/deliveries/:id/proof', imageUpload.single('file'), d.proof);
router.post('/deliveries/:id/deliver', body(d.schemas.deliver), d.deliver);
router.post('/deliveries/:id/fail', body(d.schemas.reason), d.failDelivery);

mapsC.routes(router);

router.get('/earnings', d.earnings);
router.get('/cash', d.cash);
router.get('/notifications', d.notifications);
router.post('/notifications/read-all', d.readAll);
router.get('/summary', d.summary);

export default router;
