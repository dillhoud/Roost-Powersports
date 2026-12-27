import type { Metadata } from "next";
import Link from "next/link";
import { hasDb, prisma } from "@/lib/db";
import { verifyAlertLink } from "@/lib/alert-links";
import { pauseFromEmail } from "../actions";

export const metadata: Metadata = { title: "Search alerts", robots: { index: false } };

/** Pause one saved search's emails from the link in an alert, without signing in. */
export default async function AlertLink({ searchParams }: { searchParams: Promise<{ s?: string; sig?: string; done?: string; bad?: string }> }) {
  const sp = await searchParams;
  const ok = !sp.bad && hasDb && verifyAlertLink(sp.s ?? "", sp.sig ?? "");
  const search = ok ? await prisma.savedSearch.findUnique({ where: { id: sp.s! } }) : null;
  return (
    <div className="mx-auto max-w-md px-4 py-14 text-center">
      <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Search alerts</h1>
      {!search ? (
        <p className="mt-4 text-zinc-400">This link isn&apos;t valid, or the search was deleted. <Link href="/account" className="text-brand-400 hover:underline">Manage your searches</Link>.</p>
      ) : search.paused ? (
        <p className="mt-4 text-zinc-300" role="status">{sp.done ? "Done. " : ""}Emails for <b>{search.name}</b> are paused. <Link href="/account#searches" className="text-brand-400 hover:underline">Resume or delete it</Link> on your account page.</p>
      ) : (
        <form action={pauseFromEmail} className="mt-6 space-y-3">
          <p className="text-zinc-300">Stop emails for <b>{search.name}</b>?</p>
          <input type="hidden" name="s" value={search.id} />
          <input type="hidden" name="sig" value={sp.sig} />
          <button className="btn-primary w-full">Pause these alerts</button>
        </form>
      )}
    </div>
  );
}
