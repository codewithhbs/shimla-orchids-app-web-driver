import { ArrowRight, MapPin, Signal, Wifi, BatteryFull, ImageIcon } from 'lucide-react';
import { imgSrc } from '../lib/format.js';

function Frame({ children }) {
  return (
    <div className="mx-auto w-[270px] rounded-[2.6rem] border-[10px] border-stone-900 bg-stone-900 shadow-2xl">
      <div className="relative h-[540px] overflow-hidden rounded-[2rem] bg-[#fbf8f0]">
        <div className="flex items-center justify-between px-5 pt-3 text-[11px] font-semibold text-stone-800">
          <span>9:41</span>
          <span className="absolute left-1/2 top-2 h-5 w-20 -translate-x-1/2 rounded-full bg-stone-900" />
          <span className="flex items-center gap-1"><Signal className="h-3 w-3" /><Wifi className="h-3 w-3" /><BatteryFull className="h-3.5 w-3.5" /></span>
        </div>
        {children}
      </div>
    </div>
  );
}

const Img = ({ src, className }) => (imgSrc(src)
  ? <img src={imgSrc(src)} alt="" className={className} />
  : <div className={`flex items-center justify-center bg-brand-50 text-brand-300 ${className}`}><ImageIcon className="h-10 w-10" /></div>);

export function SlidePreview({ slide, index = 0, total = 3, showSkip = true }) {
  return (
    <Frame>
      <div className="flex h-[calc(100%-24px)] flex-col px-5 pb-6">
        <div className="h-6 text-right text-xs font-medium text-brand-700">{showSkip && 'Skip'}</div>
        <h2 className="mt-3 text-[22px] font-extrabold leading-tight text-brand-700">{slide?.title || 'Slide title'}</h2>
        <p className="mt-2 text-[13px] leading-snug text-stone-600">{slide?.subtitle || 'Short subtitle goes here'}</p>
        <Img src={slide?.image} className="-mx-5 mt-4 h-56 w-[calc(100%+2.5rem)] object-cover" />
        <div className="mt-auto flex justify-center gap-1.5 pb-4">
          {Array.from({ length: Math.max(total, 1) }).map((_, i) => <span key={i} className={`h-1.5 rounded-full ${i === index ? 'w-4 bg-brand-700' : 'w-1.5 bg-stone-300'}`} />)}
        </div>
        <button className="flex w-full items-center justify-center gap-2 rounded-xl bg-brand-700 py-3 text-sm font-semibold text-white">{slide?.buttonText || 'Next'} <ArrowRight className="h-4 w-4" /></button>
      </div>
    </Frame>
  );
}

export function LocationPreview({ cfg }) {
  return (
    <Frame>
      <div className="flex h-[calc(100%-24px)] flex-col items-center px-5 pb-6 text-center">
        {imgSrc(cfg?.image) ? <img src={imgSrc(cfg.image)} alt="" className="mt-6 h-40 w-full object-contain" /> : (
          <div className="mt-8 flex h-36 w-36 items-center justify-center rounded-full bg-brand-50"><MapPin className="h-16 w-16 fill-apple text-apple" /></div>
        )}
        <h2 className="mt-6 text-xl font-extrabold text-brand-700">{cfg?.title}</h2>
        <p className="mt-2 text-[13px] text-stone-600">{cfg?.subtitle}</p>
        {cfg?.note && (
          <div className="mt-5 flex items-center gap-3 rounded-xl bg-brand-50 p-3 text-left text-[12px] text-stone-700">
            <MapPin className="h-5 w-5 shrink-0 text-brand-700" />{cfg.note}
          </div>
        )}
        <div className="mt-auto w-full">
          <button className="w-full rounded-xl bg-brand-700 py-3 text-sm font-semibold text-white">{cfg?.allowText}</button>
          {!cfg?.required && <button className="mt-3 w-full py-1 text-sm font-semibold text-brand-700">{cfg?.skipText}</button>}
        </div>
      </div>
    </Frame>
  );
}

export function SplashPreview({ cfg }) {
  return (
    <Frame>
      <div className="relative flex h-[calc(100%-24px)] flex-col items-center">
        {imgSrc(cfg?.image) && <img src={imgSrc(cfg.image)} alt="" className="absolute inset-x-0 bottom-0 h-1/2 w-full object-cover" />}
        <div className="relative mt-16 flex h-36 w-36 items-center justify-center rounded-full border-4 border-amber-300 bg-white shadow-lg">
          {imgSrc(cfg?.logo) ? <img src={imgSrc(cfg.logo)} alt="" className="h-28 w-28 object-contain" /> : <span className="text-center text-sm font-extrabold leading-tight text-brand-700">SHIMLA<br />ORCHARDS</span>}
        </div>
        <p className="relative mt-3 text-[11px] font-bold uppercase tracking-widest text-apple">{cfg?.tagline}</p>
        <div className="relative mt-auto mb-6 flex flex-col items-center gap-2 rounded-xl bg-white/80 px-4 py-2">
          <span className="h-5 w-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-700" />
          <span className="text-xs font-medium text-stone-700">{cfg?.loadingText}</span>
        </div>
      </div>
    </Frame>
  );
}
