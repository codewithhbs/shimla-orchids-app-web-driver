import { useState } from 'react';
import toast from 'react-hot-toast';
import { Link, useSearchParams } from 'react-router-dom';
import { Power, Wallet, ShieldCheck } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { Active, Badge, Money, When, Person, StatusPill } from '../components/cells.jsx';
import { Drawer, PageLoader, Empty, Spinner } from '../components/ui.jsx';
import { useFetch } from '../lib/hooks.js';
import { patch, post, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { rupees, dateTime } from '../lib/format.js';
import { PERMISSIONS } from '../lib/labels.js';
import { StatusBadge } from './LocationAccess.jsx';

/* ---------- Customers ---------- */
export function Customers() {
  const { can } = useAuth();
  const [open, setOpen] = useState(null);
  const [k, setK] = useState(0);
  return (
    <>
      <ResourcePage title="Customers" subtitle="Click a customer to see addresses, orders and location access." endpoint="/customers" perm="customers" itemName="customer" canCreate={false} canDelete={false} reloadKey={k}
        fields={[
          { name: 'name', label: 'Name' }, { name: 'email', label: 'Email', type: 'email' },
          { name: 'gender', label: 'Gender', type: 'select', options: ['male', 'female', 'other'] }, { name: 'dob', label: 'Date of birth', type: 'date' },
        ]}
        toBody={(f) => Object.fromEntries(Object.entries({ name: f.name, email: f.email || undefined, gender: f.gender || undefined, dob: f.dob || undefined }).filter(([, v]) => v !== undefined))}
        onRowClick={(r) => setOpen(r._id)}
        rowActions={(r, reload) => can('customers.write') && (
          <button title={r.isActive ? 'Block' : 'Unblock'} className={`icon-btn ${r.isActive ? 'hover:text-red-600' : 'hover:text-brand-700'}`}
            onClick={async () => { try { await patch(`/customers/${r._id}/status`, { isActive: !r.isActive }); toast.success(r.isActive ? 'Blocked' : 'Unblocked'); reload(); } catch (e) { toast.error(errMsg(e)); } }}><Power className="h-4 w-4" /></button>
        )}
        columns={[
          { label: 'Customer', render: (r) => <Person u={r} /> },
          { label: 'Email', render: (r) => r.email || '—' },
          { label: 'Last login', render: (r) => <When v={r.lastLoginAt} /> },
          { label: 'Joined', render: (r) => <When v={r.createdAt} /> },
          { label: 'Status', render: (r) => (r.deletedAt ? <Badge tone="red">Deleted</Badge> : r.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="red">Blocked</Badge>) },
        ]} />
      <CustomerDrawer id={open} onClose={() => { setOpen(null); setK(k + 1); }} />
    </>
  );
}

function CustomerDrawer({ id, onClose }) {
  const { data } = useFetch(id ? `/customers/${id}` : null);
  return (
    <Drawer open={Boolean(id)} onClose={onClose} title="Customer">
      {!data || data.user._id !== id ? <PageLoader /> : (
        <div className="space-y-6">
          <div><p className="text-lg font-bold">{data.user.name || 'Unnamed'}</p><p className="text-sm text-stone-500">+91 {data.user.mobile} {data.user.email && `· ${data.user.email}`}</p></div>
          <section><h4 className="label">Addresses ({data.addresses.length})</h4>
            {data.addresses.map((a) => <div key={a._id} className="mb-2 rounded-xl border border-stone-200 p-3 text-sm"><p className="font-semibold">{a.label} {a.isDefault && <Badge tone="green">Default</Badge>}</p><p className="text-stone-600">{a.line1}, {a.landmark} {a.city} {a.pincode}</p></div>)}
          </section>
          <section><h4 className="label">Location access</h4>
            {!data.locationConsents?.length ? <p className="text-sm text-stone-500">No record</p> : data.locationConsents.map((c) => <div key={c._id} className="mb-1 flex items-center justify-between text-sm"><StatusBadge s={c.status} /><span className="text-xs text-stone-500">{c.platform} · {[c.area, c.pincode].filter(Boolean).join(', ')} · {dateTime(c.updatedAt)}</span></div>)}
          </section>
          <section><h4 className="label">Recent orders</h4>
            {!data.orders.length ? <p className="text-sm text-stone-500">No orders</p> : data.orders.map((o) => (
              <Link key={o._id} to={`/orders/${o._id}`} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm hover:bg-stone-50"><span className="font-mono text-xs">{o.number}</span><StatusPill s={o.status} /><span>{rupees(o.total)}</span></Link>
            ))}
          </section>
          {data.cart?.items?.length > 0 && <section><h4 className="label">Cart ({data.cart.items.length})</h4>{data.cart.items.map((i, n) => <p key={n} className="text-sm">{i.variant?.label} × {i.quantity}</p>)}</section>}
        </div>
      )}
    </Drawer>
  );
}

/* ---------- Drivers ---------- */
const driverFields = [
  { name: 'name', label: 'Name', required: true },
  { name: 'mobile', label: 'Mobile', required: true, maxLength: 10 },
  { name: 'store', label: 'Branch', type: 'ref', endpoint: '/stores' },
  { name: 'vehicleType', label: 'Vehicle', type: 'select', options: ['bike', 'scooter', 'cycle', 'e-rickshaw', 'van'] },
  { name: 'vehicleNumber', label: 'Vehicle number', upper: true },
  { name: 'licenseNumber', label: 'License number', upper: true },
  { name: 'isVerified', label: 'Verified (can receive orders)', type: 'switch' },
  { name: 'isActive', label: 'Account active', type: 'switch', hidden: (f) => !f._id },
];

const VEHICLES = ['bike', 'scooter', 'cycle', 'e-rickshaw', 'van'];
export function Drivers() {
  const [open, setOpen] = useState(null);
  const [sp] = useSearchParams();
  const v = (sp.get('vehicle') || '').toLowerCase();
  const prefill = sp.get('new') ? { name: sp.get('name') || '', mobile: sp.get('mobile') || '', vehicleType: VEHICLES.find((x) => v.includes(x.replace('e-', ''))) || (v.includes('electric') ? 'scooter' : 'bike') } : null;
  return (
    <>
      <ResourcePage title="Delivery Partners" subtitle="Drivers log in to the driver app with their mobile OTP." endpoint="/drivers" perm="drivers" itemName="driver" createLabel="Add driver" search={false}
        defaults={{ isVerified: true, vehicleType: 'bike' }} fields={driverFields} openWith={prefill}
        idOf={(r) => r.user?._id} deleteText="Driver will be deactivated and logged out."
        toForm={(r) => ({ _id: r.user?._id, name: r.user?.name, mobile: r.user?.mobile, isActive: r.user?.isActive, store: r.store?._id || r.store, vehicleType: r.vehicleType, vehicleNumber: r.vehicleNumber, licenseNumber: r.licenseNumber, isVerified: r.isVerified })}
        toBody={(f) => ({ name: f.name, mobile: f.mobile, store: f.store?._id || f.store || undefined, vehicleType: f.vehicleType, vehicleNumber: f.vehicleNumber, licenseNumber: f.licenseNumber, isVerified: f.isVerified, ...(f._id && { isActive: f.isActive }) })}
        filters={[
          { key: 'isOnline', label: 'Online + offline', options: [{ value: 'true', label: 'Online' }, { value: 'false', label: 'Offline' }] },
          { key: 'isVerified', label: 'All verification', options: [{ value: 'true', label: 'Verified' }, { value: 'false', label: 'Not verified' }] },
        ]}
        onRowClick={(r) => setOpen(r)}
        columns={[
          { label: 'Driver', render: (r) => <Person u={r.user} /> },
          { label: 'Branch', render: (r) => r.store?.name || '—' },
          { label: 'Vehicle', render: (r) => <span className="capitalize">{r.vehicleType || '—'} <span className="text-xs text-stone-500">{r.vehicleNumber}</span></span> },
          { label: 'Online', render: (r) => (r.isOnline ? <Badge tone="green">● Online</Badge> : <Badge>Offline</Badge>) },
          { label: 'Verified', render: (r) => (r.isVerified ? <Badge tone="sky"><ShieldCheck className="h-3 w-3" />Verified</Badge> : <Badge tone="amber">Pending</Badge>) },
          { label: 'Account', render: (r) => <Active v={r.user?.isActive} /> },
        ]} />
      <DriverDrawer d={open} onClose={() => setOpen(null)} />
    </>
  );
}

function DriverDrawer({ d, onClose }) {
  const { can } = useAuth();
  const uid = d?.user?._id;
  const del = useFetch(uid ? `/drivers/${uid}/deliveries` : null);
  const earn = useFetch(uid ? `/drivers/${uid}/earnings` : null);
  const [busy, setBusy] = useState(false);
  const pending = (earn.data?.items || []).filter((e) => e.status === 'pending');
  const payout = async () => {
    setBusy(true);
    try { const r = await post(`/drivers/${uid}/payout`, { ids: pending.map((e) => e._id) }); toast.success(`${r.paid} earnings marked paid`); earn.reload(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  return (
    <Drawer open={Boolean(d)} onClose={onClose} title={d?.user?.name || 'Driver'}>
      {d && (
        <div className="space-y-6">
          <div className="rounded-xl bg-brand-50 p-4">
            <p className="text-xs font-semibold uppercase text-brand-700">Pending payout</p>
            <p className="text-2xl font-bold text-brand-800">{rupees(earn.data?.pending || 0)}</p>
            {can('payments.write') && pending.length > 0 && <button className="btn-primary mt-3" disabled={busy} onClick={payout}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Wallet className="h-4 w-4" />}Mark {pending.length} as paid</button>}
          </div>
          <section><h4 className="label">Recent deliveries</h4>
            {!del.data ? <PageLoader /> : !del.data.length ? <Empty text="No deliveries" /> : del.data.map((x) => (
              <Link key={x._id} to={`/orders/${x.order?._id}`} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm hover:bg-stone-50">
                <span className="font-mono text-xs">{x.order?.number}</span><StatusPill s={x.status} /><span className="text-xs text-stone-500">{dateTime(x.assignedAt)}</span>
              </Link>
            ))}
          </section>
          <section><h4 className="label">Earnings</h4>
            {(earn.data?.items || []).slice(0, 30).map((e) => <div key={e._id} className="flex justify-between py-1 text-sm"><span className="text-stone-500">{dateTime(e.createdAt)}</span><StatusPill s={e.status} /><Money v={e.amount} /></div>)}
          </section>
        </div>
      )}
    </Drawer>
  );
}

/* ---------- Staff & roles ---------- */
export function Staff() {
  return (
    <ResourcePage title="Staff" subtitle="Admin panel users. Empty branches = access to all branches." endpoint="/staff" perm="staff" itemName="staff member" createLabel="Add staff"
      defaults={{ isActive: true, stores: [] }} deleteText="Staff will be deactivated and logged out."
      fields={[
        { name: 'name', label: 'Name', required: true }, { name: 'mobile', label: 'Mobile (login)', required: true, maxLength: 10 },
        { name: 'email', label: 'Email', type: 'email' }, { name: 'role', label: 'Role', type: 'ref', endpoint: '/roles', required: true },
        { name: 'stores', label: 'Branch access', type: 'refs', endpoint: '/stores', hint: 'Leave empty for all branches' },
        { name: 'isActive', label: 'Active', type: 'switch', hidden: (f) => !f._id },
      ]}
      toForm={(r) => ({ ...r, role: r.role?._id, stores: (r.stores || []).map((s) => s._id || s) })}
      toBody={(f) => ({ name: f.name, mobile: f.mobile, email: f.email || undefined, role: f.role?._id || f.role, stores: f.stores || [], ...(f._id && { isActive: f.isActive }) })}
      columns={[
        { label: 'Staff', render: (r) => <Person u={r} /> },
        { label: 'Role', render: (r) => <Badge tone={r.role?.permissions?.includes('*') ? 'violet' : 'sky'}>{r.role?.name || '—'}</Badge> },
        { label: 'Branches', render: (r) => (r.stores?.length ? r.stores.map((s) => s.name).join(', ') : <span className="text-stone-500">All</span>) },
        { label: 'Last login', render: (r) => <When v={r.lastLoginAt} /> },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}

function PermissionMatrix({ value = [], onChange }) {
  const all = value.includes('*');
  const toggle = (p) => onChange(value.includes(p) ? value.filter((x) => x !== p) : [...value, p]);
  return (
    <div className="space-y-3">
      <label className="flex items-center gap-2 rounded-xl bg-violet-50 p-3 text-sm font-semibold text-violet-800"><input type="checkbox" checked={all} onChange={() => onChange(all ? [] : ['*'])} />Super admin (all permissions, incl. staff & roles)</label>
      {!all && (
        <div className="grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {PERMISSIONS.map(([mod, acts]) => (
            <div key={mod} className="flex items-center justify-between border-b border-stone-100 py-2 text-sm">
              <span className="font-medium capitalize">{mod}</span>
              <span className="flex gap-3">{acts.map((a) => <label key={a} className="flex items-center gap-1 text-xs"><input type="checkbox" checked={value.includes(`${mod}.${a}`)} onChange={() => toggle(`${mod}.${a}`)} />{a}</label>)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Roles() {
  return (
    <ResourcePage title="Roles & Permissions" endpoint="/roles" perm="roles" itemName="role" createLabel="Add role" wide
      defaults={{ permissions: ['dashboard.read', 'orders.read'] }} deleteText="Role can be deleted only if no staff uses it."
      fields={[{ name: 'name', label: 'Role name', required: true, full: true }, { name: 'permissions', label: 'Permissions', type: 'custom', full: true, render: (p) => <PermissionMatrix {...p} /> }]}
      toBody={(f) => ({ name: f.name, permissions: f.permissions })}
      columns={[
        { label: 'Role', render: (r) => <span className="font-semibold">{r.name}</span> },
        { label: 'Permissions', render: (r) => (r.permissions?.includes('*') ? <Badge tone="violet">All access</Badge> : <div className="flex max-w-lg flex-wrap gap-1">{r.permissions?.map((p) => <Badge key={p}>{p}</Badge>)}</div>) },
      ]} />
  );
}
