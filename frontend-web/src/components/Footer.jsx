import Link from 'next/link';
import Image from 'next/image';
import { Kalam } from 'next/font/google';
import {
  Phone, Mail, MapPin, Clock, Leaf, ShieldCheck, Truck, Apple, Carrot, Store,
  Headset, Info, FileText, RefreshCw, Pencil, Users, CircleHelp,
} from 'lucide-react';

import { Facebook, Instagram, X, Youtube, Linkedin, WhatsApp } from './SocialIcons';
import { telHref } from '@/lib/format';

const script = Kalam({ subsets: ['latin'], weight: '700' });

export const SOCIAL = [
  ['facebook', Facebook, 'Facebook'],
  ['instagram', Instagram, 'Instagram'],
  ['x', X, 'X'],
  ['youtube', Youtube, 'YouTube'],
  ['linkedin', Linkedin, 'LinkedIn'],
  ['whatsappChannel', WhatsApp, 'WhatsApp channel'],
];

function getPageHref(url = '') {
  if (/^(https?:\/\/|mailto:|tel:)/i.test(url)) return url;
  if (url.startsWith('/')) return url;
  return `/p/${url}`;
}

function companyIcon(label = '') {
  const l = label.toLowerCase();
  if (l.includes('about')) return Info;
  if (l.includes('privacy')) return ShieldCheck;
  if (l.includes('terms')) return FileText;
  if (l.includes('refund')) return RefreshCw;
  if (l.includes('blog')) return Pencil;
  if (l.includes('partner')) return Users;
  if (l.includes('contact')) return Mail;
  return CircleHelp;
}

export function SocialLinks({ social = {}, className = '' }) {
  const items = SOCIAL.filter(([key]) => social[key]);
  if (!items.length) return null;

  return (
    <div className={`flex flex-wrap gap-2 ${className}`}>
      {items.map(([key, Icon, label]) => (
        <a
          key={key}
          href={social[key]}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className="flex h-9 w-9 items-center justify-center rounded-full border border-brand-700/15 bg-white text-brand-800 transition hover:border-brand-700 hover:bg-brand-800 hover:text-white"
        >
          <Icon className="h-4 w-4" />
        </a>
      ))}
    </div>
  );
}

const BADGES = [
  ['android', '/images/google-play-badge.png', 'Get it on Google Play', 189],
  ['ios', '/images/app-store-badge.png', 'Download on the App Store', 188],
];

export function AppBadges({ apps = {}, className = '' }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {BADGES.map(([key, src, alt, width]) => {
        const img = <Image src={src} alt={alt} width={width} height={57} className="sf-badge" />;
        return apps?.[key] ? (
          <a key={key} href={apps[key]} target="_blank" rel="noopener noreferrer" className="transition hover:opacity-80">
            {img}
          </a>
        ) : (
          <span key={key}>{img}</span>
        );
      })}
    </div>
  );
}

function Column({ icon: Icon, title, children }) {
  return (
    <div className="sf-col">
      <h4 className="sf-pill">
        <Icon className="sf-icon" />
        {title}
      </h4>
      <ul className="sf-list">{children}</ul>
    </div>
  );
}

function Row({ icon: Icon, href, children }) {
  const body = (
    <>
      <Icon className="sf-icon sf-green" />
      <span>{children}</span>
    </>
  );
  let el = <span className="sf-row">{body}</span>;
  if (href?.startsWith('/')) el = <Link href={href} className="sf-row">{body}</Link>;
  else if (href) {
    const web = href.startsWith('http');
    el = (
      <a href={href} className="sf-row" target={web ? '_blank' : undefined} rel={web ? 'noopener noreferrer' : undefined}>
        {body}
      </a>
    );
  }
  return <li>{el}</li>;
}

