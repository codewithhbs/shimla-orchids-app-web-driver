import OrderView from './OrderView';
export const metadata = { title: 'Order details', robots: { index: false } };
export default async function Page({ params }) { const { id } = await params; return <OrderView id={id} />; }
