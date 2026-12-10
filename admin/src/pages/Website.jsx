import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import {
  Palette, Phone, Share2, LayoutTemplate, BarChart3, Sparkles, Bike, Globe, Save, Plus, Trash2, ArrowUp, ArrowDown, ExternalLink,
} from 'lucide-react';
import { Facebook, Instagram, Youtube, Linkedin, X as Twitter, WhatsApp as MessageCircle } from '../components/SocialIcons.jsx';
import { useFetch } from '../lib/hooks.js';
import { put, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { PageHeader, PageLoader, Field, Toggle, Spinner, ImageField } from '../components/ui.jsx';

export const WEB_URL = import.meta.env.VITE_WEB_URL || 'http://localhost:3000';
const ICONS = ['users', 'apple', 'truck', 'star', 'leaf', 'shield', 'wallet', 'clock', 'mappin', 'heart', 'award', 'package', 'smile', 'phone', 'gift', 'zap'];

const TABS = [
  { id: 'brand', label: 'Logo & Brand', icon: Palette, sections: ['brand'] },
  { id: 'contact', label: 'Contact', icon: Phone, sections: ['contact'] },
  { id: 'social', label: 'Social & Apps', icon: Share2, sections: ['social', 'apps'] },
  { id: 'home', label: 'Homepage', icon: LayoutTemplate, sections: ['announcement', 'hero'] },
  { id: 'stats', label: 'Achievements', icon: BarChart3, sections: ['stats'] },
  { id: 'features', label: 'Why us & Reviews', icon: Sparkles, sections: ['features', 'testimonials'] },
  { id: 'partner', label: 'Delivery Partner page', icon: Bike, sections: ['partner'] },
  { id: 'footer', label: 'Footer & SEO', icon: Globe, sections: ['footer', 'seo'] },
];

const Input = ({ value, onChange, ...p }) => <input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...p} />;
const Area = ({ value, onChange, rows = 3 }) => <textarea rows={rows} className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} />;

