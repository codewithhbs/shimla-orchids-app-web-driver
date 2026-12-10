import { Router } from 'express';
import * as a from '../../controllers/admin/app.controller.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as mapsC from '../../controllers/shared/maps.controller.js';

const router = Router();
const body = (s) => validate({ body: s });

// Onboarding (cms permission)
router.get('/onboarding/slides', can('cms.read'), a.slides.list);
router.post('/onboarding/slides', can('cms.write'), globalOnly, body(a.slideSchema), a.slides.create);
router.put('/onboarding/slides/reorder', can('cms.write'), globalOnly, body(a.reorderSchema), a.slides.reorder);
router.get('/onboarding/slides/:id', can('cms.read'), a.slides.get);
router.patch('/onboarding/slides/:id', can('cms.write'), globalOnly, body(a.slideUpdateSchema), a.slides.update);
router.delete('/onboarding/slides/:id', can('cms.write'), globalOnly, a.slides.remove);
router.get('/onboarding/config', can('cms.read'), a.onboarding.get);
router.put('/onboarding/config', can('cms.write'), globalOnly, body(a.onboardingSchema), a.onboarding.save);

// Google Maps (settings permission)
router.get('/maps', can('settings.read'), globalOnly, a.maps.get);
router.put('/maps', can('settings.write'), globalOnly, body(a.mapsSchema), a.maps.save);
router.post('/maps/test', can('settings.write'), globalOnly, a.maps.test);
// Maintenance mode for customer + driver apps
router.get('/maintenance', can('settings.read'), globalOnly, a.maintenanceMode.get);
router.put('/maintenance', can('settings.write'), globalOnly, body(a.maintenanceSchema), a.maintenanceMode.save);

// Cache + background jobs
router.get('/system/cache', can('settings.read'), globalOnly, a.system.cache);
router.post('/system/cache/clear', can('settings.write'), globalOnly, a.system.clearCache);
router.get('/system/queues', can('settings.read'), globalOnly, a.system.queues);
router.post('/system/queues/:name/retry', can('settings.write'), globalOnly, a.system.retryFailed);

mapsC.routes(router); // any staff: store picker, manual orders

// Location permission log (customers permission)
router.get('/location-consents', can('customers.read'), globalOnly, a.consents.list);
router.get('/location-consents/stats', can('customers.read'), globalOnly, a.consents.stats);
router.get('/location-consents/points', can('customers.read'), globalOnly, a.consents.points);
router.get('/location-consents/export', can('customers.read'), globalOnly, a.consents.exportCsv);
router.get('/location-consents/:id', can('customers.read'), globalOnly, a.consents.get);

export default router;
