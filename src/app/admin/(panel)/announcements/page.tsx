import { redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { loadBetaDealers } from "@/lib/beta-server";
import { AUDIENCES } from "@/lib/beta-stage";
import { CHANNELS } from "@/lib/announcements";
import { endAnnouncement } from "../../announcement-actions";
import { AnnounceForm } from "./AnnounceForm";

export const metadata = { title: "Announcements" };
// Emailing a few dozen dealers one by one takes a while.
export const maxDuration = 60;

/** Short targeted messages to beta dealers, by email and/or a banner in the portal. */
export default async function Announcements({ searchParams }: { searchParams: Promise<{ sent?: string }> }) {
  if (!hasDb) redirect("/admin");
  const sp = await searchParams;
  const [rows, past] = await Promise.all([
    loadBetaDealers(),
    prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 30, include: { recipients: { select: { dismissedBy: true } } } }),
  ]);
  const now = new Date();
  const sent = sp.sent ? past.find((p) => p.id === sp.sent) : null;
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Announcements</h1>
        <p className="mt-1 text-sm text-zinc-500">Tell beta dealers about fixes, new features or anything they need to do. Keep it short; nothing here is marketing.</p>
      </div>
      {sent && (
        <p role="status" className={`card p-4 text-sm ${sent.emailFailed ? "border-amber-500/40 text-amber-200" : "border-emerald-500/40 text-emerald-300"}`}>
          Sent “{sent.title}” to {sent.recipients.length} dealership{sent.recipients.length === 1 ? "" : "s"}
          {sent.channel !== "app" && `: ${sent.emailed} email${sent.emailed === 1 ? "" : "s"} delivered to the mail service${sent.emailFailed ? `, ${sent.emailFailed} failed (see System)` : ""}`}.
        </p>
      )}
      <AnnounceForm
        now={now.toISOString()}
        dealers={rows.map((r) => ({ id: r.id, name: r.dealer.name, hasAccess: r.hasAccess, listings: r.listings, everPublished: r.everPublished, registeredAt: r.registeredAt?.toISOString() ?? null }))}
      />
      <section className="card overflow-x-auto p-5">
        <h2 className="font-semibold text-white">Sent</h2>
        {past.length === 0 ? <p className="mt-2 text-sm text-zinc-500">Nothing sent yet.</p> : (
          <table className="mt-3 w-full min-w-[640px] text-sm">
            <thead><tr className="eyebrow text-left text-zinc-500"><th className="py-1">Title</th><th className="py-1">To</th><th className="py-1">How</th><th className="py-1 text-right">Dealers</th><th className="py-1 text-right">Emails</th><th className="py-1 text-right">Closed</th><th className="py-1">Banner</th></tr></thead>
            <tbody className="divide-y divide-carbon-800">
              {past.map((p) => {
                const live = p.channel !== "email" && p.showUntil > now;
                return (
                  <tr key={p.id}>
                    <td className="py-1.5"><b className="text-white">{p.title}</b><div className="text-xs text-zinc-500">{p.createdAt.toISOString().slice(0, 10)}</div></td>
                    <td className="py-1.5 text-xs text-zinc-400">{AUDIENCES.find((a) => a.id === p.audience)?.label ?? p.audience}</td>
                    <td className="py-1.5 text-xs text-zinc-400">{CHANNELS.find((c) => c.id === p.channel)?.label}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.recipients.length}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.channel === "app" ? "–" : `${p.emailed}${p.emailFailed ? ` (${p.emailFailed} failed)` : ""}`}</td>
                    <td className="py-1.5 text-right tabular-nums">{p.channel === "email" ? "–" : p.recipients.filter((r) => r.dismissedBy.length > 0).length}</td>
                    <td className="py-1.5 text-xs">
                      {live ? (
                        <form action={endAnnouncement}><input type="hidden" name="id" value={p.id} /><button className="qbtn">Stop showing</button></form>
                      ) : <span className="text-zinc-500">{p.channel === "email" ? "–" : "Ended"}</span>}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}
