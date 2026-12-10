export default function Logo({ small }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/favicon.svg" alt="" className={small ? 'h-8 w-8' : 'h-10 w-10'} />
      <div className="leading-tight">
        <p className={`font-extrabold tracking-wide text-brand-700 ${small ? 'text-sm' : 'text-base'}`}>SHIMLA ORCHARDS</p>
        <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-apple">Admin Panel</p>
      </div>
    </div>
  );
}
