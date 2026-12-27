/** Shown while search results load (first visit, or a link to a saved search). */
export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8" aria-busy="true" aria-label="Loading listings">
      <div className="h-9 w-72 animate-pulse rounded-sm bg-carbon-850" />
      <div className="mt-3 h-4 w-48 animate-pulse rounded-sm bg-carbon-850" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        <div className="hidden h-[32rem] animate-pulse rounded-sm bg-carbon-900 lg:block" />
        <div className="space-y-3">
          {Array.from({ length: 5 }, (_, i) => (
            <div key={i} className="card flex flex-col overflow-hidden sm:flex-row">
              <div className="h-40 animate-pulse bg-carbon-850 sm:h-36 sm:w-56" />
              <div className="flex-1 space-y-2 p-4">
                <div className="h-5 w-2/3 animate-pulse rounded-sm bg-carbon-850" />
                <div className="h-4 w-1/3 animate-pulse rounded-sm bg-carbon-850" />
                <div className="h-4 w-1/2 animate-pulse rounded-sm bg-carbon-850" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
