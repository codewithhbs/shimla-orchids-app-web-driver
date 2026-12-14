import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Plus, Pencil, Trash2, Save, ChevronRight, FolderTree } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { FormFields } from '../components/form.jsx';
import { Active, Thumb, Badge } from '../components/cells.jsx';
import { PageHeader, PageLoader, Modal, Confirm, Spinner, Empty } from '../components/ui.jsx';
import { useFetch } from '../lib/hooks.js';
import { get, post, patch, del, errMsg } from '../api/client.js';
import { useAuth } from '../context/AuthContext.jsx';
import { UNITS } from '../lib/labels.js';
import ProductBadges from '../components/ProductBadges.jsx';
import ProductTags from '../components/ProductTags.jsx';
import VendorPacks from '../components/VendorPacks.jsx';
import { rupees } from '../lib/format.js';

const categoryFields = [
  { name: 'name', label: 'Name', required: true },
  { name: 'parent', label: 'Parent category', type: 'ref', endpoint: '/categories', placeholder: 'None (top level)' },
  { name: 'sortOrder', label: 'Sort order', type: 'number' },
  { name: 'isActive', label: 'Active', type: 'switch' },
  { name: 'image', label: 'Category image', type: 'image', preset: 'category', full: true },
  { name: 'seo', label: 'SEO', type: 'seo' },
];

