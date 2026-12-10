import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Send, Smartphone, Truck, CheckCircle2, AlertTriangle } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { Active, Badge, Money, Thumb, When } from '../components/cells.jsx';
import { PageHeader, Field, Spinner } from '../components/ui.jsx';
import { get, post, errMsg } from '../api/client.js';
import { rupees } from '../lib/format.js';

const ref = (v) => v?._id || v || null;
const refs = (v) => (v || []).map(ref);

export function Coupons() {
  return (
    <ResourcePage title="Coupons" subtitle="FRESH20, VEG5, WELCOME10…" endpoint="/coupons" perm="marketing" itemName="coupon" createLabel="Add coupon" wide
      defaults={{ type: 'percent', percent: 10, perUserLimit: 1, isActive: true, isPublic: true, categories: [], stores: [] }}
      filters={[{ key: 'type', label: 'All types', options: ['percent', 'flat'] }, { key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
      fields={[
        { name: 'code', label: 'Code', required: true, upper: true, placeholder: 'FRESH20' },
        { name: 'type', label: 'Type', type: 'select', required: true, options: [{ value: 'percent', label: '% off' }, { value: 'flat', label: '₹ flat off' }] },
        { name: 'percent', label: 'Discount %', type: 'number', min: 1, max: 100, hidden: (f) => f.type !== 'percent' },
        { name: 'flat', label: 'Discount amount', type: 'money', hidden: (f) => f.type !== 'flat' },
        { name: 'maxDiscount', label: 'Max discount (for %)', type: 'money', hidden: (f) => f.type !== 'percent' },
        { name: 'minOrder', label: 'Minimum order', type: 'money' },
        { name: 'usageLimit', label: 'Total uses (blank = unlimited)', type: 'number', min: 1 },
        { name: 'perUserLimit', label: 'Uses per customer', type: 'number', min: 1 },
        { name: 'startsAt', label: 'Starts', type: 'datetime' },
        { name: 'endsAt', label: 'Ends', type: 'datetime' },
        { name: 'categories', label: 'Only these categories (blank = all)', type: 'refs', endpoint: '/categories' },
        { name: 'stores', label: 'Only these branches (blank = all)', type: 'refs', endpoint: '/stores' },
        { name: 'title', label: 'App title', placeholder: '20% OFF up to ₹100' },
        { name: 'description', label: 'App description', type: 'textarea', rows: 2, placeholder: 'On fresh fruits' },
        { name: 'isPublic', label: 'Show in app coupon list', type: 'switch' },
        { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      toForm={(r) => ({ isPublic: true, ...r, percent: r.type === 'percent' ? r.value : null, flat: r.type === 'flat' ? r.value : null })}
      toBody={(f) => ({
        code: f.code, type: f.type, value: f.type === 'percent' ? Number(f.percent) : f.flat || 0, maxDiscount: f.type === 'percent' ? f.maxDiscount || 0 : 0, minOrder: f.minOrder || 0,
        usageLimit: f.usageLimit ? Number(f.usageLimit) : null, perUserLimit: Number(f.perUserLimit || 1), startsAt: f.startsAt || null, endsAt: f.endsAt || null,
        categories: refs(f.categories), stores: refs(f.stores), isActive: f.isActive,
        title: f.title || '', description: f.description || '', isPublic: f.isPublic !== false,
      })}
      columns={[
        { label: 'Code', render: (r) => <span className="rounded-lg border border-dashed border-brand-400 bg-brand-50 px-2 py-1 font-mono text-xs font-bold text-brand-800">{r.code}</span> },
        { label: 'Offer', render: (r) => (r.type === 'percent' ? `${r.value}% off${r.maxDiscount ? ` up to ${rupees(r.maxDiscount)}` : ''}` : `${rupees(r.value)} off`) },
        { label: 'Min order', render: (r) => <Money v={r.minOrder} /> },
        { label: 'Used', render: (r) => `${r.used}${r.usageLimit ? ` / ${r.usageLimit}` : ''}` },
        { label: 'Valid till', render: (r) => (r.endsAt ? <When v={r.endsAt} /> : 'No end') },
        { label: 'Status', render: (r) => <Active v={r.isActive && (!r.endsAt || new Date(r.endsAt) > new Date())} /> },
      ]} />
  );
}

export function Banners() {
  return (
    <ResourcePage title="Banners" subtitle="Home screen sliders in the app." endpoint="/banners" perm="marketing" itemName="banner" createLabel="Add banner" wide
      defaults={{ isActive: true, sortOrder: 0 }}
      filters={[{ key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
      fields={[
        { name: 'image', label: 'Banner image', type: 'image', preset: 'banner', full: true },
        { name: 'title', label: 'Title' },
        { name: 'sortOrder', label: 'Sort order', type: 'number' },
        { name: 'category', label: 'Opens category', type: 'ref', endpoint: '/categories' },
        { name: 'product', label: 'Or opens product', type: 'ref', endpoint: '/products' },
        { name: 'store', label: 'Only for branch', type: 'ref', endpoint: '/stores', placeholder: 'All branches' },
        { name: 'startsAt', label: 'Starts', type: 'datetime' },
        { name: 'endsAt', label: 'Ends', type: 'datetime' },
        { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      toBody={(f) => ({ image: f.image, title: f.title, sortOrder: Number(f.sortOrder || 0), category: ref(f.category), product: ref(f.product), store: ref(f.store), startsAt: f.startsAt || null, endsAt: f.endsAt || null, isActive: f.isActive })}
      columns={[
        { label: 'Banner', render: (r) => <div className="flex items-center gap-3"><Thumb src={r.image} className="h-12 w-28" /><span className="font-semibold">{r.title || '—'}</span></div> },
        { key: 'sortOrder', label: 'Order' },
        { label: 'Schedule', render: (r) => (r.startsAt || r.endsAt ? <span className="text-xs">{r.startsAt ? new Date(r.startsAt).toLocaleDateString('en-IN') : '…'} → {r.endsAt ? new Date(r.endsAt).toLocaleDateString('en-IN') : '…'}</span> : 'Always') },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}


export function HeroBanners() {
  return (
    <ResourcePage
      title="Hero Banners"
      subtitle="Hero screen sliders and promo strips."
      endpoint="/hero-banners"
      perm="marketing"
      itemName="banner"
      createLabel="Add banner"
      wide
      defaults={{
        isActive: true,
        sortOrder: 0,
        placement: 'hero_slider',
        linkType: 'none',
        isImageOnly: false,
        bgColor: '#1B4332',
        textColor: '#FFFFFF',
        accentColor: '#D8F3DC',
      }}
      filters={[
        {
          key: 'isActive',
          label: 'All status',
          options: [
            { value: 'true', label: 'Active' },
            { value: 'false', label: 'Inactive' },
          ],
        },
        {
          key: 'placement',
          label: 'All placements',
          options: [
            { value: 'hero_slider', label: 'Hero slider' },
            { value: 'promo_strip', label: 'Promo strip' },
          ],
        },
        {
          key: 'linkType',
          label: 'All links',
          options: [
            { value: 'none', label: 'No link' },
            { value: 'url', label: 'Custom URL' },
            { value: 'category', label: 'Category' },
            { value: 'product', label: 'Product' },
            { value: 'store', label: 'Store' },
          ],
        },
      ]}
      fields={[
        // Media
        { name: 'image', label: 'Desktop banner image', type: 'image', preset: 'banner', full: true },
        { name: 'mobileImage', label: 'Mobile banner image (optional)', type: 'image', preset: 'banner', full: true },
        { name: 'altText', label: 'Image alt text', placeholder: 'Fresh Shimla apples offer' },
        { name: 'isImageOnly', label: 'Image-only banner (hide text overlay)', type: 'switch' },

        // Copy
        { name: 'badgeText', label: 'Badge text', placeholder: 'FLAT 30% OFF' },
        { name: 'title', label: 'Title', placeholder: 'Fresh Fruits &' },
        { name: 'colorTitle', label: 'Highlighted title', placeholder: 'Vegetables' },
        { name: 'subtitle', label: 'Subtitle', placeholder: 'Delivered to your doorstep in minutes', full: true },

        // Theme colors
        { name: 'bgColor', label: 'Background color', placeholder: '#1B4332' },
        { name: 'textColor', label: 'Text color', placeholder: '#FFFFFF' },
        { name: 'accentColor', label: 'Accent / highlight color', placeholder: '#D8F3DC' },

        // Placement & ordering
        {
          name: 'placement',
          label: 'Placement',
          type: 'select',
          options: [
            { value: 'hero_slider', label: 'Hero slider' },
            { value: 'promo_strip', label: 'Promo strip' },
          ],
        },
        { name: 'sortOrder', label: 'Sort order', type: 'number' },

        // CTA & navigation
        {
          name: 'linkType',
          label: 'Click action',
          type: 'select',
          options: [
            { value: 'none', label: 'None' },
            { value: 'url', label: 'Custom URL' },
            { value: 'category', label: 'Category' },
            { value: 'product', label: 'Product' },
            { value: 'store', label: 'Store' },
          ],
        },
        { name: 'btnText', label: 'Button text', placeholder: 'Shop now' },
        { name: 'btnUrl', label: 'Custom URL', placeholder: '/offers/fresh-fruits' },
        { name: 'category', label: 'Opens category', type: 'ref', endpoint: '/categories' },
        { name: 'product', label: 'Opens product', type: 'ref', endpoint: '/products' },
        { name: 'store', label: 'Only for branch', type: 'ref', endpoint: '/stores', placeholder: 'All branches' },

        // Schedule & status
        { name: 'startsAt', label: 'Starts', type: 'datetime' },
        { name: 'endsAt', label: 'Ends', type: 'datetime' },
        { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      toBody={(f) => ({
        badgeText: f.badgeText || '',
        title: f.title || '',
        colorTitle: f.colorTitle || '',
        subtitle: f.subtitle || '',
        image: f.image,
        mobileImage: f.mobileImage || '',
        altText: f.altText || '',
        isImageOnly: Boolean(f.isImageOnly),
        bgColor: f.bgColor || '#1B4332',
        textColor: f.textColor || '#FFFFFF',
        accentColor: f.accentColor || '#D8F3DC',
        linkType: f.linkType || 'none',
        category: ref(f.category),
        product: ref(f.product),
        store: ref(f.store),
        btnText: f.btnText || '',
        btnUrl: f.btnUrl || '',
        placement: f.placement || 'hero_slider',
        sortOrder: Number(f.sortOrder || 0),
        startsAt: f.startsAt || null,
        endsAt: f.endsAt || null,
        isActive: Boolean(f.isActive),
      })}
      columns={[
        {
          label: 'Banner',
          render: (r) => (
            <div className="flex items-center gap-3">
              <Thumb src={r.image} className="h-12 w-28" />
              <div className="flex flex-col">
                <span className="font-semibold">
                  {[r.title, r.colorTitle].filter(Boolean).join(' ') || '—'}
                </span>
                {r.badgeText && (
                  <span className="text-xs text-muted-foreground">{r.badgeText}</span>
                )}
              </div>
            </div>
          ),
        },
        {
          label: 'Placement',
          render: (r) => (
            <span className="text-xs capitalize">
              {(r.placement || 'hero_slider').replace('_', ' ')}
            </span>
          ),
        },
        { key: 'sortOrder', label: 'Order' },
        {
          label: 'Schedule',
          render: (r) =>
            r.startsAt || r.endsAt ? (
              <span className="text-xs">
                {r.startsAt ? new Date(r.startsAt).toLocaleDateString('en-IN') : '…'} →{' '}
                {r.endsAt ? new Date(r.endsAt).toLocaleDateString('en-IN') : '…'}
              </span>
            ) : (
              'Always'
            ),
        },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]}
    />
  );
}
// Tap target presets. Customer app routes; driver app opens its own screens for these paths.
const LINKS = {
  customer: [['', 'Notifications list'], ['/', 'Home'], ['/products?offers=1', 'Offers'], ['/coupons', 'Coupons'], ['/cart', 'Cart'], ['/orders', 'My orders'], ['/profile/wallet', 'Wallet'], ['custom', 'Custom path…']],
  driver: [['', 'Notifications list'], ['/', 'Home'], ['/earnings', 'Earnings'], ['/history', 'Delivery history'], ['custom', 'Custom path…']],
};

// Live progress of a queued broadcast (BullMQ job), polled every 2 s until it finishes
function BroadcastProgress({ job, onDone }) {
  const [s, setS] = useState(null);
  useEffect(() => {
    let stop = false;
    const tick = async () => {
      try {
        const r = (await get(`/notifications/broadcast/${job.jobId}`)).data;
        if (stop) return;
        setS(r);
        if (r.state === 'completed' || r.state === 'failed') return;
      } catch { /* retry */ }
      if (!stop) setTimeout(tick, 2000);
    };
    tick();
    return () => { stop = true; };
  }, [job.jobId]);
  const done = s?.progress?.done ?? (s?.state === 'completed' ? s?.result?.users : 0) ?? 0;
  const total = s?.progress?.total || job.users || 0;
  const pct = total ? Math.min(100, Math.round((done / total) * 100)) : s?.state === 'completed' ? 100 : 0;
  return (
    <div className="card space-y-3 p-5">
      <div className="flex items-center gap-2 text-sm font-medium">
        {s?.state === 'completed' ? <CheckCircle2 className="h-4 w-4 text-brand-700" /> : s?.state === 'failed' ? <AlertTriangle className="h-4 w-4 text-red-600" /> : <Spinner className="h-4 w-4" />}
        {s?.state === 'completed' ? `Sent to ${s.result?.users ?? done} users (${s.result?.devices ?? 0} devices)` : s?.state === 'failed' ? `Failed: ${s.error}` : `Sending… ${done.toLocaleString('en-IN')} / ${total.toLocaleString('en-IN')} users`}
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-stone-100"><div className={`h-full rounded-full transition-all ${s?.state === 'failed' ? 'bg-red-500' : 'bg-brand-600'}`} style={{ width: `${pct}%` }} /></div>
      <p className="text-xs text-stone-500">Runs in the background (BullMQ). You can leave this page.{s?.state === 'completed' || s?.state === 'failed' ? <button className="ml-2 underline" onClick={onDone}>Dismiss</button> : null}</p>
    </div>
  );
}

export function Broadcast() {
  const blank = { title: '', body: '', link: '', image: '' };
  const [f, setF] = useState({ app: 'customer', ...blank });
  const [preset, setPreset] = useState('');
  const [busy, setBusy] = useState(false);
  const [job, setJob] = useState(null);
  const set = (k, v) => setF({ ...f, [k]: v });
  const send = async () => {
    if (!f.title || !f.body) return toast.error('Title and message required');
    if (f.link && !f.link.startsWith('/')) return toast.error('Link must start with /  e.g. /product/kashmir-apple');
    setBusy(true);
    try { const r = await post('/notifications/broadcast', f); setJob(r); toast.success(`Queued for ${r.users.toLocaleString('en-IN')} users`); setF({ ...f, ...blank }); setPreset(''); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const pickPreset = (v) => { setPreset(v); if (v !== 'custom') set('link', v); };
  return (
    <>
      <PageHeader title="Push Notifications" subtitle="Send a push + in-app notification to all users of an app. Tapping it opens the chosen screen." />
      {job && <div className="mb-6"><BroadcastProgress job={job} onDone={() => setJob(null)} /></div>}
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card space-y-4 p-6">
          <div className="flex gap-2">
            {[['customer', 'Customer app', Smartphone], ['driver', 'Driver app', Truck]].map(([v, l, I]) => <button key={v} onClick={() => { setF({ ...f, app: v, link: '' }); setPreset(''); }} className={`btn ${f.app === v ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white'}`}><I className="h-4 w-4" />{l}</button>)}
          </div>
          <Field label={`Title (${f.title.length}/100)`}><input className="input" maxLength={100} value={f.title} onChange={(e) => set('title', e.target.value)} placeholder="🍎 Fresh Kashmir apples are here!" /></Field>
          <Field label={`Message (${f.body.length}/500)`}><textarea rows={4} className="input" maxLength={500} value={f.body} onChange={(e) => set('body', e.target.value)} placeholder="Get 20% OFF today. Use code FRESH20." /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Open on tap">
              <select className="input" value={preset} onChange={(e) => pickPreset(e.target.value)}>
                {LINKS[f.app].map(([v, l]) => <option key={v} value={v}>{l}</option>)}
              </select>
            </Field>
            <Field label="App path" hint="e.g. /product/kashmir-apple · /category/<id> · /page/about">
              <input className="input font-mono text-xs" value={f.link} disabled={preset !== 'custom'} onChange={(e) => set('link', e.target.value.trim())} placeholder="/product/kashmir-apple" />
            </Field>
          </div>
          <Field label="Image URL (optional)" hint="Shown as a big picture in the notification (https, ~2:1).">
            <input className="input" value={f.image} onChange={(e) => set('image', e.target.value.trim())} placeholder="https://cdn…/banner.jpg" />
          </Field>
          <button className="btn-primary" disabled={busy} onClick={send}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Send className="h-4 w-4" />}Send to all {f.app} users</button>
        </div>
        <div className="rounded-3xl bg-stone-900 p-5">
          <div className="rounded-2xl bg-white/95 p-4 shadow">
            <div className="flex items-center gap-2 text-xs text-stone-500"><img src="/favicon.svg" className="h-4 w-4" alt="" />Shimla Orchards · now</div>
            <p className="mt-1 font-semibold">{f.title || 'Notification title'}</p><p className="text-sm text-stone-600">{f.body || 'Your message preview appears here.'}</p>
            {f.image && <img src={f.image} alt="" className="mt-2 aspect-[2/1] w-full rounded-lg object-cover" />}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-stone-300"><Badge tone="stone">{f.app}</Badge><span>Opens: <code>{f.link || 'notifications'}</code></span></div>
        </div>
      </div>
    </>
  );
}
