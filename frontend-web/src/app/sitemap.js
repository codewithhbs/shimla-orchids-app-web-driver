import { sget } from '@/lib/server';

const SITE = (process.env.NEXT_PUBLIC_SITE_URL || 'http://localhost:3000').replace(/\/$/, '');
export const revalidate = 3600;

export default async function sitemap() {
  const [cats, prods, blogs] = await Promise.all([
    sget('/categories', { revalidate: 3600 }), sget('/products', { params: { limit: 100 }, revalidate: 3600 }), sget('/blogs', { params: { limit: 100 }, revalidate: 3600 }),
  ]);
  const flat = (list = []) => list.flatMap((c) => [c, ...flat(c.children)]);
  const now = new Date();
  return [
    ...['', '/products', '/blog', '/faqs', '/contact', '/delivery-partner'].map((p) => ({ url: `${SITE}${p}`, lastModified: now, changeFrequency: 'daily', priority: p ? 0.7 : 1 })),
    ...flat(cats?.data).map((c) => ({ url: `${SITE}/products?category=${c.slug}`, lastModified: now, changeFrequency: 'daily', priority: 0.8 })),
    ...(prods?.data || []).map((p) => ({ url: `${SITE}/products/${p.slug}`, lastModified: p.updatedAt ? new Date(p.updatedAt) : now, changeFrequency: 'daily', priority: 0.9 })),
    ...(blogs?.data || []).map((b) => ({ url: `${SITE}/blog/${b.slug}`, lastModified: new Date(b.updatedAt || b.publishedAt || now), changeFrequency: 'weekly', priority: 0.6 })),
  ];
}
