'use client';
export default function Error({ reset }) {
  return (
    <div className="container-x flex min-h-[50vh] flex-col items-center justify-center text-center">
      <h1 className="text-2xl font-extrabold">Something went wrong</h1>
      <p className="mt-2 text-stone-500">Please try again in a moment.</p>
      <button onClick={reset} className="btn-primary mt-6">Try again</button>
    </div>
  );
}
