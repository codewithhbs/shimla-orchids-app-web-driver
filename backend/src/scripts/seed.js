import 'dotenv/config';
import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import * as M from '../models/index.js';

const rs = (n) => Math.round(n * 100); // rupees -> paise
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const img = (s) => `seed/${s}.webp`;

// Insert only if missing, so re-running is safe
async function upsert(Model, filter, data = {}) {
  return (await Model.findOne(filter)) || Model.create({ ...filter, ...data });
}

// [name, unit options [label, unit, qty, mrp, price]]
const KG = (p) => [['500 g', 'g', 500, Math.ceil(p * 0.6), Math.ceil(p * 0.52)], ['1 kg', 'kg', 1, Math.ceil(p * 1.15), p]];
const G = (p) => [['100 g', 'g', 100, Math.ceil(p * 1.2), p], ['250 g', 'g', 250, Math.ceil(p * 2.8), Math.ceil(p * 2.3)]];
const ONE = (label, unit, p) => [[label, unit, 1, Math.ceil(p * 1.2), p]];

const CATALOG = {
  Vegetables: {
    'Daily Vegetables': [['Potato', KG(35)], ['Onion', KG(40)], ['Tomato', KG(45)], ['Cauliflower', ONE('1 piece', 'piece', 40)], ['Cabbage', ONE('1 piece', 'piece', 35)], ['Brinjal', KG(50)], ['Lady Finger', KG(60)], ['Carrot', KG(55)], ['Cucumber', KG(40)], ['Bottle Gourd', ONE('1 piece', 'piece', 30)]],
    'Leafy & Herbs': [['Spinach', ONE('1 bunch', 'bunch', 25)], ['Coriander', ONE('1 bunch', 'bunch', 15)], ['Mint', ONE('1 bunch', 'bunch', 15)], ['Fenugreek Leaves', ONE('1 bunch', 'bunch', 25)], ['Green Chilli', G(15)], ['Ginger', G(20)], ['Garlic', G(30)]],
    'Hill & Exotic Vegetables': [['Green Peas', KG(90)], ['Capsicum', KG(80)], ['French Beans', KG(85)], ['Broccoli', ONE('1 piece', 'piece', 70)], ['Mushroom', ONE('200 g pack', 'pack', 55)]],
  },
  Fruits: {
    'Daily Fruits': [['Banana', ONE('6 pcs pack', 'pack', 45)], ['Papaya', ONE('1 piece', 'piece', 60)], ['Guava', KG(80)], ['Watermelon', ONE('1 piece', 'piece', 90)]],
    'Himachal Fruits': [['Shimla Apple', KG(160)], ['Pear', KG(120)], ['Plum', KG(140)], ['Kiwi', ONE('3 pcs pack', 'pack', 90)]],
    'Citrus & Premium': [['Orange', KG(90)], ['Mosambi', KG(80)], ['Lemon', G(15)], ['Pomegranate', KG(180)], ['Grapes', KG(110)]],
  },
};

