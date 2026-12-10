import Link from 'next/link';
import { notFound } from 'next/navigation';
import { sget, docMeta, getSite } from '@/lib/server';
import { img, date } from '@/lib/format';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const r = await sget(`/blogs/${slug}`, { revalidate: 300 });
  if (!r?.data) return {};
  const m = docMeta(r.data, r.data.title, r.data.excerpt);
  if (!m.openGraph.images && r.data.coverImage) m.openGraph.images = [r.data.coverImage];
  return m;
}

export default async function BlogPost({ params }) {
  const { slug } = await params;
  const [r, site] = await Promise.all([sget(`/blogs/${slug}`, { revalidate: 300 }), getSite()]);
  if (!r?.data) notFound();
  const b = r.data;
  const ld = { '@context': 'https://schema.org', '@type': 'BlogPosting', headline: b.title, image: b.coverImage || undefined, datePublished: b.publishedAt, dateModified: b.updatedAt, description: b.excerpt, publisher: { '@type': 'Organization', name: site.brand?.name } };
  return (
    <article className="container-x max-w-3xl py-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
      <Link href="/blog" className="text-sm font-semibold text-brand-700">← All posts</Link>
      <p className="mt-6 text-xs font-semibold uppercase tracking-wide text-brand-700">{b.category?.name || 'Blog'} · {date(b.publishedAt || b.createdAt)}</p>
      <h1 className="mt-2 text-3xl font-extrabold leading-tight sm:text-4xl">{b.title}</h1>
      {img(b.coverImage) && <img src={img(b.coverImage)} alt={b.title} className="my-8 aspect-[16/9] w-full rounded-3xl object-cover" />}
      <div className="prose-content" dangerouslySetInnerHTML={{ __html: b.content || '' }} />
      {b.tags?.length > 0 && <div className="mt-8 flex flex-wrap gap-2">{b.tags.map((t) => <span key={t} className="chip">#{t}</span>)}</div>}
      {b.products?.length > 0 && <div className="mt-10"><h2 className="mb-4 text-xl font-bold">Products in this post</h2><div className="flex flex-wrap gap-3">{b.products.map((p) => <Link key={p._id} href={`/products/${p.slug}`} className="btn-outline">{p.name}</Link>)}</div></div>}
    </article>
  );
}
