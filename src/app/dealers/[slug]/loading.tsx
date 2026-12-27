/** Placeholder while a dealer page loads, in the same shape as the real page. */
export default function Loading() {
  const bar = "animate-pulse rounded-sm bg-carbon-800";
  return (
    <div className="mx-auto max-w-7xl px-4 py-10" aria-busy="true" aria-label="Loading dealer">
      <div className={`${bar} mb-4 h-4 w-32`} />
      <section className="card grid gap-6 p-6 md:grid-cols-[1.4fr_1fr] md:p-8">
        <div className="flex gap-4">
          <div className={`${bar} h-20 w-20 shrink-0`} />
          <div className="flex-1 space-y-3">
            <div className={`${bar} h-3 w-40`} />
            <div className={`${bar} h-10 w-3/4`} />
            <div className={`${bar} h-4 w-full`} />
            <div className={`${bar} h-4 w-2/3`} />
          </div>
        </div>
        <div className="space-y-3">
          <div className={`${bar} h-4 w-1/2`} />
          <div className={`${bar} h-4 w-1/3`} />
          <div className={`${bar} h-16 w-2/3`} />
        </div>
      </section>
      <div className={`${bar} mt-10 mb-4 h-8 w-64`} />
      <div className="space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className={`${bar} h-40`} />)}
      </div>
    </div>
  );
}
