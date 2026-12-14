import { Router } from 'express';
import * as m from '../../controllers/admin/marketing.controller.js';
import * as cms from '../../controllers/admin/cms.controller.js';
import { media } from '../../controllers/admin/media.controller.js';
import * as report from '../../controllers/admin/report.controller.js';
import * as dash from '../../controllers/admin/dashboard.controller.js';
import { globalOnly } from '../../controllers/admin/_helpers.js';
import { can } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { upload, imageUpload } from '../../middlewares/upload.js';
import { resource } from './_resource.js';

const router = Router();
const global = { guard: [globalOnly] };

router.get('/dashboard/summary', can('dashboard.read'), dash.summary);
router.get('/dashboard/sales', can('dashboard.read'), dash.sales);
router.get('/dashboard/top-products', can('dashboard.read'), dash.topProducts);
router.get('/reports/suppliers/:id', can('payments.read'), globalOnly, report.supplierLedger);
router.get('/reports/vendors/:id', can('payments.read'), globalOnly, report.vendorSettlement);
router.get('/reports/drivers', can('dashboard.read'), report.driverReport);
router.get('/reports/stock', can('inventory.read'), report.stockReport);
router.get('/orders/:id/invoice', can('orders.read'), report.invoice);
router.post('/orders/:id/invoice', can('orders.write'), report.regenerateInvoice);
router.get('/orders/:id/proof', can('orders.read'), report.proof);
router.get('/audit-logs', can('*'), globalOnly, dash.auditLogs);

router.use('/coupons', resource('marketing', m.coupons, global));
router.use('/banners', resource('marketing', m.banners));
router.use('/hero-banners', resource('marketing', m.heroBanners));
router.use('/reviews', resource('support', { list: m.reviews.list, get: m.reviews.get, remove: m.reviews.remove }, global));
router.use('/tickets', resource('support', { list: m.tickets.list, get: m.tickets.get }, global));
router.post('/tickets/:id/reply', can('support.write'), globalOnly, imageUpload.single('file'), validate({ body: m.schemas.reply }), m.tickets.reply);
router.patch('/tickets/:id/status', can('support.write'), globalOnly, validate({ body: m.schemas.ticketStatus }), m.tickets.setStatus);
router.post('/notifications/broadcast', can('marketing.write'), globalOnly, validate({ body: m.schemas.broadcast }), m.broadcast);
router.get('/notifications/broadcast/:id', can('marketing.write'), globalOnly, m.broadcastStatus);
router.get('/cart-reminder', can('marketing.read'), globalOnly, m.cartReminder.get);
router.put('/cart-reminder', can('marketing.write'), globalOnly, validate({ body: m.cartReminderSchema }), m.cartReminder.save);
router.post('/cart-reminder/run', can('marketing.write'), globalOnly, m.cartReminder.run);
router.get('/notifications', m.myNotifications);
router.post('/notifications/read-all', m.readAll);

router.use('/pages', resource('cms', cms.pages, global));
router.use('/blogs', resource('cms', cms.blogs, global));
router.use('/blog-categories', resource('cms', cms.blogCategories, global));
router.use('/seo', resource('cms', cms.seoMeta, global));
router.use('/redirects', resource('cms', cms.redirects, global));
router.use('/faqs', resource('cms', cms.faqs, global));
router.use('/menus', resource('cms', cms.menus, global));

router.get('/settings', can('settings.read'), cms.settings.list);
router.put('/settings', can('settings.write'), validate({ body: cms.settingSchema }), cms.settings.save);
router.delete('/settings/:id', can('settings.write'), cms.settings.remove);

router.get('/media', can('media.read'), media.list);
router.get('/media/presets', can('media.read'), media.presets);
router.post('/media', can('media.write'), imageUpload.single('file'), media.upload);
router.get('/media/:id', can('media.read'), media.get);
router.patch('/media/:id', can('media.write'), globalOnly, media.update);
router.delete('/media/:id', can('media.write'), globalOnly, media.remove);

export default router;
