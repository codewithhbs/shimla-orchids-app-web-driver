import { messaging } from '../config/firebase.js';
import { Device, Notification, User } from '../models/index.js';
import { queues } from '../queues/index.js';

// Queue "notification", three jobs:
//  notify    { userIds, app, title, body, order, type, link, image, alert, data }  inbox rows + push (one user or a few)
//  broadcast { app, title, body, type, link, image }                              every active user of an app, in batches
//  push      { tokens, title, body, image, alert, data }                          FCM send for up to 500 tokens
const DEAD = new Set(['messaging/registration-token-not-registered', 'messaging/invalid-registration-token']);
const BATCH = 500;

// alert=true (driver new delivery): Android gets a DATA-ONLY high priority message so the driver app's
// background handler can ring + open a full-screen screen; iOS gets a time-sensitive alert with a long sound.
function build({ title, body, image, alert, data }) {
  const payload = { ...Object.fromEntries(Object.entries(data || {}).map(([k, v]) => [k, String(v)])), title, body: body || '' };
  if (alert) {
    return {
      data: { ...payload, alert: '1' },
      android: { priority: 'high', ttl: 60 * 1000 },
      apns: {
        headers: { 'apns-priority': '10', 'apns-push-type': 'alert' },
        payload: { aps: { alert: { title, body }, sound: 'delivery_alert.wav', 'interruption-level': 'time-sensitive' } },
      },
    };
  }
  return {
    notification: { title, body, ...(image && { imageUrl: image }) },
    data: payload,
    android: { priority: 'high', notification: { channelId: 'orders', ...(image && { imageUrl: image }) } },
    apns: { payload: { aps: { sound: 'default', 'mutable-content': 1 } }, ...(image && { fcmOptions: { imageUrl: image } }) },
  };
}

async function push(job) {
  const { tokens = [] } = job.data;
  const message = build(job.data);
  let sent = 0;
  for (let i = 0; i < tokens.length; i += BATCH) {
    const batch = tokens.slice(i, i + BATCH);
    const result = await messaging().sendEachForMulticast({ tokens: batch, ...message });
    sent += result.successCount;
    const dead = batch.filter((_, n) => DEAD.has(result.responses[n].error?.code));
    if (dead.length) await Device.deleteMany({ token: { $in: dead } });
  }
  return { sent, tokens: tokens.length };
}

// Inbox rows + push for one batch of users. `key` makes it safe to retry: rows already written are not duplicated.
async function deliver(key, { userIds, app, title, body, order, type, link, image, alert, data }, priority = 5) {
  if (!(await Notification.exists({ job: key }))) {
    await Notification.insertMany(userIds.map((user) => ({ user, order, type, title, body, link, image, job: key })), { ordered: false });
  }
  const tokens = await Device.find({ user: { $in: userIds }, app }).distinct('token');
  if (!tokens.length) return 0;
  const payloadData = { ...data, type, ...(order && { orderId: String(order) }), ...(link && { link }) };
  for (let i = 0; i < tokens.length; i += BATCH) {
    await queues.notification.add('push', { tokens: tokens.slice(i, i + BATCH), title, body, image, alert: Boolean(alert), data: payloadData }, {
      jobId: `push-${key}-${i}`, priority, removeOnComplete: 1000, removeOnFail: 2000,
    });
  }
  return tokens.length;
}

const notify = (job) => deliver(`n-${job.id}`, job.data, job.data.alert ? 1 : 5).then((devices) => ({ users: job.data.userIds.length, devices }));

async function broadcast(job) {
  const { app, ...msg } = job.data;
  const total = await User.countDocuments({ type: app, isActive: true });
  let done = 0;
  let devices = 0;
  let batch = [];
  let n = 0;
  const flush = async () => {
    devices += await deliver(`b-${job.id}-${n++}`, { ...msg, app, userIds: batch }, 10);
    done += batch.length;
    batch = [];
    await job.updateProgress({ done, total });
  };
  for await (const user of User.find({ type: app, isActive: true }).select('_id').sort('_id').lean().cursor()) {
    batch.push(String(user._id));
    if (batch.length === BATCH) await flush();
  }
  if (batch.length) await flush();
  return { users: done, devices };
}

const handlers = { notify, broadcast, push };

export default async function notification(job) {
  if (!handlers[job.name]) throw new Error(`Unknown notification job: ${job.name}`);
  return handlers[job.name](job);
}
