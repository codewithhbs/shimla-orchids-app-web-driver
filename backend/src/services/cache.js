import { redis, createRedis } from '../config/redis.js';
import { logger } from '../config/logger.js';

// One place to wipe every cache so admin changes show up everywhere at once:
//  1. Redis cache keys cache:* and maps:* (sessions, OTPs, locks, queues, rider presence/route are never touched)
//  2. In-process memos of every API server + worker (via Redis pub/sub)
//  3. Website (Next.js data cache) through its /api/revalidate hook
//  4. Open customer/driver apps + admin panels (socket "app:refresh" -> SWR refetch)
export const CACHE_PATTERNS = ['cache:*', 'maps:*'];
const CHANNEL = 'cache:flush';

const local = new Set();
// Modules with in-memory caches register a reset function here
export const onCacheFlush = (fn) => { local.add(fn); return () => local.delete(fn); };
const runLocal = () => { for (const fn of local) { try { fn(); } catch (err) { logger.warn({ err }, 'Local cache reset failed'); } } };

let sub;
// Call once per process (server.js, worker.js)
export function startCacheBus() {
  if (sub) return;
  sub = createRedis();
  sub.subscribe(CHANNEL).catch((err) => logger.error({ err }, 'Cache bus subscribe failed'));
  sub.on('message', (ch) => { if (ch === CHANNEL) runLocal(); });
}
export const stopCacheBus = () => sub?.quit().catch(() => {});

async function deletePattern(pattern) {
  let cursor = '0';
  let count = 0;
  do {
    const [next, keys] = await redis.scan(cursor, 'MATCH', pattern, 'COUNT', 1000);
    if (keys.length) count += await redis.unlink(...keys);
    cursor = next;
  } while (cursor !== '0');
  return count;
}

async function revalidateWebsite() {
  const url = process.env.WEB_REVALIDATE_URL;
  const secret = process.env.WEB_REVALIDATE_SECRET;
  if (!url || !secret) return { ok: false, skipped: 'WEB_REVALIDATE_URL / WEB_REVALIDATE_SECRET not set' };
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'x-revalidate-secret': secret }, signal: AbortSignal.timeout(8000) });
    return { ok: res.ok, status: res.status };
  } catch (err) {
    return { ok: false, error: err.message };
  }
}

export async function clearAllCaches({ notifyClients } = {}) {
  const redisKeys = {};
  for (const p of CACHE_PATTERNS) redisKeys[p] = await deletePattern(p);
  runLocal();
  const processes = await redis.publish(CHANNEL, String(Date.now())).catch(() => 0);
  const website = await revalidateWebsite();
  if (notifyClients) notifyClients();
  return { redisKeys, deleted: Object.values(redisKeys).reduce((a, b) => a + b, 0), processes, website, at: new Date() };
}

// For the admin page: how many keys each cache holds right now
export async function cacheStats() {
  const out = {};
  for (const p of CACHE_PATTERNS) {
    let cursor = '0';
    let n = 0;
    do {
      const [next, keys] = await redis.scan(cursor, 'MATCH', p, 'COUNT', 1000);
      n += keys.length;
      cursor = next;
    } while (cursor !== '0' && n < 100000);
    out[p] = n;
  }
  return out;
}
