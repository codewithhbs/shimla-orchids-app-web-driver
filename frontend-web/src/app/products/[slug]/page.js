import { notFound } from 'next/navigation';
import { sget, getSite } from '@/lib/server';
import { img } from '@/lib/format';
import ProductView from './ProductView';

export const revalidate = 60;

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const r = await sget(`/products/${slug}`);
  if (!r?.data) return { title: 'Product not found' };
  const p = r.data;
  const desc = p.seo?.description || (p.description || '').replace(/<[^>]+>/g, '').slice(0, 160);
  return {
    title: p.seo?.title || `${p.name} – buy online`, description: desc, keywords: p.seo?.keywords,
    alternates: { canonical: `/products/${p.slug}` },
    openGraph: { images: img(p.images?.[0]) ? [p.images[0]] : undefined, title: p.name, description: desc },
  };
}

export default async function ProductPage({ params }) {
  const { slug } = await params;
  const [r, site] = await Promise.all([sget(`/products/${slug}`), getSite()]);
  if (!r?.data) notFound();
  const p = r.data;
  const v = p.variants?.[0];
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.name, image: (p.images || []).filter((x) => img(x)), description: (p.description || '').replace(/<[^>]+>/g, '').slice(0, 500),
    brand: { '@type': 'Brand', name: site.brand.name }, category: p.category?.name,
    ...(v && { offers: { '@type': 'Offer', priceCurrency: 'INR', price: (v.price / 100).toFixed(2), availability: v.available ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock' } }),
    ...(p.reviews?.length && { aggregateRating: { '@type': 'AggregateRating', ratingValue: (p.reviews.reduce((s, x) => s + x.rating, 0) / p.reviews.length).toFixed(1), reviewCount: p.reviews.length } }),
  };
  const related = p.category ? await sget('/products', { params: { category: p.category._id, limit: 6 } }) : null;
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <ProductView initial={p} related={(related?.data || []).filter((x) => x._id !== p._id).slice(0, 5)} relatedStore={related?.meta?.store} />
    </>
  );
}
