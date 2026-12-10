import { Phone, Mail, MessageCircle, MapPin, Clock } from 'lucide-react';
import { getSite, sget, seoFor } from '@/lib/server';
import { telHref } from '@/lib/format';
import { ContactForm } from '@/components/EnquiryForm';
import { SocialLinks } from '@/components/Footer';
import FaqList from '@/components/Faq';

export async function generateMetadata() { return { title: 'Contact us', description: 'Get in touch with our support team by phone, WhatsApp or email.', ...(await seoFor('/contact')) }; }

const Card = ({ icon: I, title, children }) => (
  <div className="card flex gap-4 p-5"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-700"><I className="h-5 w-5" /></div><div className="min-w-0 text-sm"><p className="mb-1 font-bold">{title}</p>{children}</div></div>
);

export default async function Contact() {
  const [site, faqs] = await Promise.all([getSite(), sget('/faqs', { revalidate: 300 })]);
  const c = site.contact || {};
  const email = [c.supportEmail, c.infoEmail, c.careersEmail].filter(Boolean);
  return (
    <div>
      <section className="bg-brand-800 py-14 text-white"><div className="container-x"><h1 className="text-3xl font-extrabold sm:text-5xl">We&apos;re here to help</h1><p className="mt-3 max-w-xl text-brand-100">Questions about an order, delivery or bulk supply? Reach us any way you like.</p></div></section>
      <div className="container-x -mt-8 grid gap-8 pb-16 lg:grid-cols-[380px_1fr]">
        <div className="space-y-3">
          {c.phones?.length > 0 && <Card icon={Phone} title="Call us">{c.phones.map((p) => <a key={p} href={telHref(p)} className="block text-stone-600 hover:text-brand-700">{p}</a>)}</Card>}
          {c.whatsapp && <Card icon={MessageCircle} title="WhatsApp"><a href={`https://wa.me/${c.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="text-stone-600 hover:text-brand-700">+{c.whatsapp.replace(/\D/g, '')}</a></Card>}
          {email.length > 0 && <Card icon={Mail} title="Email">{c.supportEmail && <p className="text-stone-600">Support: <a href={`mailto:${c.supportEmail}`} className="hover:text-brand-700">{c.supportEmail}</a></p>}{c.infoEmail && <p className="text-stone-600">General: <a href={`mailto:${c.infoEmail}`} className="hover:text-brand-700">{c.infoEmail}</a></p>}{c.careersEmail && <p className="text-stone-600">Careers: <a href={`mailto:${c.careersEmail}`} className="hover:text-brand-700">{c.careersEmail}</a></p>}</Card>}
          {c.address && <Card icon={MapPin} title="Address"><p className="text-stone-600">{c.address}</p>{c.mapUrl && <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-brand-700">Get directions →</a>}</Card>}
          {c.hours && <Card icon={Clock} title="Working hours"><p className="text-stone-600">{c.hours}</p></Card>}
          <SocialLinks social={site.social} className="pt-2" />
        </div>
        <div className="space-y-10">
          <div className="card p-6 sm:p-8"><h2 className="mb-1 text-2xl font-bold">Send us a message</h2><p className="mb-6 text-sm text-stone-500">We usually reply within a few hours.</p><ContactForm /></div>
          {faqs?.data?.length > 0 && <div><h2 className="mb-4 text-2xl font-bold">Common questions</h2><FaqList items={faqs.data.slice(0, 6)} /></div>}
        </div>
      </div>
    </div>
  );
}
