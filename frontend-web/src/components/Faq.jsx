import { ChevronDown } from 'lucide-react';
export default function FaqList({ items = [] }) {
  if (!items.length) return null;
  return (
    <div className="divide-y divide-stone-100 overflow-hidden rounded-3xl border border-stone-100 bg-white">
      {items.map((f, i) => (
        <details key={i} className="group p-5 [&_summary::-webkit-details-marker]:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">{f.q || f.question}<ChevronDown className="h-5 w-5 shrink-0 text-stone-400 transition group-open:rotate-180" /></summary>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-stone-600">{f.a || f.answer}</p>
        </details>))}
    </div>
  );
}
