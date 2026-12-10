import { Plus, Trash2, ArrowUp, ArrowDown, ExternalLink } from 'lucide-react';
import ResourcePage from '../components/ResourcePage.jsx';
import { Active, StatusPill, When, Thumb, Badge } from '../components/cells.jsx';

const status = { name: 'status', label: 'Status', type: 'select', required: true, options: ['draft', 'published', 'archived'] };
const statusFilter = [{ key: 'status', label: 'All status', options: ['draft', 'published', 'archived'] }];

export function Pages() {
  return (
    <ResourcePage title="Pages" subtitle="About us, Privacy, Terms, Refund policy…" endpoint="/pages" perm="cms" itemName="page" createLabel="Add page" wide
      defaults={{ status: 'draft', showInFooter: false, content: '' }} filters={statusFilter}
      fields={[
        { name: 'title', label: 'Title', required: true }, status,
        { name: 'showInFooter', label: 'Show link in footer', type: 'switch' },
        { name: 'content', label: 'Content (HTML)', type: 'html' },
        { name: 'seo', label: 'SEO', type: 'seo' },
      ]}
      toBody={(f) => ({ title: f.title, status: f.status, showInFooter: f.showInFooter, content: f.content, seo: f.seo })}
      columns={[
        { label: 'Page', render: (r) => <div><p className="font-semibold">{r.title}</p><p className="text-xs text-stone-500">/{r.slug}</p></div> },
        { label: 'Footer', render: (r) => (r.showInFooter ? <Badge tone="sky">Yes</Badge> : '—') },
        { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
        { label: 'Updated', render: (r) => <When v={r.updatedAt} /> },
      ]} />
  );
}

export function Blogs() {
  return (
    <ResourcePage title="Blog Posts" endpoint="/blogs" perm="cms" itemName="post" createLabel="New post" wide
      defaults={{ status: 'draft', tags: [], products: [] }} filters={statusFilter}
      fields={[
        { name: 'title', label: 'Title', required: true }, status,
        { name: 'category', label: 'Category', type: 'ref', endpoint: '/blog-categories' },
        { name: 'coverImage', label: 'Cover image', type: 'image', preset: 'blog', full: true },
        { name: 'excerpt', label: 'Excerpt', type: 'textarea', rows: 2 },
        { name: 'content', label: 'Content (HTML)', type: 'html', required: true },
        { name: 'tags', label: 'Tags', type: 'tags' },
        { name: 'products', label: 'Related products', type: 'refs', endpoint: '/products' },
        { name: 'seo', label: 'SEO', type: 'seo' },
      ]}
      toBody={(f) => ({ title: f.title, status: f.status, category: f.category?._id || f.category || null, coverImage: f.coverImage, excerpt: f.excerpt, content: f.content, tags: f.tags, products: (f.products || []).map((p) => p._id || p), seo: f.seo })}
      columns={[
        { label: 'Post', render: (r) => <div className="flex items-center gap-3"><Thumb src={r.coverImage} className="h-10 w-16" /><div><p className="font-semibold">{r.title}</p><p className="text-xs text-stone-500">/{r.slug}</p></div></div> },
        { label: 'Category', render: (r) => r.category?.name || '—' },
        { label: 'Views', key: 'views' },
        { label: 'Status', render: (r) => <StatusPill s={r.status} /> },
        { label: 'Published', render: (r) => <When v={r.publishedAt} /> },
      ]} />
  );
}

export function BlogCategories() {
  return (
    <ResourcePage title="Blog Categories" endpoint="/blog-categories" perm="cms" itemName="category" createLabel="Add category" defaults={{ isActive: true }}
      fields={[{ name: 'name', label: 'Name', required: true }, { name: 'isActive', label: 'Active', type: 'switch' }, { name: 'seo', label: 'SEO', type: 'seo' }]}
      columns={[{ label: 'Name', render: (r) => <div><p className="font-semibold">{r.name}</p><p className="text-xs text-stone-500">/{r.slug}</p></div> }, { label: 'Status', render: (r) => <Active v={r.isActive} /> }]} />
  );
}

export function Faqs() {
  return (
    <ResourcePage title="FAQs" endpoint="/faqs" perm="cms" itemName="FAQ" createLabel="Add FAQ" defaults={{ group: 'general', sortOrder: 0, isActive: true }}
      filters={[{ key: 'group', label: 'All groups', options: ['general', 'delivery', 'payment', 'orders', 'account'] }]}
      fields={[
        { name: 'question', label: 'Question', required: true, full: true }, { name: 'answer', label: 'Answer', type: 'textarea', required: true },
        { name: 'group', label: 'Group', type: 'select', options: ['general', 'delivery', 'payment', 'orders', 'account'], required: true },
        { name: 'sortOrder', label: 'Sort order', type: 'number' }, { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      columns={[
        { label: 'Question', render: (r) => <div className="max-w-xl"><p className="font-semibold">{r.question}</p><p className="truncate text-xs text-stone-500">{r.answer}</p></div> },
        { label: 'Group', render: (r) => <Badge>{r.group}</Badge> }, { key: 'sortOrder', label: 'Order' }, { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}

function MenuItems({ value = [], onChange }) {
  const set = (i, k, v) => onChange(value.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const move = (i, d) => { const a = [...value]; [a[i], a[i + d]] = [a[i + d], a[i]]; onChange(a); };
  return (
    <div className="space-y-2">
      {value.map((m, i) => (
        <div key={i} className="flex gap-2">
          <input className="input" placeholder="Label" value={m.label} onChange={(e) => set(i, 'label', e.target.value)} />
          <input className="input" placeholder="/about-us or https://…" value={m.url} onChange={(e) => set(i, 'url', e.target.value)} />
          <button type="button" className="icon-btn" disabled={!i} onClick={() => move(i, -1)}><ArrowUp className="h-4 w-4" /></button>
          <button type="button" className="icon-btn" disabled={i === value.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-4 w-4" /></button>
          <button type="button" className="icon-btn" onClick={() => onChange(value.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></button>
        </div>
      ))}
      <button type="button" className="btn-ghost py-1.5" onClick={() => onChange([...value, { label: '', url: '' }])}><Plus className="h-4 w-4" />Add link</button>
    </div>
  );
}

export function Menus() {
  return (
    <ResourcePage title="Menus" subtitle="Header / footer / app menu links." endpoint="/menus" perm="cms" itemName="menu" createLabel="Add menu" search={false} wide defaults={{ location: 'footer', items: [] }}
      fields={[{ name: 'location', label: 'Location', type: 'select', required: true, options: ['header', 'footer', 'app'] }, { name: 'items', label: 'Links', type: 'custom', full: true, render: (p) => <MenuItems {...p} /> }]}
      toBody={(f) => ({ location: f.location, items: (f.items || []).filter((i) => i.label && i.url).map((i, n) => ({ label: i.label, url: i.url, sortOrder: n })) })}
      columns={[{ label: 'Location', render: (r) => <span className="font-semibold capitalize">{r.location}</span> }, { label: 'Links', render: (r) => r.items?.map((i) => i.label).join(' · ') }]} />
  );
}

export function SeoMeta() {
  return (
    <ResourcePage title="SEO Meta" subtitle="Meta tags for website routes like /, /fruits, /offers." endpoint="/seo" perm="cms" itemName="SEO entry" createLabel="Add path" wide defaults={{ path: '/', seo: {} }}
      fields={[{ name: 'path', label: 'Path', required: true, placeholder: '/fruits', full: true }, { name: 'seo', label: 'SEO', type: 'seo' }]}
      toBody={(f) => ({ path: f.path, seo: f.seo })}
      columns={[{ label: 'Path', render: (r) => <span className="font-mono text-sm font-semibold">{r.path}</span> }, { label: 'Title', render: (r) => r.seo?.title || '—' }, { label: 'Description', render: (r) => <span className="line-clamp-1 max-w-md text-stone-500">{r.seo?.description}</span> }]} />
  );
}

export function Redirects() {
  return (
    <ResourcePage title="Redirects" endpoint="/redirects" perm="cms" itemName="redirect" createLabel="Add redirect" defaults={{ code: 301, isActive: true }}
      fields={[
        { name: 'from', label: 'From path', required: true, placeholder: '/old-page' }, { name: 'to', label: 'To', required: true, placeholder: '/new-page' },
        { name: 'code', label: 'Type', type: 'select', numeric: true, required: true, options: [{ value: 301, label: '301 Permanent' }, { value: 302, label: '302 Temporary' }] },
        { name: 'isActive', label: 'Active', type: 'switch' },
      ]}
      columns={[
        { label: 'From', render: (r) => <span className="font-mono text-xs">{r.from}</span> }, { label: 'To', render: (r) => <span className="flex items-center gap-1 font-mono text-xs"><ExternalLink className="h-3 w-3" />{r.to}</span> },
        { label: 'Code', render: (r) => <Badge>{r.code}</Badge> }, { label: 'Status', render: (r) => <Active v={r.isActive} /> },
      ]} />
  );
}