export default function Footer({ site, menu, categories = [] }) {
  const c = site?.contact || {};
  const name = site?.brand?.name || 'Shimla Orchards';
  const [first, ...rest] = name.split(' ');

  const base = menu?.items?.length
    ? menu.items
    : [
        { label: 'About Us', url: '/p/about-us' },
        { label: 'Privacy Policy', url: '/p/privacy-policy' },
        { label: 'Terms & Conditions', url: '/p/terms-and-conditions' },
        { label: 'Refund Policy', url: '/p/refund-policy' },
      ];

  const links = [
    ...base,
    { label: 'Blog', url: '/blog' },
    { label: 'Become a Partner', url: '/delivery-partner' },
    { label: 'Contact Us', url: '/contact' },
  ].filter((l, i, all) => all.findIndex((x) => x.label.toLowerCase() === l.label.toLowerCase()) === i);

  return (
    <footer className="sf">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />

      <div className="sf-main">
        <Leaf className="sf-leaf" style={{ left: '1%', top: '4%' }} />
        <Leaf className="sf-leaf" style={{ right: '23%', top: '9%' }} />
        <Leaf className="sf-leaf" style={{ right: '1%', top: '5%' }} />

        <svg className="sf-wave" viewBox="0 0 2048 130" preserveAspectRatio="none" aria-hidden="true">
          <path fill="#d9f0a3" d="M0 40C250 0 520 70 800 55S1300-5 1650 20S1950 45 2048 25V130H0Z" />
          <path fill="#78bd12" d="M0 55C300 40 650 105 1000 80S1500 20 2048 70V130H0Z" />
          <path fill="#0d4a1c" d="M0 75C260 85 430 130 800 125S1250 45 1500 55S1850 125 2048 100V130H0Z" />
        </svg>

        <div className="sf-wrap sf-grid">
        <div className="sf-brand">
          <div className="sf-head">
            <Link href="/" className="sf-logo">
              <span className="sf-sprout" aria-hidden="true">
                <Leaf style={{ transform: 'rotate(-80deg)' }} />
                <Leaf style={{ transform: 'rotate(-45deg)' }} />
                <Leaf />
              </span>
              <span>{first}</span>
              <span>{rest.join(' ')}</span>
              <i className="sf-swoosh" />
            </Link>
            <p className={`${script.className} sf-tagline`}>
              Freshness<br />at Your Doorstep
              <i className="sf-swoosh" />
            </p>
          </div>
          <p className="sf-about">
            {site?.footer?.about || 'Get fresh fruits & vegetables instantly with fast and reliable delivery.'}
          </p>
          <AppBadges apps={site?.apps} className="sf-badges" />
        </div>

        <Column icon={Leaf} title="Shop">
          <Row icon={Apple} href="/products">All Products</Row>
          {categories.slice(0, 6).map((cat) => (
            <Row
              key={cat._id}
              icon={/veg/i.test(cat.name) ? Carrot : Apple}
              href={`/products?category=${encodeURIComponent(cat.slug)}`}
            >
              {cat.name}
            </Row>
          ))}
        </Column>

        <Column icon={Store} title="Company">
          {links.map((l) => (
            <Row key={l.label} icon={companyIcon(l.label)} href={getPageHref(l.url)}>
              {l.label}
            </Row>
          ))}
        </Column>

        <Column icon={Headset} title="Get in Touch">
          {c.phones?.map((p) => (
            <Row key={p} icon={Phone} href={telHref(p)}>{p}</Row>
          ))}
          {[c.supportEmail, c.infoEmail].filter(Boolean).map((e) => (
            <Row key={e} icon={Mail} href={`mailto:${e}`}>{e}</Row>
          ))}
          {c.address && <Row icon={MapPin} href={c.mapUrl}>{c.address}</Row>}
          {c.hours && <Row icon={Clock}>{c.hours}</Row>}
        </Column>

        <div className="sf-delivery">
          <p className="sf-fast">
            Fast Delivery<br /><em>in Minutes</em>
            <i className="sf-swoosh" />
          </p>
          <Image src="/images/footer-rider.png" alt="Delivery partner on scooter" width={276} height={293} className="sf-rider" />
        </div>

        </div>
        <Image src="/images/footer-basket.png" alt="Basket of fresh vegetables" width={410} height={398} className="sf-basket" />
      </div>

      <div className="sf-wrap sf-bar">
        <p className="sf-copy">
          {site?.footer?.copyright || `© ${new Date().getFullYear()} ${name}. All rights reserved.`}
        </p>
        <div className="sf-trust"><Leaf /><span>100% Fresh<br />&amp; Natural</span></div>
        <div className="sf-trust"><ShieldCheck /><span>Secure<br />Payments</span></div>
        <div className="sf-trust"><Truck /><span>Trusted<br />Delivery</span></div>
        <p className={`${script.className} sf-motto`}>
          Fresh • Local • Delivered
          <i className="sf-swoosh" />
        </p>
      </div>
    </footer>
  );
}

export function WhatsAppFloat({ number, name }) {
  if (!number) return null;

  return (
    <a
      href={`https://wa.me/${number}?text=${encodeURIComponent(`Hi ${name}, I need help with`)}`}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat on WhatsApp"
      className="fixed bottom-20 right-4 z-30 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-xl shadow-black/20 transition hover:scale-105 sm:bottom-6 sm:right-6"
    >
      <WhatsApp className="h-7 w-7" />
    </a>
  );
}

