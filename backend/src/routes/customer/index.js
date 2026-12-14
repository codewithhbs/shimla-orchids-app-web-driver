import { Router } from 'express';
import * as authC from '../../controllers/customer/auth.controller.js';
import * as catalog from '../../controllers/customer/catalog.controller.js';
import * as address from '../../controllers/customer/address.controller.js';
import * as cart from '../../controllers/customer/cart.controller.js';
import * as order from '../../controllers/customer/order.controller.js';
import * as payment from '../../controllers/customer/payment.controller.js';
import * as support from '../../controllers/customer/support.controller.js';
import * as content from '../../controllers/customer/content.controller.js';
import * as appC from '../../controllers/customer/app.controller.js';
import * as mapsC from '../../controllers/shared/maps.controller.js';
import * as site from '../../controllers/customer/site.controller.js';
import { auth, allow, optionalAuth } from '../../middlewares/auth.js';
import { validate } from '../../middlewares/validate.js';
import { limiter } from '../../middlewares/rateLimit.js';
import * as extras from '../../controllers/customer/extras.controller.js';
import { upload, imageUpload } from '../../middlewares/upload.js';
import { maintenance } from '../../middlewares/maintenance.js';
import { appStatus } from '../../services/maintenance.js';
import { ok } from '../../utils/response.js';
import * as vendor from '../../controllers/customer/vendor.controller.js';

const router = Router();
const otpLimit = limiter('customer-otp', 10);
const body = (schema) => validate({ body: schema });
const me = [auth, allow('customer')];
const geoLimit = limiter('maps', 120, 60000); // 120/min per IP

// Maintenance status is always reachable; everything else is blocked while it is on
router.get('/app-status', async (req, res) => ok(res, await appStatus('customer')));
router.use(maintenance('customer'));

// Public
router.post('/auth/send-otp', otpLimit, body(authC.schemas.send), authC.sendOtp);
router.post('/auth/verify-otp', otpLimit, body(authC.schemas.verify), authC.verifyOtp);
router.post('/auth/refresh', body(authC.schemas.refresh), authC.refresh);
router.post('/payments/webhook', payment.webhook);
router.get('/serviceability', catalog.serviceability);
router.get('/home', catalog.home);

router.get('/categories', catalog.categories);
router.get('/products', catalog.products);
router.get('/search/suggest', limiter('suggest', 120, 60000), catalog.suggest);
router.get('/products/:slug', catalog.product);
router.get('/delivery-slots', catalog.slots);
router.get('/pages/:slug', content.page);
router.get('/blogs', content.blogs);
router.get('/blogs/:slug', content.blog);
router.get('/faqs', content.faqs);
router.get('/menus', content.menus);
router.get('/seo', content.seo);
router.get('/redirects', content.redirects);
router.get('/settings', content.settings);
router.get('/app-config', appC.config);
router.get('/site-config', site.config);
router.post('/enquiries', limiter('enquiry', 5), optionalAuth, body(site.enquirySchema), site.createEnquiry);
router.post('/location-consent', limiter('location-consent', 60), optionalAuth, body(appC.consentSchema), appC.saveConsent);
mapsC.routes(router, [geoLimit]);

// Logged in customer
router.get('/me', me, authC.me);
router.patch('/me', me, body(authC.schemas.profile), authC.updateMe);
router.delete('/me', me, authC.deleteAccount);
router.post('/me/device', me, body(authC.schemas.device), authC.registerDevice);
router.post('/auth/logout', me, authC.logout);
router.post('/auth/logout-all', me, authC.logoutAll);

router.get('/me/recently-bought', me, catalog.recentlyBought);

// Bulk orders (approved vendors only)
const bulk = [...me, vendor.onlyVendor];
router.get('/me/vendor-status', me, vendor.status);
router.post('/me/vendor-register', me, limiter('vendor-register', 5, 60000), body(vendor.schemas.register), vendor.register);
router.get('/vendor/me', bulk, vendor.me);
router.get('/vendor/account', bulk, vendor.account);
router.get('/vendor/orders', bulk, vendor.orders);
router.post('/vendor/pay', bulk, body(vendor.schemas.pay), vendor.payDues);
router.post('/vendor/pay/verify', bulk, body(vendor.schemas.verify), vendor.verifyDues);
router.get('/vendor/catalog', bulk, vendor.catalog);
router.post('/vendor/quote', bulk, body(vendor.schemas.quote), vendor.bulkQuote);
router.post('/vendor/orders', bulk, body(vendor.schemas.order), vendor.createOrder);

router.get('/addresses', me, address.list);
router.post('/addresses', me, body(address.schemas.create), address.create);
router.patch('/addresses/:id', me, body(address.schemas.update), address.update);
router.delete('/addresses/:id', me, address.remove);

router.get('/cart', me, cart.get);
router.put('/cart/items', me, vendor.retailOnly, body(cart.schemas.item), cart.setItem);
router.delete('/cart', me, cart.clear);
router.post('/checkout/quote', me, vendor.retailOnly, body(cart.schemas.quote), cart.checkoutQuote);

router.post('/orders', me, vendor.retailOnly, body(order.schemas.create), order.create);
router.get('/orders', me, order.list);
router.get('/orders/:id', me, order.get);
router.get('/orders/:id/track', me, order.track);
router.get('/orders/:id/invoice', me, order.invoice);
router.post('/orders/:id/pay', me, order.pay);
router.post('/orders/:id/cancel', me, body(order.schemas.cancel), order.cancel);
router.get('/orders/:id/refund-options', me, order.refundOptions);
router.post('/orders/:id/refunds', me, body(order.schemas.refund), order.refund);
router.post('/orders/:id/review', me, body(order.schemas.review), order.review);
router.post('/payments/verify', me, body(payment.verifySchema), payment.verify);

router.get('/wishlist', me, extras.wishlist);
router.post('/wishlist', me, body(extras.schemas.wish), extras.addWish);
router.delete('/wishlist/:product', me, extras.removeWish);
router.get('/coupons', extras.coupons);
router.get('/wallet', me, extras.wallet);
router.post('/wallet/topup', me, body(extras.schemas.topup), extras.topup);
router.post('/wallet/verify', me, body(extras.schemas.verify), extras.verifyTopup);
router.post('/me/avatar', me, imageUpload.single('file'), extras.avatar);
router.get('/tickets', me, support.list);
router.post('/tickets', me, body(support.schemas.create), support.create);
router.get('/tickets/:id', me, support.get);
router.post('/tickets/:id/reply', me, imageUpload.single('file'), body(support.schemas.reply), support.reply);
router.get('/notifications', me, support.notifications);
router.post('/notifications/read-all', me, support.readAll);
router.delete('/notifications/:id', me, support.removeNotification);

export default router;
