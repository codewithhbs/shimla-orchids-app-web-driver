import { Router } from 'express';
import * as s from '../../controllers/admin/site.controller.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import * as ota from '../../controllers/ota.controller.js';

const router = Router();

// Website content (logo, contacts, social, stats, hero, partner page...)
router.get('/site-config', can('cms.read'), s.site.get);
router.get('/site-config/defaults', can('cms.read'), s.site.defaults);
router.put('/site-config', can('cms.write'), globalOnly, validate({ body: s.siteSchema }), s.site.save);

// Third-party keys: super admin / settings
router.get('/integrations', can('settings.write'), globalOnly, s.integrations.list);
router.get('/integrations/:name', can('settings.write'), globalOnly, s.integrations.get);
router.put('/integrations/:name', can('settings.write'), globalOnly, s.integrations.save);
router.post('/integrations/:name/test', can('settings.write'), globalOnly, s.integrations.test);

// Contact + delivery partner leads
router.get('/enquiries', can('support.read'), globalOnly, s.enquiries.list);
router.get('/enquiries/stats', can('support.read'), globalOnly, s.enquiries.stats);
router.get('/enquiries/:id', can('support.read'), globalOnly, s.enquiries.get);
router.patch('/enquiries/:id', can('support.write'), globalOnly, validate({ body: s.enquiryUpdateSchema }), s.enquiries.update);
router.delete('/enquiries/:id', can('support.write'), globalOnly, s.enquiries.remove);

// Self-hosted OTA releases (publishing itself happens via /api/v1/ota/publish with the deploy token)
router.get('/ota/releases', can('settings.write'), globalOnly, ota.list);
router.patch('/ota/releases/:id', can('settings.write'), globalOnly, validate({ body: ota.schemas.update }), ota.update);
router.delete('/ota/releases/:id', can('settings.write'), globalOnly, ota.remove);

export default router;
