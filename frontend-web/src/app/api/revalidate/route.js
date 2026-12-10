import { revalidatePath } from 'next/cache';
import { timingSafeEqual } from 'node:crypto';

// Called by the backend when admin presses "Clear all cache": drops every cached page + fetch result,
// so new products, prices, banners, CMS pages and settings show up immediately.
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export async function POST(req) {
  const secret = process.env.REVALIDATE_SECRET || '';
  const given = req.headers.get('x-revalidate-secret') || '';
  if (!secret || !same(given, secret)) return Response.json({ ok: false }, { status: 401 });
  revalidatePath('/', 'layout');
  globalThis.__redirectsFlushedAt = Date.now(); // proxy.js reloads admin redirects too
  return Response.json({ ok: true, at: Date.now() });
}

export const dynamic = 'force-dynamic';
