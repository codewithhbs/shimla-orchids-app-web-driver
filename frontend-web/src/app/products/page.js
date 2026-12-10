import { sget, seoFor } from '@/lib/server';
import ProductBrowser from './ProductBrowser';

export const revalidate = 60;

const flat = (tree, depth = 0) => tree.flatMap((c) => [{ ...c, depth }, ...flat(c.children || [], depth + 1)]);

export async function generateMetadata({ searchParams }) {
  const sp = await searchParams;
  const base = await seoFor('/products');
  if (sp.category) {
    const cats = flat((await sget('/categories', { revalidate: 300 }))?.data || []);
    const c = cats.find((x) => x.slug === sp.category);
    if (c) return { ...base, title: c.seo?.title || `Buy ${c.name} online`, description: c.seo?.description || base.description, alternates: { canonical: `/products?category=${c.slug}` } };
  }
  return { ...base, title: sp.q ? `Search: ${sp.q}` : base.title || 'Shop fresh fruits & vegetables' };
}

export default async function ProductsPage({ searchParams }) {
  const sp = await searchParams;
  const cats = flat((await sget('/categories', { revalidate: 300 }))?.data || []);
  const current = cats.find((c) => c.slug === sp.category || c._id === sp.categoryId) || null;
  const params = { ...(current && { category: current._id }), ...(sp.q && { q: sp.q }) };
  const first = await sget('/products', { params: { ...params, limit: 24 } });
  return <ProductBrowser categories={cats} current={current} q={sp.q || ''} initial={first?.data || []} total={first?.meta?.total || 0} initialStore={first?.meta?.store} />;
}
