import { Plus, Trash2 } from 'lucide-react';
import { MoneyInput } from './form.jsx';

const PRESETS = ['Peti', 'Box', 'Crate', 'Bag', '5 kg', '10 kg', '25 kg', '50 kg', 'Quintal', 'Dozen'];

// Bulk units for one variant. size = how many of this variant make one unit (25 kg of a "1 kg" variant → 25)
export default function VendorPacks({ value, onChange, form }) {
  const rows = value || [];
  const set = (i, patch) => onChange(rows.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  // "25 kg" on a kg / g variant fills the size by itself
  const rename = (i, label) => {
    const kg = /^\s*(\d+)\s*kg\s*$/i.exec(label)?.[1];
    const each = form.unit === 'kg' ? Number(form.quantity) : form.unit === 'g' ? Number(form.quantity) / 1000 : 0;
    const size = kg && each ? Number(kg) / each : 0;
    set(i, { label, ...(Number.isInteger(size) && size >= 1 && { size }) });
  };
  return (
    <div className="space-y-2">
      <datalist id="vendor-units">{PRESETS.map((p) => <option key={p} value={p} />)}</datalist>
      {rows.map((r, i) => (
        <div key={r._id || i} className="rounded-xl border border-stone-200 p-2">
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-stone-500">Unit name<input className="input mt-0.5" list="vendor-units" placeholder="Peti / 25 kg / custom" maxLength={40} value={r.label} onChange={(e) => rename(i, e.target.value)} /></label>
            <label className="text-xs text-stone-500">Vendor price per unit<div className="mt-0.5"><MoneyInput value={r.price} onChange={(price) => set(i, { price })} /></div></label>
            <label className="text-xs text-stone-500">Contains (× {form.quantity} {form.unit})<input className="input mt-0.5" type="number" min="1" step="1" value={r.size} onChange={(e) => set(i, { size: e.target.value })} /></label>
            <label className="text-xs text-stone-500">Minimum order<input className="input mt-0.5" type="number" min="1" step="1" value={r.minQty} onChange={(e) => set(i, { minQty: e.target.value })} /></label>
          </div>
          <div className="mt-1 flex items-center justify-between text-xs text-stone-500">
            <span>1 {r.label || 'unit'} = {Math.round((Number(r.size) || 0) * (Number(form.quantity) || 0) * 1000) / 1000} {form.unit} from stock</span>
            <button type="button" className="icon-btn hover:text-red-600" aria-label="Remove unit" onClick={() => onChange(rows.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
          </div>
        </div>
      ))}
      <button type="button" className="btn-ghost py-1.5" onClick={() => onChange([...rows, { label: '', size: 1, price: 0, minQty: 1 }])}><Plus className="h-4 w-4" />Add vendor unit</button>
    </div>
  );
}
