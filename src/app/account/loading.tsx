/** Placeholder while your saved listings load. */
export default function Loading() {
  const bar = "animate-pulse rounded-sm bg-carbon-800";
  return (
    <div className="mx-auto max-w-5xl px-4 py-10" aria-busy="true" aria-label="Loading">
      <div className={`${bar} h-10 w-56`} />
      <div className={`${bar} mt-3 h-4 w-72`} />
      <div className="mt-8 space-y-3">
        {[0, 1, 2].map((i) => <div key={i} className={`${bar} h-28`} />)}
      </div>
    </div>
  );
}
