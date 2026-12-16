// First setup of a live database. No demo data. Safe to re-run
// Usage: npm run init   (needs ADMIN_MOBILE, STORE_PINCODES in .env)
import 'dotenv/config';
import mongoose from 'mongoose';
import { Role, User, Store, ServiceArea, Setting } from '../models/index.js';
import { createIndexes } from './indexes.js';
import { hashPassword } from '../utils/password.js';

const upsert = async (Model, filter, data) => (await Model.findOne(filter)) || Model.create({ ...filter, ...data });

try {
  const { MONGO_URI, ADMIN_MOBILE, STORE_PINCODES } = process.env;
  if (!/^[6-9]\d{9}$/.test(ADMIN_MOBILE || '')) throw new Error('Set a valid ADMIN_MOBILE in .env');
  const pincodes = (STORE_PINCODES || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (!pincodes.length || !pincodes.every((p) => /^\d{6}$/.test(p))) throw new Error('Set STORE_PINCODES in .env');

  await mongoose.connect(MONGO_URI, { autoIndex: false });
  await createIndexes();

  const role = await upsert(Role, { name: 'Super Admin' }, { permissions: ['*'] });
  const admin = await upsert(User, { mobile: ADMIN_MOBILE }, { type: 'staff', name: 'Admin', role: role._id });
  if (admin.type !== 'staff') throw new Error('ADMIN_MOBILE already belongs to a non-staff user');
  if (!admin.role) { admin.role = role._id; await admin.save(); }
  if (process.env.ADMIN_PASSWORD) { // set/reset admin password: ADMIN_PASSWORD='...' npm run init
    if (process.env.ADMIN_PASSWORD.length < 8) throw new Error('ADMIN_PASSWORD min 8 chars');
    await User.updateOne({ _id: admin._id }, { passwordHash: await hashPassword(process.env.ADMIN_PASSWORD) });
  }

  const store = await upsert(Store, { isDefault: true }, { name: 'Shimla Orchids Main', code: 'MAIN', type: 'main' });
  if (!(await ServiceArea.exists({ store: store._id }))) await ServiceArea.create({ store: store._id, name: 'Main Area', pincodes });

  const settings = [
    ['site_name', 'general', 'Shimla Orchids', true], ['business_name', 'general', 'Shimla Orchids', false],
    ['business_state', 'general', 'Himachal Pradesh', false], ['delivery_open', 'delivery', true, true],
    ['cod_enabled', 'payment', true, true], ['delivery_tax_percent', 'payment', 0, false],
    ['coupon_borne_by', 'payment', 'vendor', false], ['driver_earning', 'delivery', 3000, false],
    ['refund_window_hours', 'order', 48, false], // customers can request an item refund this long after delivery
    ['slot_template', 'delivery', [{ start: '07:00', end: '10:00', capacity: 20 }, { start: '16:00', end: '19:00', capacity: 20 }], false],
  ];
  for (const [key, group, value, isPublic] of settings) await upsert(Setting, { key, store: null }, { group, value, isPublic });
  console.log(`Ready. Admin: ${ADMIN_MOBILE}`);
} catch (err) {
  console.error(err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
