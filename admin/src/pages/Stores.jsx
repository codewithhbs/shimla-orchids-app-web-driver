import toast from 'react-hot-toast';
import { Star, MapPin } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { Active, Badge, Money } from '../components/cells.jsx';
import { post, errMsg } from '../api/client.js';
import { userLabel } from '../lib/labels.js';

const storeFields = [
  { name: 'name', label: 'Branch name', required: true },
  { name: 'code', label: 'Code', required: true, upper: true, placeholder: 'ROH' },
  { name: 'type', label: 'Type', type: 'select', options: ['main', 'branch'], required: true },
  { name: 'mobile', label: 'Mobile', maxLength: 10 },
  { name: 'vendor', label: 'Vendor', type: 'ref', endpoint: '/vendors' },
  { name: 'manager', label: 'Manager (staff)', type: 'ref', endpoint: '/staff', labelFn: userLabel },
  { name: 'openTime', label: 'Opens', type: 'time' },
  { name: 'closeTime', label: 'Closes', type: 'time' },
  { name: 'isActive', label: 'Active', type: 'switch' },
  { name: 'address', label: 'Address', type: 'textarea', rows: 2 },
  { name: 'location', label: 'Location on map', type: 'location', hint: 'Search or click on map. Used for distance & delivery ETA.', onAddress: (a, setForm) => setForm((f) => ({ ...f, address: f.address || a.address })) },
];
const id = (v) => v?._id || v || null;

export function Stores() {
  return (
    <ResourcePage title="Stores / Branches" subtitle="Branches that receive and fulfil orders." endpoint="/stores" perm="stores" itemName="branch" createLabel="Add branch" paginated={false} search={false} wide
      defaults={{ type: 'branch', openTime: '07:00', closeTime: '22:00', isActive: true }} fields={storeFields}
      toBody={(f) => ({ name: f.name, code: f.code, type: f.type, mobile: f.mobile, vendor: id(f.vendor), manager: id(f.manager), openTime: f.openTime, closeTime: f.closeTime, address: f.address, location: f.location?.coordinates ? f.location : undefined, isActive: f.isActive })}
      rowActions={(r, reload) => !r.isDefault && r.isActive && (
        <button title="Make default" className="icon-btn hover:text-amber-500" onClick={async () => { try { await post(`/stores/${r._id}/default`); toast.success('Default branch changed'); reload(); } catch (e) { toast.error(errMsg(e)); } }}><Star className="h-4 w-4" /></button>
      )}
      columns={[
        { label: 'Branch', render: (r) => <div><p className="flex items-center gap-1.5 font-semibold">{r.name}{r.isDefault && <Badge tone="amber"><Star className="h-3 w-3" />Default</Badge>}</p><p className="text-xs text-stone-500">{r.code} · {r.type}</p></div> },
        { label: 'Timing', render: (r) => `${r.openTime} – ${r.closeTime}` },
        { label: 'Manager', render: (r) => r.manager?.name || '—' },
        { label: 'Location', render: (r) => (r.location?.coordinates ? <a onClick={(e) => e.stopPropagation()} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-brand-700 hover:underline" href={`https://www.google.com/maps?q=${r.location.coordinates[1]},${r.location.coordinates[0]}`}><MapPin className="h-3.5 w-3.5" />View</a> : <span className="text-xs text-red-500">Not set</span>) },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}

export function ServiceAreas() {
  return (
    <ResourcePage title="Service Areas" subtitle="PIN codes each branch delivers to, with delivery charges." endpoint="/service-areas" perm="stores" itemName="service area" createLabel="Add area"
      defaults={{ isActive: true, pincodes: [], deliveryCharge: 0, freeDeliveryAbove: 0, minOrder: 0 }}
      filters={[{ key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
      fields={[
        { name: 'store', label: 'Branch', type: 'ref', endpoint: '/stores', required: true },
        { name: 'name', label: 'Area name', required: true, placeholder: 'Rohini Sector 1–16' },
        { name: 'deliveryCharge', label: 'Delivery charge', type: 'money' },
        { name: 'freeDeliveryAbove', label: 'Free delivery above', type: 'money' },
        { name: 'minOrder', label: 'Minimum order', type: 'money' },
        { name: 'isActive', label: 'Active', type: 'switch' },
        { name: 'pincodes', label: 'PIN codes', type: 'tags', pattern: /^\d{6}$/, placeholder: '110085, 110089… press Enter' },
      ]}
      toBody={(f) => ({ store: id(f.store), name: f.name, pincodes: f.pincodes, deliveryCharge: f.deliveryCharge || 0, freeDeliveryAbove: f.freeDeliveryAbove || 0, minOrder: f.minOrder || 0, isActive: f.isActive })}
      columns={[
        { label: 'Area', render: (r) => <p className="font-semibold">{r.name}</p> },
        { label: 'Branch', render: (r) => r.store?.name },
        { label: 'PIN codes', render: (r) => <div className="flex max-w-xs flex-wrap gap-1">{r.pincodes?.slice(0, 6).map((p) => <Badge key={p}>{p}</Badge>)}{r.pincodes?.length > 6 && <Badge>+{r.pincodes.length - 6}</Badge>}</div> },
        { label: 'Delivery', render: (r) => <Money v={r.deliveryCharge} /> },
        { label: 'Free above', render: (r) => <Money v={r.freeDeliveryAbove} /> },
        { label: 'Min order', render: (r) => <Money v={r.minOrder} /> },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}

export function DeliverySlots() {
  const today = new Date().toLocaleDateString('en-CA');
  return (
    <ResourcePage title="Delivery Slots" subtitle="Time windows customers can choose. Worker auto-creates daily slots from the slot template setting." endpoint="/delivery-slots" perm="stores" itemName="slot" createLabel="Add slot" search={false}
      defaults={{ date: today, start: '10:00', end: '13:00', capacity: 20, isActive: true }}
      filters={[{ key: 'date', label: 'Date', type: 'date' }, { key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
      fields={[
        { name: 'store', label: 'Branch', type: 'ref', endpoint: '/stores', required: true },
        { name: 'date', label: 'Date', type: 'dateString', required: true },
        { name: 'start', label: 'Start', type: 'time', required: true },
        { name: 'end', label: 'End', type: 'time', required: true },
        { name: 'capacity', label: 'Max orders', type: 'number', min: 0 },
        { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      toBody={(f) => ({ store: id(f.store), date: f.date, start: f.start, end: f.end, capacity: Number(f.capacity), isActive: f.isActive })}
      columns={[
        { label: 'Date', render: (r) => <span className="font-semibold">{r.date}</span> },
        { label: 'Time', render: (r) => `${r.start} – ${r.end}` },
        { label: 'Branch', render: (r) => r.store?.name || '—' },
        { label: 'Booked', render: (r) => <div className="w-32"><div className="mb-1 text-xs">{r.booked}/{r.capacity}</div><div className="h-1.5 rounded-full bg-stone-100"><div className={`h-full rounded-full ${r.booked >= r.capacity ? 'bg-red-500' : 'bg-brand-600'}`} style={{ width: `${Math.min(100, (r.booked / (r.capacity || 1)) * 100)}%` }} /></div></div> },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}
