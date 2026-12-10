import { Router } from 'express';
import * as o from '../../controllers/admin/order.controller.js';
import * as pay from '../../controllers/admin/payment.controller.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';

const router = Router();

router.get('/orders', can('orders.read'), o.list);
router.post('/orders', can('orders.write'), validate({ body: o.createSchema }), o.create);
router.get('/orders/:id', can('orders.read'), o.get);
router.post('/orders/:id/seen', can('orders.read'), o.markSeen);
router.patch('/orders/:id/status', can('orders.write'), validate({ body: o.schemas.status }), o.setStatus);
router.post('/orders/:id/assign', can('orders.assign'), validate({ body: o.schemas.assign }), o.assign);
router.patch('/orders/:id/delivery-time', can('orders.write'), validate({ body: o.schemas.time }), o.changeTime);
router.post('/orders/:id/earning', can('payments.write'), validate({ body: o.earningSchema }), o.addEarning);

router.get('/payments', can('payments.read'), globalOnly, pay.payments.list);
router.get('/payments/:id', can('payments.read'), globalOnly, pay.payments.get);
router.get('/refunds', can('payments.read'), globalOnly, pay.refunds.list);
router.get('/refunds/:id', can('payments.read'), globalOnly, pay.refunds.get);
router.post('/refunds', can('payments.write'), globalOnly, validate({ body: pay.schemas.create }), pay.createRefund);
router.patch('/refunds/:id', can('payments.write'), globalOnly, validate({ body: pay.schemas.decide }), pay.decide);
router.post('/refunds/:id/initiate', can('payments.write'), globalOnly, pay.initiate);
router.post('/refunds/:id/complete', can('payments.write'), globalOnly, pay.complete);

export default router;
