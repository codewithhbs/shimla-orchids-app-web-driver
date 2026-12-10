import { notFound } from 'next/navigation';
import { sget, docMeta } from '@/lib/server';

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const r = await sget(`/pages/${slug}`, { revalidate: 300 });
  return r?.data ? docMeta(r.data, r.data.title) : {};
}

export default async function CmsPage({ params }) {
  const { slug } = await params;
  const r = await sget(`/pages/${slug}`, { revalidate: 300 });
  if (!r?.data) notFound();
  const p = r.data;
  return (
    <div className="container-x max-w-3xl py-10 sm:py-14">
      <h1 className="mb-2 text-3xl font-extrabold sm:text-4xl">{p.title}</h1>
      {p.updatedAt && <p className="mb-8 text-sm text-stone-400">Last updated {new Date(p.updatedAt).toLocaleDateString('en-IN', { dateStyle: 'long' })}</p>}
      <article className="prose-content" dangerouslySetInnerHTML={{ __html: p.content || '' }} />
    </div>
  );
}
