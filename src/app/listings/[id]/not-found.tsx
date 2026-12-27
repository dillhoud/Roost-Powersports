import Link from "next/link";

/** A listing that's been removed, or a bad link. */
export default function ListingNotFound() {
  return (
    <div className="mx-auto max-w-xl px-4 py-24 text-center">
      <h1 className="font-display text-3xl font-bold uppercase italic text-white">This listing isn&apos;t available</h1>
      <p className="mt-2 text-zinc-400">It may have sold or been taken down by the dealer, or the link is incomplete.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Link href="/listings" className="btn-primary">Browse listings</Link>
        <Link href="/account" className="btn-ghost">Saved listings</Link>
      </div>
    </div>
  );
}