export async function seed() {
  const adminMobile = process.env.ADMIN_MOBILE || '9000000001';
  const pincodes = (process.env.STORE_PINCODES || '171001').split(',').map((s) => s.trim());
  const here = { type: 'Point', coordinates: [77.1734, 31.1048] };

  // Users and roles
  const role = await upsert(M.Role, { name: 'Super Admin' }, { permissions: ['*'] });
  const admin = await upsert(M.User, { mobile: adminMobile }, { type: 'staff', name: 'Admin', role: role._id });
  if (admin.type !== 'staff') throw new Error('ADMIN_MOBILE already belongs to a non-staff user');
  if (!admin.role) { admin.role = role._id; await admin.save(); }
  const customer = await upsert(M.User, { mobile: '9000000002' }, { type: 'customer', name: 'Demo Customer' });
  const driver = await upsert(M.User, { mobile: '9000000003' }, { type: 'driver', name: 'Demo Driver', createdBy: admin._id });

  // Vendor, store, area
  const vendor = await upsert(M.Vendor, { mobile: '9000000004' }, { name: 'Demo Vendor', createdBy: admin._id });
  const store = await upsert(M.Store, { isDefault: true }, { name: 'Shimla Orchids Main', code: 'MAIN', type: 'main', vendor: vendor._id, location: here, manager: admin._id });
  const area = await upsert(M.ServiceArea, { store: store._id, name: 'Main Area' }, { pincodes, deliveryCharge: rs(30), freeDeliveryAbove: rs(499), minOrder: rs(99) });
  const date = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const slot = await upsert(M.DeliverySlot, { store: store._id, date, start: '10:00' }, { end: '12:00' });
  await upsert(M.DriverProfile, { user: driver._id }, { store: store._id, vehicleType: 'bike', isVerified: true, isOnline: true, createdBy: admin._id });
  const address = await upsert(M.Address, { user: customer._id, label: 'Home' }, { name: 'Demo Customer', mobile: customer.mobile, line1: 'Demo address, Mall Road', city: 'Shimla', state: 'Himachal Pradesh', pincode: pincodes[0], location: here, serviceArea: area._id, isDefault: true });
  await upsert(M.Device, { token: 'demo-token-customer' }, { user: customer._id, app: 'customer', platform: 'android' });

  // Catalog: vegetables and fruits only
  const items = [];
  const categories = {};
  let order = 0;
  for (const [rootName, subs] of Object.entries(CATALOG)) {
    const root = await upsert(M.Category, { slug: slug(rootName) }, { name: rootName, image: img(slug(rootName)), sortOrder: order++ });
    categories[rootName] = root;
    for (const [subName, products] of Object.entries(subs)) {
      const sub = await upsert(M.Category, { slug: slug(subName) }, { name: subName, parent: root._id, sortOrder: order++ });
      for (const [name, variants] of products) {
        const s = slug(name);
        const product = await upsert(M.Product, { slug: s }, { name: `${name}`, category: sub._id, vendor: vendor._id, description: `Fresh ${name.toLowerCase()}`, hsnCode: rootName === 'Vegetables' ? '07' : '08', images: [img(s)], attributes: { type: rootName.toLowerCase() }, seo: { title: `Buy Fresh ${name} Online | Shimla Orchids` } });
        for (const [label, unit, quantity, mrp, price] of variants) {
          const variant = await upsert(M.ProductVariant, { sku: `${s}-${slug(label)}`.toUpperCase() }, { product: product._id, label, unit, quantity });
          const inventory = await upsert(M.Inventory, { store: store._id, variant: variant._id }, { mrp: rs(mrp), price: rs(price), stock: 100 });
          await upsert(M.StockMovement, { inventory: inventory._id, note: 'Opening stock' }, { type: 'adjustment', quantity: 100, by: admin._id });
          items.push({ product, variant, inventory });
        }
      }
    }
  }
  const first = items[0];
  const price = first.inventory.price;

  // Supplier and purchase
  const supplier = await upsert(M.Supplier, { mobile: '9000000005' }, { name: 'Demo Supplier', products: [{ variant: first.variant._id, purchasePrice: rs(14) }], createdBy: admin._id });
  const po = await upsert(M.PurchaseOrder, { number: 'PO-DEMO-1' }, { supplier: supplier._id, store: store._id, items: [{ variant: first.variant._id, quantity: 50, received: 50, purchasePrice: rs(14) }], total: rs(700), status: 'received', createdBy: admin._id });
  await upsert(M.SupplierPayment, { reference: 'DEMO-PAY-1' }, { supplier: supplier._id, purchaseOrder: po._id, amount: rs(700), mode: 'upi', createdBy: admin._id });

  // Shopping
  const coupon = await upsert(M.Coupon, { code: 'FRESH10' }, { type: 'percent', value: 10, maxDiscount: rs(50), minOrder: rs(199), stores: [store._id], categories: [categories.Vegetables._id] });
  await upsert(M.Cart, { user: customer._id }, { store: store._id, items: [{ variant: first.variant._id, quantity: 2 }] });
  const total = price * 2 + rs(30);
  const demo = await upsert(M.Order, { number: 'SO-DEMO-1' }, {
    user: customer._id, store: store._id,
    items: [{ variant: first.variant._id, name: first.product.name, label: first.variant.label, price, quantity: 2, total: price * 2 }],
    address: address._id,
    addressSnapshot: { name: address.name, mobile: address.mobile, line1: address.line1, pincode: address.pincode, location: here },
    slot: slot._id, subtotal: price * 2, deliveryCharge: rs(30), total,
    paymentMethod: 'cod', paymentStatus: 'paid', status: 'delivered',
    statusHistory: [{ status: 'placed', by: customer._id }, { status: 'delivered', by: driver._id }],
  });
  const payment = await upsert(M.Payment, { order: demo._id }, { user: customer._id, method: 'cod', amount: total, status: 'paid', collectedBy: driver._id });
  await upsert(M.Refund, { order: demo._id }, { payment: payment._id, user: customer._id, amount: price, reason: 'Demo refund request' });
  const delivery = await upsert(M.Delivery, { order: demo._id }, { store: store._id, driver: driver._id, assignedBy: admin._id, status: 'delivered', deliveredAt: new Date() });
  await upsert(M.DriverEarning, { delivery: delivery._id }, { driver: driver._id, amount: rs(30) });
  await upsert(M.Review, { user: customer._id, order: demo._id, product: first.product._id }, { rating: 5, comment: '[DEMO] Sample review' });
  await upsert(M.SupportTicket, { user: customer._id, subject: '[DEMO] Sample ticket' }, { order: demo._id, messages: [{ sender: customer._id, text: 'Demo message' }] });
  await upsert(M.Notification, { user: customer._id, order: demo._id, title: 'Order delivered' }, { type: 'order', body: 'Demo order delivered' });
  await upsert(M.AuditLog, { action: 'seed.run', by: admin._id }, { entity: 'Order', entityId: demo._id });

  await upsert(M.Counter, { key: 'invoice:demo' });

  // CMS
  await upsert(M.Banner, { title: 'Fresh from Himachal' }, { image: img('banner-fruits'), category: categories.Fruits._id, store: store._id });
  for (const title of ['About Us', 'Privacy Policy', 'Terms and Conditions', 'Refund Policy']) {
    await upsert(M.Page, { slug: slug(title) }, { title, content: `<p>${title} content goes here.</p>`, status: 'draft', showInFooter: true, updatedBy: admin._id });
  }
  const blogCat = await upsert(M.BlogCategory, { slug: 'healthy-living' }, { name: 'Healthy Living' });
  await upsert(M.Blog, { slug: 'how-to-store-fresh-vegetables' }, { title: 'How to Store Fresh Vegetables', content: '<p>Keep leafy greens dry and refrigerated.</p>', category: blogCat._id, author: admin._id, products: [first.product._id], status: 'published', publishedAt: new Date() });
  await upsert(M.SeoMeta, { path: '/' }, { seo: { title: 'Shimla Orchids | Fresh Fruits and Vegetables', description: 'Order fresh fruits and vegetables online.' } });
  await upsert(M.Redirect, { from: '/shop' }, { to: '/categories' });
  const settings = [
    ['site_name', 'general', 'Shimla Orchids', true], ['currency', 'general', 'INR', true],
    ['support_mobile', 'contact', adminMobile, false], ['cod_enabled', 'payment', true, true],
    ['delivery_open', 'delivery', true, true],
    ['driver_earning', 'delivery', rs(30), false], ['business_state', 'general', 'Himachal Pradesh', false],
    ['delivery_tax_percent', 'payment', 0, false], ['coupon_borne_by', 'payment', 'vendor', false], ['business_name', 'general', 'Shimla Orchids', false],
    ['business_address', 'general', 'Shimla, Himachal Pradesh', false],
    ['slot_template', 'delivery', [{ start: '07:00', end: '10:00', capacity: 20 }, { start: '10:00', end: '13:00', capacity: 20 }, { start: '16:00', end: '19:00', capacity: 20 }], false], ['min_app_version', 'app', '1.0.0', true],
  ];
  for (const [key, group, value, isPublic] of settings) await upsert(M.Setting, { key, store: null }, { group, value, isPublic });
  // Onboarding (as per app design) + maps placeholder
  const slides = [
    ['Fresh Fruits Delivered to Your Doorstep', "Enjoy the goodness of nature's best fruits", 'onboarding-fruits', 'Next'],
    ['Farm-Fresh Vegetables', 'Healthy food for a healthier you', 'onboarding-vegetables', 'Next'],
    ['Fast & Reliable Delivery', 'Get your fresh produce delivered in minutes', 'onboarding-delivery', 'Get Started'],
  ];
  for (const [i, [title, subtitle, image, buttonText]] of slides.entries()) {
    await upsert(M.OnboardingSlide, { title }, { subtitle, image: img(image), buttonText, sortOrder: i, updatedBy: admin._id });
  }
  await upsert(M.Setting, { key: 'onboarding.config', store: null }, { group: 'app', value: {
    enabled: true, showSkip: true,
    splash: { logo: img('logo'), image: img('splash'), tagline: 'Eat Fresh Stay Healthy', loadingText: 'Loading Freshness...' },
    location: { enabled: true, required: false, title: 'Allow Location Access', subtitle: 'Find the best local products near you', note: 'We need your location to deliver fresh products in your area.', image: img('onboarding-location'), allowText: 'Allow Location', skipText: 'Not Now' },
  } });
  await upsert(M.Setting, { key: 'maps.google', store: null }, { group: 'app', value: { enabled: true, androidKey: '', iosKey: '', webKey: '', serverKey: '', defaultLat: 28.7041, defaultLng: 77.1025, defaultZoom: 14, country: 'in', language: 'en' } });
  await upsert(M.LocationConsent, { deviceId: 'seed-device-0001' }, { user: customer._id, status: 'granted', precise: true, platform: 'android', appVersion: '1.0.0', lat: 28.7383, lng: 77.0822, area: 'Rohini', city: 'Delhi', pincode: '110085', grantedAt: new Date(), history: [{ status: 'granted', source: 'onboarding' }] });
  await upsert(M.LocationConsent, { deviceId: 'seed-device-0002' }, { status: 'skipped', platform: 'ios', appVersion: '1.0.0', history: [{ status: 'skipped', source: 'onboarding' }] });
  await upsert(M.Faq, { question: 'Which areas do you deliver to?' }, { answer: 'Enter your PIN code in the app to check.' });
  await upsert(M.Menu, { location: 'footer' }, { items: [{ label: 'About Us', url: '/about-us' }, { label: 'Privacy Policy', url: '/privacy-policy' }] });
  await upsert(M.Media, { key: img('banner-fruits') }, { url: `${process.env.R2_PUBLIC_URL || 'https://cdn.example.com'}/${img('banner-fruits')}`, alt: 'Fresh fruits', mimeType: 'image/webp', uploadedBy: admin._id });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.env.NODE_ENV === 'production') {
    console.error('Demo seed is blocked in production');
    process.exit(1);
  }
  try {
    await mongoose.connect(process.env.MONGO_URI);
    await Promise.all(Object.values(M).map((m) => m.init()));
    await seed();
    for (const [name, m] of Object.entries(M)) console.log(name.padEnd(18), await m.countDocuments());
  } catch (err) {
    console.error(err);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}
