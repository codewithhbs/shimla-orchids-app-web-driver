import 'server-only';
import { SITE_FALLBACK } from './siteFallback.js';

const BASE = process.env.API_URL_INTERNAL || process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000/api/v1';

// Server-side GET to /customer/*. Returns data or null (site keeps working if API is down)
export async function sget(path, { revalidate = 60, params } = {}) {
  const url = new URL(`${BASE}/customer${path}`);
  Object.entries(params || {}).forEach(([k, v]) => v != null && v !== '' && url.searchParams.set(k, v));
  try {
    const res = await fetch(url, { next: { revalidate }, signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    const body = await res.json();
    return { data: body.data, meta: body.meta };
  } catch {
    return null;
  }
}

export async function getSite() {
  const r = await sget('/site-config', { revalidate: 60 });
  if (!r?.data) return SITE_FALLBACK;
  const out = { ...SITE_FALLBACK };
  for (const [k, v] of Object.entries(r.data)) {
    const base = SITE_FALLBACK[k];
    out[k] = base && v && typeof v === 'object' && !Array.isArray(v) && typeof base === 'object' && !Array.isArray(base) ? { ...base, ...v } : v;
  }
  return out;
}

export async function seoFor(path) {
  const [site, seo] = await Promise.all([getSite(), sget('/seo', { params: { path }, revalidate: 300 })]);
  const s = seo?.data?.seo || {};
  return {
    title: s.title || undefined,
    description: s.description || site.seo?.description,
    keywords: s.keywords || site.seo?.keywords,
    openGraph: (s.ogImage || s.ogTitle) ? { title: s.ogTitle || s.title, description: s.ogDescription || s.description, images: s.ogImage ? [s.ogImage] : undefined } : undefined,
    alternates: s.canonicalUrl ? { canonical: s.canonicalUrl } : undefined,
    robots: (s.noIndex || s.noFollow) ? { index: !s.noIndex, follow: !s.noFollow } : undefined,
  };
}

// Map a document's own seo block to Next metadata
export function docMeta(doc, fallbackTitle, fallbackDesc) {
  const s = doc?.seo || {};
  return {
    title: s.title || fallbackTitle,
    description: s.description || fallbackDesc,
    keywords: s.keywords?.length ? s.keywords : undefined,
    openGraph: { title: s.ogTitle || s.title || fallbackTitle, description: s.ogDescription || s.description || fallbackDesc, images: s.ogImage ? [s.ogImage] : undefined },
    alternates: s.canonicalUrl ? { canonical: s.canonicalUrl } : undefined,
    robots: (s.noIndex || s.noFollow) ? { index: !s.noIndex, follow: !s.noFollow } : undefined,
  };
}
