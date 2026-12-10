import { NextResponse } from 'next/server';

// Admin-managed redirects (CMS → Redirects), cached 5 min per server instance
const API = process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';
let cache = { at: 0, map: new Map() };

async function redirects() {
  const flushed = globalThis.__redirectsFlushedAt || 0; // set by /api/revalidate (admin "Clear all cache")
  if (Date.now() - cache.at < 300000 && cache.at > flushed) return cache.map;
  try {
    const res = await fetch(`${API}/customer/redirects`, { signal: AbortSignal.timeout(3000) });
    const body = await res.json();
    cache = { at: Date.now(), map: new Map((body.data || []).map((r) => [r.from.replace(/\/$/, '') || '/', r])) };
  } catch { cache.at = Date.now() - 240000; } // retry in 1 min
  return cache.map;
}

export async function proxy(req) {
  const path = req.nextUrl.pathname.replace(/\/$/, '') || '/';
  const hit = (await redirects()).get(path);
  if (hit && hit.to) return NextResponse.redirect(new URL(hit.to, req.url), hit.code === 302 ? 302 : 301);
  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/|api/|favicon|icon|robots.txt|sitemap.xml|manifest.webmanifest|.*\\.(?:png|jpg|jpeg|svg|webp|gif|ico|css|js|txt|xml)$).*)'] };
