import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, ArrowUp, ArrowDown, Save, Eye, EyeOff, Layers, MapPin, Sparkles } from 'lucide-react';
import { useFetch } from '../lib/hooks.js';
import { post, patch, put, del, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { imgSrc } from '../lib/format.js';
import { PageHeader, PageLoader, Modal, Confirm, Field, ImageField, Toggle, Spinner, Empty } from '../components/ui.jsx';
import { SlidePreview, LocationPreview, SplashPreview } from '../components/PhonePreview.jsx';

const TABS = [
  { id: 'slides', label: 'Intro Slides', icon: Layers },
  { id: 'location', label: 'Location Screen', icon: MapPin },
  { id: 'splash', label: 'Splash', icon: Sparkles },
];
const blank = { title: '', subtitle: '', image: '', buttonText: 'Next', isActive: true };

export default function Onboarding() {
  const { can } = useAuth();
  const canWrite = can('cms.write');
  const [tab, setTab] = useState('slides');
  const slides = useFetch('/onboarding/slides');
  const conf = useFetch('/onboarding/config');
  const [cfg, setCfg] = useState(null);
  const [preview, setPreview] = useState(0);
  const [editing, setEditing] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (conf.data) setCfg(conf.data); }, [conf.data]);

  const list = slides.data || [];
  const active = list.filter((s) => s.isActive);
  const current = editing || list[preview] || null;
  const activeIndex = Math.max(active.findIndex((s) => s._id === current?._id), 0);

  const saveSlide = async () => {
    const { _id, title, subtitle, image, buttonText, isActive } = editing;
    if (!title.trim()) return toast.error('Title required');
    if (!image) return toast.error('Image required');
    setBusy(true);
    try {
      const body = { title, subtitle, image, buttonText, isActive };
      if (_id) await patch(`/onboarding/slides/${_id}`, body); else await post('/onboarding/slides', body);
      toast.success(_id ? 'Slide updated' : 'Slide added');
      setEditing(null); slides.reload();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const move = async (i, dir) => {
    const ids = list.map((s) => s._id);
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[i], ids[j]] = [ids[j], ids[i]];
    slides.setData(ids.map((id) => list.find((s) => s._id === id)));
    try { slides.setData(await put('/onboarding/slides/reorder', { ids })); setPreview(j); } catch (e) { toast.error(errMsg(e)); slides.reload(); }
  };

  const toggle = async (s) => {
    try { await patch(`/onboarding/slides/${s._id}`, { isActive: !s.isActive }); slides.reload(); } catch (e) { toast.error(errMsg(e)); }
  };

  const remove = async () => {
    setBusy(true);
    try { await del(`/onboarding/slides/${removing._id}`); toast.success('Slide deleted'); setRemoving(null); setPreview(0); slides.reload(); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const saveConfig = async () => {
    setBusy(true);
    try { setCfg(await put('/onboarding/config', cfg)); toast.success('Saved — app picks it up within 5 minutes'); }
    catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  const setLoc = (k, v) => setCfg({ ...cfg, location: { ...cfg.location, [k]: v } });
  const setSplash = (k, v) => setCfg({ ...cfg, splash: { ...cfg.splash, [k]: v } });

  if (slides.loading && !slides.data) return <PageLoader />;

  return (
    <>
      <PageHeader title="Onboarding Screens" subtitle="What new users see before login in the customer app."
        actions={tab !== 'slides' && canWrite && cfg && <button className="btn-primary" disabled={busy} onClick={saveConfig}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save changes</button>} />

      <div className="mb-6 flex flex-wrap gap-2">
        {TABS.map(({ id, label, icon: Icon }) => (
          <button key={id} onClick={() => setTab(id)} className={`btn ${tab === id ? 'bg-brand-700 text-white' : 'border border-stone-200 bg-white text-stone-600 hover:bg-stone-50'}`}><Icon className="h-4 w-4" />{label}</button>
        ))}
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          {tab === 'slides' && (
            <div className="card">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 px-5 py-4">
                <div>
                  <h2 className="font-semibold">Intro slides <span className="text-stone-400">({active.length} live)</span></h2>
                  <p className="text-xs text-stone-500">Shown in this order. Last slide's button usually says "Get Started".</p>
                </div>
                {canWrite && <button className="btn-primary" onClick={() => setEditing({ ...blank, buttonText: list.length >= 2 ? 'Get Started' : 'Next' })}><Plus className="h-4 w-4" />Add slide</button>}
              </div>
              {cfg && (
                <div className="grid gap-x-8 border-b border-stone-100 px-5 py-3 sm:grid-cols-2">
                  <Toggle label="Show onboarding" hint="Off = app opens straight to login" checked={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} />
                  <Toggle label='Show "Skip" button' checked={cfg.showSkip} onChange={(v) => setCfg({ ...cfg, showSkip: v })} />
                  {canWrite && (cfg.enabled !== conf.data?.enabled || cfg.showSkip !== conf.data?.showSkip) && (
                    <button className="btn-primary mt-2 w-fit sm:col-span-2" disabled={busy} onClick={saveConfig}><Save className="h-4 w-4" />Save toggles</button>
                  )}
                </div>
              )}
              {!list.length ? <Empty text="No slides yet. Add your first one." /> : (
                <ul className="divide-y divide-stone-100">
                  {list.map((s, i) => (
                    <li key={s._id} onClick={() => setPreview(i)} className={`flex cursor-pointer items-center gap-4 px-5 py-3.5 transition ${preview === i && !editing ? 'bg-brand-50/60' : 'hover:bg-stone-50'}`}>
                      <span className="w-5 text-center text-sm font-bold text-stone-400">{i + 1}</span>
                      <div className="h-14 w-20 shrink-0 overflow-hidden rounded-lg bg-stone-100">{imgSrc(s.image) && <img src={imgSrc(s.image)} alt="" className="h-full w-full object-cover" />}</div>
                      <div className="min-w-0 flex-1">
                        <p className={`truncate font-semibold ${s.isActive ? '' : 'text-stone-400 line-through'}`}>{s.title}</p>
                        <p className="truncate text-sm text-stone-500">{s.subtitle}</p>
                        <span className="badge mt-1 bg-stone-100 text-stone-600">Button: {s.buttonText}</span>
                      </div>
                      {canWrite && (
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button title="Move up" disabled={i === 0} onClick={() => move(i, -1)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                          <button title="Move down" disabled={i === list.length - 1} onClick={() => move(i, 1)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100 disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                          <button title={s.isActive ? 'Hide' : 'Show'} onClick={() => toggle(s)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100">{s.isActive ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}</button>
                          <button title="Edit" onClick={() => setEditing({ ...s })} className="rounded-lg p-2 text-stone-400 hover:bg-brand-50 hover:text-brand-700"><Pencil className="h-4 w-4" /></button>
                          <button title="Delete" onClick={() => setRemoving(s)} className="rounded-lg p-2 text-stone-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {tab === 'location' && cfg && (
            <div className="card space-y-5 p-6">
              <div>
                <h2 className="font-semibold">Location permission screen</h2>
                <p className="text-xs text-stone-500">Shown after the intro slides. Every Allow / Not Now tap is logged under Location Access.</p>
              </div>
              <div className="grid gap-x-8 sm:grid-cols-2">
                <Toggle label="Show this screen" checked={cfg.location.enabled} onChange={(v) => setLoc('enabled', v)} />
                <Toggle label="Make location mandatory" hint='Hides the "Not Now" button' checked={cfg.location.required} onChange={(v) => setLoc('required', v)} />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Title"><input className="input" maxLength={60} value={cfg.location.title} onChange={(e) => setLoc('title', e.target.value)} /></Field>
                <Field label="Subtitle"><input className="input" maxLength={160} value={cfg.location.subtitle} onChange={(e) => setLoc('subtitle', e.target.value)} /></Field>
                <Field label="Info note" className="sm:col-span-2"><textarea rows={2} className="input" maxLength={200} value={cfg.location.note} onChange={(e) => setLoc('note', e.target.value)} /></Field>
                <Field label="Allow button text"><input className="input" maxLength={30} value={cfg.location.allowText} onChange={(e) => setLoc('allowText', e.target.value)} /></Field>
                <Field label="Skip button text"><input className="input" maxLength={30} disabled={cfg.location.required} value={cfg.location.skipText} onChange={(e) => setLoc('skipText', e.target.value)} /></Field>
              </div>
              <div className="max-w-xs"><ImageField label="Illustration (optional)" preset="slide" value={cfg.location.image} onChange={(v) => setLoc('image', v)} /></div>
            </div>
          )}

          {tab === 'splash' && cfg && (
            <div className="card space-y-5 p-6">
              <div><h2 className="font-semibold">Splash screen</h2><p className="text-xs text-stone-500">First screen while the app loads.</p></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Tagline"><input className="input" maxLength={60} value={cfg.splash.tagline} onChange={(e) => setSplash('tagline', e.target.value)} /></Field>
                <Field label="Loading text"><input className="input" maxLength={40} value={cfg.splash.loadingText} onChange={(e) => setSplash('loadingText', e.target.value)} /></Field>
                <ImageField label="Logo" preset="splashLogo" value={cfg.splash.logo} onChange={(v) => setSplash('logo', v)} />
                <ImageField label="Background image" preset="splash" value={cfg.splash.image} onChange={(v) => setSplash('image', v)} />
              </div>
            </div>
          )}
        </div>

        <div className="xl:sticky xl:top-0 xl:self-start">
          <p className="mb-3 text-center text-xs font-semibold uppercase tracking-wider text-stone-400">Live preview</p>
          {tab === 'slides' && <SlidePreview slide={current} index={activeIndex} total={active.length} showSkip={cfg?.showSkip} />}
          {tab === 'location' && cfg && <LocationPreview cfg={cfg.location} />}
          {tab === 'splash' && cfg && <SplashPreview cfg={cfg.splash} />}
        </div>
      </div>

      <Modal open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?._id ? 'Edit slide' : 'Add slide'}
        footer={<><button className="btn-ghost" onClick={() => setEditing(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={saveSlide}>{busy && <Spinner className="h-4 w-4 text-white" />}Save slide</button></>}>
        {editing && (
          <div className="space-y-4">
            <Field label="Title" hint={`${editing.title.length}/80`}><input className="input" maxLength={80} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} placeholder="Fresh Fruits Delivered to Your Doorstep" /></Field>
            <Field label="Subtitle"><textarea rows={2} className="input" maxLength={200} value={editing.subtitle} onChange={(e) => setEditing({ ...editing, subtitle: e.target.value })} placeholder="Enjoy the goodness of nature's best fruits" /></Field>
            <Field label="Button text"><input className="input" maxLength={30} value={editing.buttonText} onChange={(e) => setEditing({ ...editing, buttonText: e.target.value })} /></Field>
            <ImageField label="Slide image" preset="slide" value={editing.image} onChange={(v) => setEditing({ ...editing, image: v })} />
            <Toggle label="Active" checked={editing.isActive} onChange={(v) => setEditing({ ...editing, isActive: v })} />
          </div>
        )}
      </Modal>
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={remove} busy={busy} title="Delete slide?" text={`"${removing?.title}" will be removed from the app.`} />
    </>
  );
}
