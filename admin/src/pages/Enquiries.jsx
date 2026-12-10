import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Phone, Mail, MessageCircle, UserPlus, Save } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { StatusPill, When, Badge } from '../components/cells.jsx';
import { Drawer, Field, Spinner } from '../components/ui.jsx';
import { patch, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { csv } from '../lib/labels.js';
import { dateTime } from '../lib/format.js';

const STATUS = ['new', 'contacted', 'converted', 'closed'];

function EnquiryDrawer({ e, onClose, onSaved }) {
  const { can } = useAuth();
  const [f, setF] = useState({});
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (e) setF({ status: e.status, notes: e.notes || '' }); }, [e]);
  if (!e) return <Drawer open={false} onClose={onClose} />;
  const save = async () => {
    setBusy(true);
    try { await patch(`/enquiries/${e._id}`, f); toast.success('Saved'); onSaved(); } catch (err) { toast.error(errMsg(err)); } finally { setBusy(false); }
  };
  const rows = e.type === 'partner'
    ? [['City', e.city], ['Pincode', e.pincode], ['Vehicle', e.vehicleType], ['Driving licence', e.hasLicense ? 'Yes' : 'No'], ['Experience', e.experience], ['Availability', e.availability], ['Message', e.message]]
    : [['Subject', e.subject], ['Message', e.message]];
  const driverLink = `/drivers?new=1&name=${encodeURIComponent(e.name)}&mobile=${e.mobile}&vehicle=${encodeURIComponent(e.vehicleType || '')}`;
  return (
    <Drawer open onClose={onClose} title={e.type === 'partner' ? 'Delivery partner application' : 'Contact enquiry'}>
      <div className="space-y-5">
        <div>
          <p className="text-lg font-semibold">{e.name}</p>
          <p className="text-sm text-stone-500">{dateTime(e.createdAt)} · via {e.source}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <a href={`tel:+91${e.mobile}`} className="btn-ghost py-1.5"><Phone className="h-4 w-4" />{e.mobile}</a>
            <a href={`https://wa.me/91${e.mobile}`} target="_blank" rel="noreferrer" className="btn-ghost py-1.5"><MessageCircle className="h-4 w-4" />WhatsApp</a>
            {e.email && <a href={`mailto:${e.email}`} className="btn-ghost py-1.5"><Mail className="h-4 w-4" />{e.email}</a>}
          </div>
        </div>
        <dl className="divide-y divide-stone-100 rounded-xl border border-stone-200">
          {rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="grid grid-cols-3 gap-3 px-4 py-2.5 text-sm"><dt className="text-stone-500">{k}</dt><dd className="col-span-2 whitespace-pre-wrap font-medium">{v}</dd></div>)}
        </dl>
        {can('support.write') && (
          <div className="space-y-4">
            <Field label="Status"><div className="flex flex-wrap gap-2">{STATUS.map((s) => <button key={s} type="button" onClick={() => setF({ ...f, status: s })} className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${f.status === s ? 'bg-brand-700 text-white' : 'bg-stone-100 text-stone-600'}`}>{s}</button>)}</div></Field>
            <Field label="Internal notes"><textarea rows={4} className="input" value={f.notes} onChange={(x) => setF({ ...f, notes: x.target.value })} placeholder="Called, documents pending…" /></Field>
            <div className="flex flex-wrap gap-2">
              <button className="btn-primary" disabled={busy} onClick={save}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save</button>
              {e.type === 'partner' && can('drivers.write') && <Link to={driverLink} className="btn-ghost" onClick={() => patch(`/enquiries/${e._id}`, { status: 'converted' }).catch(() => {})}><UserPlus className="h-4 w-4" />Create driver account</Link>}
            </div>
          </div>
        )}
        {e.handledBy && <p className="text-xs text-stone-400">Last updated by {e.handledBy.name}</p>}
      </div>
    </Drawer>
  );
}

function Leads({ type, title, subtitle }) {
  const [sel, setSel] = useState(null);
  const [k, setK] = useState(0);
  const partner = type === 'partner';
  const cols = partner
    ? [['Date', (r) => dateTime(r.createdAt)], ['Name', (r) => r.name], ['Mobile', (r) => r.mobile], ['Email', (r) => r.email], ['City', (r) => r.city], ['Pincode', (r) => r.pincode], ['Vehicle', (r) => r.vehicleType], ['Licence', (r) => (r.hasLicense ? 'Yes' : 'No')], ['Status', (r) => r.status], ['Notes', (r) => r.notes]]
    : [['Date', (r) => dateTime(r.createdAt)], ['Name', (r) => r.name], ['Mobile', (r) => r.mobile], ['Email', (r) => r.email], ['Subject', (r) => r.subject], ['Message', (r) => r.message], ['Status', (r) => r.status]];
  return (
    <>
      <ResourcePage title={title} subtitle={subtitle} endpoint="/enquiries" params={{ type }} perm="support" itemName={partner ? 'application' : 'enquiry'} canCreate={false} canEdit={false} reloadKey={k}
        filters={[{ key: 'status', label: 'All status', options: STATUS }, { key: 'from', label: 'From', type: 'date' }, { key: 'to', label: 'To', type: 'date' }]}
        onRowClick={setSel}
        rowActions={undefined}
        headerActions={<ExportBtn type={type} cols={cols} />}
        columns={partner ? [
          { label: 'Applicant', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-stone-500">{r.mobile}</p></div> },
          { label: 'City', render: (r) => <span>{r.city} <span className="text-xs text-stone-400">{r.pincode}</span></span> },
          { label: 'Vehicle', render: (r) => <span>{r.vehicleType} {r.hasLicense && <Badge tone="sky">DL</Badge>}</span> },
          { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
          { label: 'Applied', render: (r) => <When v={r.createdAt} /> },
        ] : [
          { label: 'From', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-stone-500">{r.mobile}{r.email && ` · ${r.email}`}</p></div> },
          { label: 'Message', render: (r) => <div className="max-w-md"><p className="font-medium">{r.subject}</p><p className="truncate text-xs text-stone-500">{r.message}</p></div> },
          { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
          { label: 'Received', render: (r) => <When v={r.createdAt} /> },
        ]} />
      <EnquiryDrawer e={sel} onClose={() => setSel(null)} onSaved={() => { setSel(null); setK(k + 1); }} />
    </>
  );
}

function ExportBtn({ type, cols }) {
  const [busy, setBusy] = useState(false);
  const run = async () => {
    setBusy(true);
    try {
      const { get } = await import('../api/client.js');
      const r = await get('/enquiries', { type, limit: 1000 });
      csv(r.data, cols, `${type}-enquiries.csv`);
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return <button className="btn-ghost" disabled={busy} onClick={run}>{busy && <Spinner className="h-4 w-4" />}Export CSV</button>;
}

export const PartnerApplications = () => <Leads type="partner" title="Delivery Partner Applications" subtitle="From the website ‘Become a delivery partner’ form. Approve → create driver account." />;
export const ContactEnquiries = () => <Leads type="contact" title="Contact Enquiries" subtitle="Messages from the website contact form." />;
