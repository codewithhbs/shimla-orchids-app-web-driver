import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="container-x flex min-h-[60vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-7xl">🍂</p>
      <h1 className="mt-6 text-3xl font-extrabold">Page not found</h1>
      <p className="mt-2 max-w-md text-stone-500">This page may have moved or no longer exists.</p>
      <div className="mt-8 flex gap-3"><Link href="/" className="btn-primary">Go home</Link><Link href="/products" className="btn-outline">Shop products</Link></div>
    </div>
  );
}
