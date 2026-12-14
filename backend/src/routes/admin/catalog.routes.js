import { Router } from 'express';
import { z } from 'zod';
import { categories, products, variants } from '../../controllers/admin/catalog.controller.js';
import * as inventory from '../../controllers/admin/inventory.controller.js';
import * as p from '../../controllers/admin/procurement.controller.js';
import { stores, serviceAreas, slots } from '../../controllers/admin/location.controller.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { resource } from './_resource.js';

const router = Router();
const global = { guard: [globalOnly] };

router.get('/categories/tree', can('catalog.read'), categories.tree);
router.use('/categories', resource('catalog', categories));
router.get('/products/tags', can('catalog.read'), products.tags);
router.use('/products', resource('catalog', products));
router.use('/variants', resource('catalog', variants));

router.get('/inventory', can('inventory.read'), inventory.list);
router.post('/inventory', can('inventory.write'), validate({ body: inventory.schemas.create }), inventory.create);
router.get('/inventory/:id', can('inventory.read'), inventory.get);
router.delete('/inventory/:id', can('inventory.write'), inventory.disable);
router.patch('/inventory/:id', can('inventory.write'), validate({ body: inventory.schemas.update }), inventory.update);
router.post('/inventory/:id/adjust', can('inventory.write'), validate({ body: inventory.schemas.adjust }), inventory.adjust);
router.get('/inventory/:id/movements', can('inventory.read'), inventory.movements);

router.post('/stores/:id/default', can('stores.write'), stores.setDefault);
router.use('/stores', resource('stores', stores));
router.use('/service-areas', resource('stores', serviceAreas));
router.use('/delivery-slots', resource('stores', slots));

router.get('/vendors/:id/products', can('vendors.read'), globalOnly, p.vendors.products);
router.post('/vendors/:id/block', can('vendors.write'), globalOnly, validate({ body: p.schemas.block }), p.vendors.block);
router.get('/vendors/:id/account', can('payments.read'), globalOnly, p.vendors.account);
router.post('/vendors/:id/payments', can('payments.write'), globalOnly, validate({ body: p.schemas.vendorPayment }), p.vendors.addPayment);
router.use('/vendors', resource('vendors', p.vendors, global));
router.use('/suppliers', resource('suppliers', p.suppliers, global));

router.get('/purchase-orders', can('purchases.read'), p.purchases.list);
router.post('/purchase-orders', can('purchases.write'), validate({ body: p.schemas.purchase }), p.purchases.create);
router.get('/purchase-orders/:id', can('purchases.read'), p.purchases.get);
router.patch('/purchase-orders/:id', can('purchases.write'), validate({ body: p.schemas.purchase }), p.purchases.update);
router.delete('/purchase-orders/:id', can('purchases.write'), p.purchases.remove);
router.patch('/purchase-orders/:id/status', can('purchases.write'), validate({ body: z.object({ status: z.enum(['ordered', 'cancelled']) }) }), p.purchases.setStatus);
router.post('/purchase-orders/:id/receive', can('purchases.write'), validate({ body: p.schemas.receive }), p.purchases.receive);

router.get('/supplier-payments', can('payments.read'), globalOnly, p.supplierPayments.list);
router.post('/supplier-payments', can('payments.write'), globalOnly, validate({ body: p.schemas.payment }), p.supplierPayments.create);

export default router;