export function Categories() {
  const tree = useFetch('/categories/tree');
  const names = useMemo(() => {
    const m = {};
    const walk = (list, path = '') => list?.forEach((c) => { m[c._id] = path ? `${path} › ${c.name}` : c.name; walk(c.children, m[c._id]); });
    walk(tree.data);
    return m;
  }, [tree.data]);
  return (
    <ResourcePage title="Categories" subtitle="Fruits, vegetables and their sub-categories." endpoint="/categories" perm="catalog" itemName="category" createLabel="Add category"
      defaults={{ isActive: true, sortOrder: 0 }} fields={categoryFields} wide reloadKey={tree.data?.length}
      filters={[{ key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] }]}
      deleteText="Category will be disabled. It must not have active sub-categories or products."
      columns={[
        { label: 'Category', render: (r) => <div className="flex items-center gap-3"><Thumb src={r.image} /><div><p className="font-semibold">{r.name}</p><p className="text-xs text-stone-500">/{r.slug}</p></div></div> },
        { label: 'Parent', render: (r) => (r.parent ? <span className="flex items-center gap-1 text-stone-600"><FolderTree className="h-3.5 w-3.5" />{names[r.parent] || '…'}</span> : <Badge tone="green">Top level</Badge>) },
        { key: 'sortOrder', label: 'Order' },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}

const productFields = [
  // Basic info
  { name: 'name', label: 'Product name', required: true },
  { name: 'sku', label: 'Product SKU (optional)', placeholder: 'SHM-APL-01', upper: true },
  { name: 'category', label: 'Category', type: 'ref', endpoint: '/categories', required: true },
  { name: 'subCategory', label: 'Sub-category', type: 'ref', endpoint: '/categories', placeholder: 'None' },
  { name: 'vendor', label: 'Vendor', type: 'ref', endpoint: '/vendors', placeholder: 'No vendor' },
  { name: 'shortDescription', label: 'Short description', placeholder: 'Crisp, sweet hand-picked Shimla apples', full: true },
  { name: 'description', label: 'Description', type: 'textarea', rows: 4, full: true },
  { name: 'badges', label: 'Badges (shown on the product card, max 3)', type: 'custom', full: true, render: ({ value, onChange }) => <ProductBadges value={value} onChange={onChange} /> },
  { name: 'tags', label: 'Search tags (extra words that find this product)', type: 'custom', full: true, render: ({ value, onChange, form }) => <ProductTags value={value} onChange={onChange} name={form?.name} /> },

  // Fresh produce metadata
  { name: 'origin', label: 'Origin', placeholder: 'Shimla, HP' },
  { name: 'shelfLife', label: 'Shelf life', placeholder: '4–5 days' },
  { name: 'storageTip', label: 'Storage tip', placeholder: 'Store in a cool, dry place', full: true },
  { name: 'isOrganic', label: 'Organic', type: 'switch' },
  { name: 'isPerishable', label: 'Perishable', type: 'switch' },
  { name: 'returnable', label: 'Returnable', type: 'switch' },

  // Merchandising & limits
  { name: 'sortOrder', label: 'Sort order', type: 'number' },
  { name: 'maxOrderQty', label: 'Max order qty (0 = unlimited)', type: 'number' },
  { name: 'isFeatured', label: 'Featured (Fresh picks rail)', type: 'switch' },

  // Tax & status
  { name: 'hsnCode', label: 'HSN code', placeholder: '0808' },
  { name: 'taxPercent', label: 'GST %', type: 'select', numeric: true, required: true, options: [0, 5, 12, 18, 28].map((v) => ({ value: v, label: `${v}%` })) },
  { name: 'isActive', label: 'Active (visible in app)', type: 'switch' },

  // Media, attributes & SEO
  { name: 'images', label: 'Images (first = cover)', type: 'images', preset: 'product', full: true },
  { name: 'attributes', label: 'Extra attributes', type: 'keyvalue', full: true },
  { name: 'seo', label: 'SEO', type: 'seo', full: true },
];

const parseTags = (v) =>
  Array.isArray(v)
    ? v
    : String(v || '')
        .split(',')
        .map((t) => t.trim().toLowerCase())
        .filter(Boolean);

const productBody = (f) => ({
  name: f.name,
  sku: f.sku || undefined,
  category: f.category?._id || f.category,
  subCategory: f.subCategory?._id || f.subCategory || null,
  vendor: f.vendor?._id || f.vendor || null,
  shortDescription: f.shortDescription || '',
  description: f.description || '',
  tags: parseTags(f.tags),
  badges: f.badges || [],
  origin: f.origin || '',
  shelfLife: f.shelfLife || '',
  storageTip: f.storageTip || '',
  isOrganic: Boolean(f.isOrganic),
  isPerishable: f.isPerishable ?? true,
  returnable: Boolean(f.returnable),
  badge: '', // old single badge, now part of badges
  isFeatured: Boolean(f.isFeatured),
  sortOrder: Number(f.sortOrder || 0),
  maxOrderQty: Number(f.maxOrderQty || 0),
  hsnCode: f.hsnCode || undefined,
  taxPercent: Number(f.taxPercent ?? 0),
  isActive: Boolean(f.isActive),
  images: f.images || [],
  attributes: f.attributes || {},
  seo: f.seo,
});

export function Products() {
  const nav = useNavigate();
  return (
    <ResourcePage
      title="Products"
      subtitle="Click a product to manage its weights / variants."
      endpoint="/products"
      perm="catalog"
      itemName="product"
      createLabel="Add product"
      defaults={{
        isActive: true,
        isPerishable: true,
        isOrganic: false,
        returnable: false,
        isFeatured: false,
        sortOrder: 0,
        maxOrderQty: 0,
        taxPercent: 0,
        tags: '',
        badges: [],
        images: [],
        attributes: {},
      }}
      fields={productFields}
      wide
      toBody={productBody}
      onRowClick={(r) => nav(`/catalog/products/${r._id}`)}
      canEdit={false}
      rowActions={(r) => (
        <button title="Edit" className="icon-btn hover:text-brand-700" onClick={() => nav(`/catalog/products/${r._id}`)}>
          <Pencil className="h-4 w-4" />
        </button>
      )}
      filters={[
        { key: 'isActive', label: 'All status', options: [{ value: 'true', label: 'Active' }, { value: 'false', label: 'Inactive' }] },
        { key: 'isFeatured', label: 'All featured', options: [{ value: 'true', label: 'Featured' }, { value: 'false', label: 'Not featured' }] },
        { key: 'isOrganic', label: 'All types', options: [{ value: 'true', label: 'Organic' }, { value: 'false', label: 'Regular' }] },
      ]}
      columns={[
        {
          label: 'Product',
          render: (r) => (
            <div className="flex items-center gap-3">
              <Thumb src={r.images?.[0]} className="h-11 w-11" />
              <div>
                <div className="flex items-center gap-1.5">
                  <p className="font-semibold">{r.name}</p>
                  {(r.badges?.length ? r.badges : r.badge ? [r.badge] : []).map((b) => <Badge key={b} tone="green">{b}</Badge>)}
                  {r.isFeatured && <Badge tone="amber">Featured</Badge>}
                </div>
                <p className="text-xs text-stone-500">/{r.slug}{r.origin ? ` · ${r.origin}` : ''}</p>
              </div>
            </div>
          ),
        },
        {
          label: 'Category',
          render: (r) => (
            <span>
              {r.category?.name || '—'}
              {r.subCategory?.name ? <span className="text-xs text-stone-500"> › {r.subCategory.name}</span> : null}
            </span>
          ),
        },
        { label: 'Vendor', render: (r) => r.vendor?.name || '—' },
        { key: 'sortOrder', label: 'Order' },
        { label: 'GST', render: (r) => `${r.taxPercent || 0}%` },
        { label: 'Status', render: (r) => <Active v={r.isActive} /> },
        { label: '', render: () => <ChevronRight className="h-4 w-4 text-stone-300" /> },
      ]}
    />
  );
}

const variantFields = [
  { name: 'label', label: 'Label (shown in app)', required: true, placeholder: '1 kg' },
  { name: 'sku', label: 'SKU', required: true, placeholder: 'APL-1KG', upper: true },
  { name: 'unit', label: 'Unit', type: 'select', options: UNITS, required: true },
  { name: 'quantity', label: 'Quantity (in unit)', type: 'number', required: true },
  { name: 'isActive', label: 'Active', type: 'switch' },
  { name: 'vendorPacks', label: 'Vendor units & rates (bulk portal only)', type: 'custom', full: true, render: (p) => <VendorPacks {...p} /> },
];

export function ProductEdit() {
  const { id } = useParams();
  const nav = useNavigate();
  const { can } = useAuth();
  const write = can('catalog.write');
  const [form, setForm] = useState(null);
  const [variants, setVariants] = useState([]);
  const [vForm, setVForm] = useState(null);
  const [removing, setRemoving] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const r = await get(`/products/${id}`);
    const { variants: v, ...p } = r.data;
    setForm({
      ...p,
      tags: Array.isArray(p.tags) ? p.tags.join(', ') : p.tags || '',
      badges: p.badges?.length ? p.badges : p.badge ? [p.badge.slice(0, 24)] : [],
      attributes: p.attributes || {},
    });
    setVariants(v);
  };
  useEffect(() => { load().catch((e) => toast.error(errMsg(e))); /* eslint-disable-next-line */ }, [id]);

  const save = async () => {
    setBusy(true);
    try { await patch(`/products/${id}`, productBody(form)); toast.success('Product saved'); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const saveVariant = async () => {
    const vendorPacks = (vForm.vendorPacks || []).map((k) => ({ ...k, label: k.label.trim(), size: Number(k.size), minQty: Number(k.minQty) || 1 }));
    if (vendorPacks.some((k) => !k.label || !Number.isInteger(k.size) || k.size < 1 || !(k.price >= 100))) return toast.error('Each vendor unit needs a name, whole number size and price (₹1 or more)');
    setBusy(true);
    try {
      const body = { vendorPacks, product: id, label: vForm.label, sku: vForm.sku, unit: vForm.unit, quantity: vForm.quantity, isActive: vForm.isActive };
      if (vForm._id) await patch(`/variants/${vForm._id}`, body); else await post('/variants', body);
      toast.success('Variant saved'); setVForm(null); load();
    } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };
  const removeVariant = async () => {
    setBusy(true);
    try { await del(`/variants/${removing._id}`); toast.success('Variant disabled'); setRemoving(null); load(); } catch (e) { toast.error(errMsg(e)); } finally { setBusy(false); }
  };

  if (!form) return <PageLoader />;
  return (
    <>
      <Link to="/catalog/products" className="mb-3 inline-flex items-center gap-1 text-sm text-stone-500 hover:text-stone-800"><ArrowLeft className="h-4 w-4" />Products</Link>
      <PageHeader title={form.name} subtitle={`/${form.slug}`} actions={write && <button className="btn-primary" disabled={busy} onClick={save}>{busy ? <Spinner className="h-4 w-4 text-white" /> : <Save className="h-4 w-4" />}Save product</button>} />
      <div className="grid gap-6 xl:grid-cols-[1fr_420px]">
        <div className="card p-6"><FormFields fields={productFields} form={form} setForm={setForm} /></div>
        <div className="card self-start">
          <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
            <div><h2 className="font-semibold">Weights / variants</h2><p className="text-xs text-stone-500">Price & stock per branch → Inventory</p></div>
            {write && <button className="btn-primary py-2" onClick={() => setVForm({ isActive: true, unit: 'kg', quantity: 1, label: '', sku: '' })}><Plus className="h-4 w-4" />Add</button>}
          </div>
          {!variants.length ? <Empty text="No variants yet. Add 500 g, 1 kg…" /> : (
            <ul className="divide-y divide-stone-100">
              {variants.map((v) => (
                <li key={v._id} className="flex items-center gap-3 px-5 py-3">
                  <div className="flex-1"><p className={`font-semibold ${v.isActive ? '' : 'text-stone-400 line-through'}`}>{v.label}</p><p className="text-xs text-stone-500">{v.sku} · {v.quantity} {v.unit}</p>{v.vendorPacks?.length > 0 && <p className="text-xs font-semibold text-brand-700">Vendor: {v.vendorPacks.map((k) => `${k.label} ${rupees(k.price)}`).join(', ')}</p>}</div>
                  <Link to={`/inventory?variant=${v._id}`} className="text-xs font-semibold text-brand-700 hover:underline">Stock</Link>
                  {write && <><button className="icon-btn" onClick={() => setVForm({ ...v })}><Pencil className="h-4 w-4" /></button><button className="icon-btn hover:text-red-600" onClick={() => setRemoving(v)}><Trash2 className="h-4 w-4" /></button></>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
      <Modal open={Boolean(vForm)} onClose={() => setVForm(null)} title={vForm?._id ? 'Edit variant' : 'Add variant'}
        footer={<><button className="btn-ghost" onClick={() => setVForm(null)}>Cancel</button><button className="btn-primary" disabled={busy} onClick={saveVariant}>Save</button></>}>
        {vForm && <FormFields fields={variantFields} form={vForm} setForm={setVForm} />}
      </Modal>
      <Confirm open={Boolean(removing)} onClose={() => setRemoving(null)} onConfirm={removeVariant} busy={busy} title="Disable variant?" text={`${removing?.label} will be hidden from the app.`} />
    </>
  );
}