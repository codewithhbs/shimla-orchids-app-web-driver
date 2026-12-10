import { Router } from 'express';
import { z } from 'zod';
import { roles, staff } from '../../controllers/admin/staff.controller.js';
import * as customers from '../../controllers/admin/customer.controller.js';
import * as drivers from '../../controllers/admin/driver.controller.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { resource } from './_resource.js';

const router = Router();
// "*" only: prevents staff from raising their own access
router.use('/roles', can('*'), globalOnly, resource('roles', roles));
router.use('/staff', can('*'), globalOnly, resource('staff', staff));

router.get('/customers', can('customers.read'), globalOnly, customers.list);
router.get('/customers/:id', can('customers.read'), globalOnly, customers.get);
router.patch('/customers/:id', can('customers.write'), globalOnly, validate({ body: customers.updateSchema }), customers.update);
router.patch('/customers/:id/status', can('customers.write'), globalOnly, validate({ body: z.object({ isActive: z.boolean() }) }), customers.setStatus);

router.post('/drivers', can('drivers.write'), validate({ body: drivers.createSchema }), drivers.create);
router.use('/drivers', resource('drivers', { list: drivers.list, get: drivers.get, update: drivers.update, remove: drivers.remove }));
router.get('/drivers/:id/deliveries', can('drivers.read'), drivers.deliveries);
router.get('/drivers/:id/earnings', can('drivers.read'), drivers.earnings);
router.post('/drivers/:id/payout', can('payments.write'), validate({ body: drivers.payoutSchema }), drivers.payEarnings);

export default router;