function Move({ i, n, list, onChange }) {
  const mv = (d) => { const a = [...list]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div className="flex gap-1">
      <button type="button" className="icon-btn" disabled={!i} onClick={() => mv(-1)}><ArrowUp className="h-4 w-4" /></button>
      <button type="button" className="icon-btn" disabled={i === n - 1} onClick={() => mv(1)}><ArrowDown className="h-4 w-4" /></button>
      <button type="button" className="icon-btn hover:text-red-600" onClick={() => onChange(list.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}

function StringList({ value = [], onChange, placeholder, max = 20 }) {
  return (
    <div className="space-y-2">
      {value.map((v, i) => (
        <div key={i} className="flex gap-2"><input className="input" placeholder={placeholder} value={v} onChange={(e) => onChange(value.map((x, j) => (j === i ? e.target.value : x)))} /><Move i={i} n={value.length} list={value} onChange={onChange} /></div>
      ))}
      {value.length < max && <button type="button" className="btn-ghost py-1.5" onClick={() => onChange([...value, ''])}><Plus className="h-4 w-4" />Add</button>}
    </div>
  );
}

// fields: [key, label, type('text'|'area'|'icon'|'image'|'number'), width]
function ObjectList({ value = [], onChange, fields, empty, max = 12 }) {
  const set = (i, k, v) => onChange(value.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  return (
    <div className="space-y-3">
      {value.map((item, i) => (
        <div key={i} className="rounded-xl border border-stone-200 p-4">
          <div className="mb-3 flex items-center justify-between"><span className="text-xs font-bold uppercase tracking-wide text-stone-400">#{i + 1}</span><Move i={i} n={value.length} list={value} onChange={onChange} /></div>
          <div className="grid gap-3 sm:grid-cols-2">
            {fields.map(([k, label, type]) => (
              <Field key={k} label={label} className={type === 'area' || type === 'image' ? 'sm:col-span-2' : ''}>
                {type === 'area' ? <Area value={item[k]} onChange={(v) => set(i, k, v)} rows={2} />
                  : type === 'icon' ? <select className="input" value={item[k] || ''} onChange={(e) => set(i, k, e.target.value)}>{ICONS.map((x) => <option key={x}>{x}</option>)}</select>
                    : type === 'image' ? <ImageField label={label} value={item[k]} onChange={(v) => set(i, k, v)} preset="avatar" />
                      : type === 'number' ? <input type="number" min={1} max={5} className="input" value={item[k] ?? ''} onChange={(e) => set(i, k, Number(e.target.value))} />
                        : <Input value={item[k]} onChange={(v) => set(i, k, v)} />}
              </Field>
            ))}
          </div>
        </div>
      ))}
      {value.length < max && <button type="button" className="btn-ghost" onClick={() => onChange([...value, { ...empty }])}><Plus className="h-4 w-4" />Add item</button>}
    </div>
  );
}

const Card = ({ title, sub, children }) => (
  <div className="card p-6"><h3 className="font-semibold">{title}</h3>{sub && <p className="mb-4 text-sm text-stone-500">{sub}</p>}<div className={sub ? '' : 'mt-4'}>{children}</div></div>
);

function Sections({ tab, s, set }) {
  const up = (sec, k) => (v) => set(sec, { ...s[sec], [k]: v });
  const b = s.brand; const c = s.contact;
  switch (tab) {
    case 'brand': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Name" sub="Shown in header, emails, page titles.">
          <div className="space-y-4"><Field label="Brand name"><Input value={b.name} onChange={up('brand', 'name')} /></Field><Field label="Tagline"><Input value={b.tagline} onChange={up('brand', 'tagline')} /></Field></div>
        </Card>
        <Card title="Logo" sub="PNG/SVG with transparent background works best.">
          <div className="grid grid-cols-2 gap-4">
            <ImageField label="Logo (light bg)" value={b.logo} onChange={up('brand', 'logo')} preset="logo" />
            <div className="rounded-xl bg-stone-900 p-2"><ImageField label="Logo (dark bg / footer)" value={b.logoDark} onChange={up('brand', 'logoDark')} preset="logo" /></div>
          </div>
        </Card>
        <Card title="Icons" sub="Browser tab icon and PWA / home screen icon.">
          <div className="grid grid-cols-2 gap-4"><ImageField label="Favicon" value={b.favicon} onChange={up('brand', 'favicon')} preset="favicon" /><ImageField label="App icon" value={b.appIcon} onChange={up('brand', 'appIcon')} preset="appIcon" /></div>
        </Card>
        <Card title="Share image" sub="Shown when the website link is shared on WhatsApp / Facebook."><ImageField label="OG image" value={b.ogImage} onChange={up('brand', 'ogImage')} preset="og" /></Card>
      </div>
    );
    case 'contact': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Phone numbers" sub="First number is used for the call button."><StringList value={c.phones} onChange={up('contact', 'phones')} placeholder="+91 90000 00000" max={5} /></Card>
        <Card title="Emails">
          <div className="space-y-4">
            <Field label="Support email" hint="Shown on website, receives form alerts if SMTP team email is blank"><Input type="email" value={c.supportEmail} onChange={up('contact', 'supportEmail')} /></Field>
            <Field label="General / info email"><Input type="email" value={c.infoEmail} onChange={up('contact', 'infoEmail')} /></Field>
            <Field label="Careers email"><Input type="email" value={c.careersEmail} onChange={up('contact', 'careersEmail')} /></Field>
          </div>
        </Card>
        <Card title="WhatsApp chat" sub="Number with country code, digits only. Shows floating chat button on website."><Input value={c.whatsapp} onChange={(v) => up('contact', 'whatsapp')(v.replace(/\D/g, ''))} placeholder="919000000000" /></Card>
        <Card title="Address & hours">
          <div className="space-y-4">
            <Field label="Address"><Area value={c.address} onChange={up('contact', 'address')} rows={2} /></Field>
            <Field label="Google Maps link" hint="Share → copy link from Google Maps"><Input value={c.mapUrl} onChange={up('contact', 'mapUrl')} /></Field>
            <Field label="Working hours"><Input value={c.hours} onChange={up('contact', 'hours')} /></Field>
          </div>
        </Card>
      </div>
    );
    case 'social': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Social links" sub="Blank = icon hidden on website.">
          <div className="space-y-3">
            {[['facebook', Facebook], ['instagram', Instagram], ['x', Twitter], ['youtube', Youtube], ['linkedin', Linkedin], ['whatsappChannel', MessageCircle]].map(([k, Icon]) => (
              <div key={k} className="relative"><Icon className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" /><input className="input pl-9" placeholder={`https://${k === 'x' ? 'x.com' : k === 'whatsappChannel' ? 'whatsapp.com/channel' : `${k}.com`}/…`} value={s.social[k] || ''} onChange={(e) => up('social', k)(e.target.value)} /></div>
            ))}
          </div>
        </Card>
        <Card title="Mobile app links" sub="Shows 'Get the app' badges on website.">
          <div className="space-y-4"><Field label="Google Play URL"><Input value={s.apps.android} onChange={up('apps', 'android')} /></Field><Field label="App Store URL"><Input value={s.apps.ios} onChange={up('apps', 'ios')} /></Field></div>
        </Card>
      </div>
    );
    case 'home': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Top announcement bar">
          <div className="space-y-4"><Toggle label="Show bar" checked={s.announcement.enabled} onChange={up('announcement', 'enabled')} /><Field label="Text"><Input value={s.announcement.text} onChange={up('announcement', 'text')} /></Field><Field label="Link"><Input value={s.announcement.link} onChange={up('announcement', 'link')} placeholder="/products" /></Field></div>
        </Card>
        <Card title="Hero image" sub="Right side of the first section. Banners (Marketing → Banners) show below it."><ImageField label="Hero image" value={s.hero.image} onChange={up('hero', 'image')} preset="hero" /></Card>
        <div className="lg:col-span-2"><Card title="Hero text">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Heading" className="sm:col-span-2"><Input value={s.hero.title} onChange={up('hero', 'title')} /></Field>
            <Field label="Sub heading" className="sm:col-span-2"><Area value={s.hero.subtitle} onChange={up('hero', 'subtitle')} rows={2} /></Field>
            <Field label="Button text"><Input value={s.hero.ctaText} onChange={up('hero', 'ctaText')} /></Field><Field label="Button link"><Input value={s.hero.ctaLink} onChange={up('hero', 'ctaLink')} /></Field>
            <Field label="Second button text"><Input value={s.hero.secondaryText} onChange={up('hero', 'secondaryText')} /></Field><Field label="Second button link"><Input value={s.hero.secondaryLink} onChange={up('hero', 'secondaryLink')} /></Field>
          </div>
        </Card></div>
      </div>
    );
    case 'stats': return <Card title="Achievement numbers" sub="Counter strip on homepage, about and partner pages (e.g. 50,000+ Happy customers)."><ObjectList value={s.stats} onChange={(v) => set('stats', v)} max={8} empty={{ value: '', label: '', icon: 'star' }} fields={[['value', 'Number', 'text'], ['label', 'Label', 'text'], ['icon', 'Icon', 'icon']]} /></Card>;
    case 'features': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Why choose us" sub="Feature cards on homepage."><ObjectList value={s.features} onChange={(v) => set('features', v)} max={8} empty={{ icon: 'leaf', title: '', text: '' }} fields={[['icon', 'Icon', 'icon'], ['title', 'Title', 'text'], ['text', 'Text', 'area']]} /></Card>
        <Card title="Customer reviews" sub="Testimonials slider on homepage."><ObjectList value={s.testimonials} onChange={(v) => set('testimonials', v)} max={12} empty={{ name: '', text: '', rating: 5, avatar: '' }} fields={[['name', 'Name', 'text'], ['rating', 'Rating (1-5)', 'number'], ['text', 'Review', 'area'], ['avatar', 'Photo', 'image']]} /></Card>
      </div>
    );
    case 'partner': {
      const p = s.partner; const u = (k) => (v) => set('partner', { ...p, [k]: v });
      return (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card title="Header">
            <div className="space-y-4"><Field label="Title"><Input value={p.title} onChange={u('title')} /></Field><Field label="Sub title"><Area value={p.subtitle} onChange={u('subtitle')} rows={2} /></Field><Field label="Earnings highlight"><Input value={p.earningsText} onChange={u('earningsText')} /></Field></div>
          </Card>
          <Card title="Image"><ImageField label="Partner image" value={p.image} onChange={u('image')} preset="card" /></Card>
          <Card title="Benefits"><ObjectList value={p.benefits} onChange={u('benefits')} max={8} empty={{ icon: 'wallet', title: '', text: '' }} fields={[['icon', 'Icon', 'icon'], ['title', 'Title', 'text'], ['text', 'Text', 'area']]} /></Card>
          <div className="space-y-6">
            <Card title="How it works (steps)"><StringList value={p.steps} onChange={u('steps')} max={8} /></Card>
            <Card title="Requirements"><StringList value={p.requirements} onChange={u('requirements')} max={10} /></Card>
          </div>
          <Card title="Vehicle types (form dropdown)"><StringList value={p.vehicleTypes} onChange={u('vehicleTypes')} max={10} /></Card>
          <Card title="Hiring cities (form dropdown)"><StringList value={p.cities} onChange={u('cities')} max={30} /></Card>
          <div className="lg:col-span-2"><Card title="Partner FAQ"><ObjectList value={p.faq} onChange={u('faq')} max={15} empty={{ q: '', a: '' }} fields={[['q', 'Question', 'text'], ['a', 'Answer', 'area']]} /></Card></div>
        </div>
      );
    }
    case 'footer': return (
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Footer"><div className="space-y-4"><Field label="About text"><Area value={s.footer.about} onChange={up('footer', 'about')} /></Field><Field label="Copyright line" hint="Blank = © {year} {brand name}"><Input value={s.footer.copyright} onChange={up('footer', 'copyright')} /></Field></div></Card>
        <Card title="Default SEO" sub="Used when a page has no SEO entry (CMS → SEO Meta overrides per path).">
          <div className="space-y-4"><Field label="Meta title"><Input value={s.seo.title} onChange={up('seo', 'title')} maxLength={70} /></Field><Field label="Meta description"><Area value={s.seo.description} onChange={up('seo', 'description')} rows={2} /></Field><Field label="Keywords"><Input value={s.seo.keywords} onChange={up('seo', 'keywords')} /></Field></div>
        </Card>
      </div>
    );
    default: return null;
  }
}