const CSS = `
.sf{container-type:inline-size;margin-top:3rem;overflow:hidden;background:#0b3a17;color:#111;line-height:1.4}
.sf-wrap{position:relative;max-width:1840px;margin-inline:auto}
.sf-main{position:relative;background:linear-gradient(#fbfdf4,#f6faea)}
.sf-grid{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);gap:24px 12px;padding:24px 16px 48px}
.sf-brand,.sf-grid>.sf-col:nth-of-type(4),.sf-delivery{grid-column:1/-1}
.sf-col,.sf-brand,.sf-delivery{position:relative;z-index:2;min-width:0}
.sf-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:8px 14px}
.sf-logo{display:flex;flex-direction:column;align-items:center;font:700 26px/.95 Georgia,'Times New Roman',serif;color:#0c3b17}
.sf-sprout{display:flex;color:#3d9a14}
.sf-sprout svg{width:.62em;height:.62em;fill:currentColor;stroke:#fbfdf4;stroke-width:1}
.sf-swoosh{display:block;width:100%;height:6px;border-top:2px solid #14641f;border-radius:50%;margin-top:4px}
.sf-tagline{white-space:nowrap;border-left:1px solid #1d6b27;padding-left:14px;font-size:17px;line-height:1.2;color:#0f5420;transform:rotate(-4deg)}
.sf-about{max-width:24em;margin:12px auto 0;text-align:center;font-size:13px;line-height:1.6}
.sf-badges{justify-content:center;margin-top:12px;gap:10px}
.sf-badge{width:116px;height:auto}
.sf-pill{display:inline-flex;align-items:center;gap:6px;margin:0;border-radius:8px;background:#0f4a1d;color:#fff;padding:6px 11px;font-weight:700;font-size:13px;white-space:nowrap}
.sf-list{margin-top:12px;display:flex;flex-direction:column;gap:9px;font-size:13px}
.sf-row{display:flex;align-items:center;gap:8px;overflow-wrap:anywhere}
a.sf-row:hover{color:#2f8a16}
.sf-icon{width:15px;height:15px;flex:none}
.sf-green{color:#14641f}
.sf-delivery{display:flex;flex-direction:column;align-items:flex-end}
.sf-fast{margin-right:8px;text-align:center;font-style:italic;font-weight:800;font-size:18px;line-height:1.2;color:#0c3b17;transform:rotate(-5deg)}
.sf-fast em{color:#1f8a14}
.sf-rider{width:135px;height:auto;margin-top:4px}
.sf-basket{position:absolute;left:0;bottom:0;width:140px;height:auto;z-index:1}
.sf-wave{position:absolute;left:0;bottom:-1px;width:100%;height:48px}
.sf-leaf{display:none;position:absolute;width:24px;height:24px;color:#4c9f12;fill:#6dbb1c;opacity:.85;pointer-events:none}
.sf-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:14px 18px;padding:18px 16px;color:#fff;font-size:12px}
.sf-copy{width:100%;text-align:center}
.sf-trust{display:flex;align-items:center;gap:7px;font-weight:600;line-height:1.3}
.sf-trust svg{width:22px;height:22px;flex:none;color:#a6e22e}
.sf-motto{width:100%;font-size:16px;text-align:center}
.sf-motto .sf-swoosh{border-color:#a6e22e;max-width:220px;margin-inline:auto}

@container (min-width:640px){
  .sf-grid{grid-template-columns:minmax(0,.8fr) minmax(0,1fr) minmax(0,1.3fr);padding:28px 24px 56px}
  .sf-grid>.sf-col:nth-of-type(4){grid-column:auto}
  .sf-delivery{flex-direction:row;justify-content:flex-end;align-items:center;gap:20px}
  .sf-leaf{display:block}
}

@container (min-width:1000px){
  .sf-grid{grid-template-columns:minmax(0,1.3fr) minmax(0,.75fr) minmax(0,.95fr) minmax(0,1.3fr);gap:20px 0}
  .sf-col{padding-left:16px;border-left:1px solid #d3dfcb}
  .sf-brand{grid-column:auto;padding-right:16px}
}

@container (min-width:1240px){
  .sf-grid{grid-template-columns:minmax(0,390fr) minmax(0,160fr) minmax(0,195fr) minmax(0,275fr) minmax(0,190fr);gap:0;padding:32px 24px 64px}
  .sf-brand{padding-left:90px}
  .sf-delivery{grid-column:auto;flex-direction:column;justify-content:space-between;align-items:center;gap:8px;padding:10px 0 0;background:#e8f6c9;border-radius:40% 24% 30% 36%/24% 18% 20% 28%;align-self:stretch}
  .sf-fast{margin:8px 0 0;font-size:19px}
  .sf-rider{width:155px}
  .sf-basket{width:185px}
  .sf-wave{height:60px}
  .sf-bar{flex-wrap:nowrap;justify-content:space-between;padding:18px 32px}
  .sf-copy,.sf-motto{width:auto}
  .sf-trust{border-left:1px solid #b9dc4a;padding-left:28px}
}
@container (min-width:1600px){
  .sf-grid{padding:44px 40px 96px 56px}
  .sf-brand{padding-left:100px}
  .sf-head{flex-wrap:nowrap}
  .sf-logo{font-size:32px}
  .sf-tagline{font-size:22px}
  .sf-about{font-size:15px}
  .sf-badge{width:144px}
  .sf-col{padding-left:24px}
  .sf-pill{font-size:16px;padding:8px 14px}
  .sf-list{font-size:15px;gap:12px;margin-top:16px}
  .sf-icon{width:18px;height:18px}
  .sf-fast{font-size:26px}
  .sf-rider{width:230px}
  .sf-basket{width:310px}
  .sf-wave{height:96px}
  .sf-bar{padding:26px 56px;font-size:15px}
  .sf-trust svg{width:30px;height:30px}
  .sf-motto{font-size:22px}
}
`;