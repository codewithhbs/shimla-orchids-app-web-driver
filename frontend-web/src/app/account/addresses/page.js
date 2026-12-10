'use client';
import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Plus, Pencil, Trash2, MapPin } from 'lucide-react';
import { get, del, patch } from '@/lib/api';
import { Modal, PageSpinner, Empty } from '@/components/ui';
import AddressForm from '@/components/AddressForm';

export default function AddressesPage() {
  const [rows, setRows] = useState(null);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => get('/addresses').then(setRows).catch(() => setRows([])), []);
  useEffect(() => { load(); }, [load]);
  const remove = async (a) => { if (!confirm('Delete this address?')) return; try { await del(`/addresses/${a._id}`); toast.success('Deleted'); load(); } catch (e) { toast.error(e.message); } };
  const makeDefault = async (a) => { try { await patch(`/addresses/${a._id}`, { isDefault: true }); load(); } catch (e) { toast.error(e.message); } };
  if (!rows) return <PageSpinner />;
  return (
    <div>
      <div className="mb-4 flex items-center justify-between"><h1 className="text-xl font-bold">Saved addresses</h1><button className="btn-primary" onClick={() => setEdit({})}><Plus className="h-4 w-4" />Add address</button></div>
      {!rows.length ? <div className="card"><Empty icon={MapPin} title="No saved addresses" text="Add one for faster checkout." /></div> : (
        <div className="grid gap-3 sm:grid-cols-2">{rows.map((a) => (
          <div key={a._id} className="card p-5 text-sm">
            <div className="mb-2 flex items-center gap-2"><span className="chip">{a.label || 'Home'}</span>{a.isDefault && <span className="chip bg-brand-700 text-white">Default</span>}</div>
            <p className="font-semibold">{a.name} · {a.mobile}</p>
            <p className="mt-1 text-stone-500">{[a.line1, a.landmark, a.city, a.state, a.pincode].filter(Boolean).join(', ')}</p>
            <div className="mt-4 flex gap-4 font-semibold">
              <button className="flex items-center gap-1 text-brand-700" onClick={() => setEdit(a)}><Pencil className="h-4 w-4" />Edit</button>
              <button className="flex items-center gap-1 text-red-600" onClick={() => remove(a)}><Trash2 className="h-4 w-4" />Delete</button>
              {!a.isDefault && <button className="ml-auto text-stone-500" onClick={() => makeDefault(a)}>Set default</button>}
            </div>
          </div>))}
        </div>)}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?._id ? 'Edit address' : 'Add address'} size="max-w-xl">
        {edit && <AddressForm initial={edit._id ? edit : undefined} onCancel={() => setEdit(null)} onSaved={() => { setEdit(null); load(); }} />}
      </Modal>
    </div>
  );
}
