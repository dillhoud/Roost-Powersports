import type { Metadata } from "next";
import Link from "next/link";
import { requireMember } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { OPEN_STATUSES, statusLabel } from "@/lib/support";
import { toggleVote } from "../../onboarding-actions";

export const metadata: Metadata = { title: "Feature ideas", robots: { index: false } };

/**
 * Feature ideas Roost has shared with all beta dealers. Each shows only the title Roost wrote,
 * never the original message or which dealership asked, and one vote per dealership.
 */
export default async function FeedbackBoard() {
  const m = await requireMember();
  const ideas = await prisma.supportRequest.findMany({
    where: { shared: true, mergedIntoId: null, status: { in: [...OPEN_STATUSES, "completed"] } },
    select: { id: true, publicTitle: true, status: true, updatedAt: true, _count: { select: { votes: true } }, votes: { where: { dealerId: m.dealer.id }, select: { id: true } } },
  });
  const open = ideas.filter((i) => i.status !== "completed").sort((a, b) => b._count.votes - a._count.votes || +b.updatedAt - +a.updatedAt);
  const done = ideas.filter((i) => i.status === "completed").sort((a, b) => +b.updatedAt - +a.updatedAt).slice(0, 10);
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Feature ideas</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Ideas from beta dealers that Roost is considering. Vote for the ones that would help your dealership; one vote per dealership. Have a new idea?{" "}
          <Link href="/dealer/help?kind=feature" className="font-semibold text-brand-400 hover:underline">Request a feature</Link>.
        </p>
      </div>
      {open.length === 0 ? (
        <p className="card p-5 text-sm text-zinc-400">No ideas are open for voting yet. Requests from dealers appear here once the Roost team has reviewed them.</p>
      ) : (
        <ul className="space-y-2">
          {open.map((i) => {
            const voted = i.votes.length > 0;
            return (
              <li key={i.id} id={i.id} className="card flex scroll-mt-20 items-center gap-4 p-4">
                <form action={toggleVote}>
                  <input type="hidden" name="id" value={i.id} />
                  <button aria-pressed={voted} aria-label={voted ? `Remove your vote for ${i.publicTitle}` : `Vote for ${i.publicTitle}`} className={`flex w-14 flex-col items-center rounded-sm border py-1.5 text-sm ${voted ? "border-brand-500 bg-brand-500/15 text-white" : "border-carbon-600 text-zinc-300 hover:border-brand-500"}`}>
                    <span aria-hidden>▲</span>
                    <b>{i._count.votes}</b>
                  </button>
                </form>
                <div className="min-w-0 flex-1">
                  <div className="font-semibold text-white">{i.publicTitle}</div>
                  <div className="text-xs text-zinc-500">{statusLabel(i.status, true)}{voted && " · your dealership voted"}</div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {done.length > 0 && (
        <section className="card p-5 text-sm">
          <h2 className="font-semibold text-white">Recently done</h2>
          <ul className="mt-2 space-y-1 text-zinc-300">{done.map((i) => <li key={i.id}>✓ {i.publicTitle}</li>)}</ul>
        </section>
      )}
    </div>
  );
}
