/** Shown inside the portal while a page loads. */
export default function Loading() {
  const bar = "animate-pulse rounded-sm bg-carbon-800";
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading">
      <div className={`${bar} h-9 w-56`} />
      <div className={`${bar} h-4 w-80 max-w-full`} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} h-24`} />)}
      </div>
      <div className={`${bar} h-64`} />
    </div>
  );
}
