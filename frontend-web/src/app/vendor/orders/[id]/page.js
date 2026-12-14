import OrderView from '@/app/orders/[id]/OrderView';
export const metadata = { title: 'Bulk order', robots: { index: false } };
export default async function Page({ params }) { const { id } = await params; return <OrderView id={id} />; }
