import Link from 'next/link';
import { sget, seoFor } from '@/lib/server';
import FaqList from '@/components/Faq';

export async function generateMetadata() { return { title: 'FAQs', description: 'Answers to common questions about orders, delivery and payments.', ...(await seoFor('/faqs')) }; }

export default async function Faqs() {
  const r = await sget('/faqs', { revalidate: 300 });
  const rows = r?.data || [];
  const groups = rows.reduce((m, f) => { (m[f.group || 'general'] ||= []).push(f); return m; }, {});
  const ld = { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: rows.map((f) => ({ '@type': 'Question', name: f.question, acceptedAnswer: { '@type': 'Answer', text: f.answer } })) };
  return (
    <div className="container-x max-w-3xl py-10">
      {rows.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />}
      <h1 className="h-section mb-2">Frequently asked questions</h1>
      <p className="mb-8 text-stone-500">Can&apos;t find your answer? <Link href="/contact" className="font-semibold text-brand-700">Contact us</Link>.</p>
      {!rows.length ? <p className="py-16 text-center text-stone-500">No FAQs yet.</p> : Object.entries(groups).map(([g, items]) => (
        <section key={g} className="mb-8"><h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-stone-400">{g}</h2><FaqList items={items} /></section>))}
    </div>
  );
}
