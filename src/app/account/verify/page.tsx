import type { Metadata } from "next";
import Link from "next/link";
import { confirmLogin } from "../actions";

export const metadata: Metadata = { title: "Finish signing in", robots: { index: false } };

/** The emailed link lands here; signing in needs a click so link scanners can't use the link up. */
export default async function Verify({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Sign in to Roost</h1>
      {token ? (
        <form action={confirmLogin} className="mt-6">
          <input type="hidden" name="token" value={token} />
          <button className="btn-primary w-full">Sign in</button>
        </form>
      ) : (
        <p className="mt-4 text-zinc-400">This link is missing its code. <Link href="/account/login" className="text-brand-400 hover:underline">Request a new link</Link>.</p>
      )}
    </div>
  );
}