export default function Website() {
  const { can } = useAuth();
  const { data, loading, setData } = useFetch('/site-config');
  const [tab, setTab] = useState('brand');
  const [s, setS] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (data) setS(data); }, [data]);
  const set = (sec, v) => { setS((x) => ({ ...x, [sec]: v })); setDirty(true); };
  const current = TABS.find((t) => t.id === tab);

  const save = async () => {
    setBusy(true);
    try {
      const body = Object.fromEntries(TABS.flatMap((t) => t.sections).map((k) => [k, s[k]]));
      const next = await put('/site-config', body);
      setData(next); setDirty(false); toast.success('Website updated (live in ~2 min)');
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader title="Website" subtitle="Logo, contact numbers, emails, social links, achievement numbers, homepage & delivery partner page."
        actions={<><a href={WEB_URL} target="_blank" rel="noreferrer" className="btn-ghost"><ExternalLink className="h-4 w-4" />Open website</a>
          {can('cms.write') && <button className="btn-primary" disabled={busy || !dirty} onClick={save}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save changes</button>}</>} />
      <div className="mb-5 flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} className={`flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${tab === id ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}><Icon className="h-4 w-4" />{label}</button>
        ))}
      </div>
      {loading || !s ? <PageLoader /> : <Sections tab={current.id} s={s} set={set} />}
      {dirty && <div className="sticky bottom-4 mt-6 flex items-center justify-between rounded-2xl border border-amber-200 bg-amber-50 px-5 py-3 text-sm shadow-lg"><span className="font-medium text-amber-900">You have unsaved changes</span><button className="btn-primary py-1.5" disabled={busy} onClick={save}>Save changes</button></div>}
    </>
  );
}
