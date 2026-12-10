import Link from 'next/link';
import { sget, seoFor } from '@/lib/server';
import { img, date } from '@/lib/format';

export async function generateMetadata() { return { title: 'Blog', description: 'Tips, recipes and stories about fresh produce.', ...(await seoFor('/blog')) }; }

export default async function BlogList({ searchParams }) {
  const sp = await searchParams;
  const page = Math.max(Number(sp.page) || 1, 1);
  const r = await sget('/blogs', { params: { page, limit: 12 }, revalidate: 120 });
  const rows = r?.data || [];
  const pages = Math.ceil((r?.meta?.total || 0) / 12);
  return (
    <div className="container-x py-10">
      <h1 className="h-section mb-2">From our blog</h1>
      <p className="mb-8 text-stone-500">Fresh tips, seasonal guides and healthy recipes.</p>
      {!rows.length ? <p className="py-20 text-center text-stone-500">No posts yet — check back soon.</p> : (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {rows.map((b) => (
            <Link key={b._id} href={`/blog/${b.slug}`} className="card group overflow-hidden transition hover:shadow-lg">
              <div className="aspect-[16/10] overflow-hidden bg-cream">{img(b.coverImage) ? <img src={img(b.coverImage)} alt={b.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" /> : <div className="flex h-full items-center justify-center text-5xl">🥬</div>}</div>
              <div className="p-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-brand-700">{b.category?.name || 'Blog'} · {date(b.publishedAt || b.createdAt)}</p>
                <h2 className="line-clamp-2 text-lg font-bold">{b.title}</h2>
                {b.excerpt && <p className="mt-2 line-clamp-3 text-sm text-stone-500">{b.excerpt}</p>}
              </div>
            </Link>))}
        </div>)}
      {pages > 1 && <div className="mt-10 flex justify-center gap-2">{Array.from({ length: pages }, (_, i) => i + 1).map((n) => <Link key={n} href={`/blog?page=${n}`} className={`flex h-10 w-10 items-center justify-center rounded-xl font-semibold ${n === page ? 'bg-brand-700 text-white' : 'bg-white text-stone-600'}`}>{n}</Link>)}</div>}
    </div>
  );
}
