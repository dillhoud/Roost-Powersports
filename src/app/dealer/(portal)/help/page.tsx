import Link from "next/link";
import { requireMember } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { canSeeRequest, statusLabel, supportKind, supportLabel } from "@/lib/support";
import { can } from "@/lib/dealer-roles";
import { SupportForm } from "./SupportForm";

export default async function HelpPage({ searchParams }: { searchParams: Promise<{ kind?: string; from?: string }> }) {
  const m = await requireMember();
  const sp = await searchParams;
  // Owners and managers see the dealership's requests; everyone else sees their own.
  const seesAll = can(m.role, "manage_staff");
  const recent = (
    await prisma.supportRequest.findMany({
      where: { dealerId: m.dealer.id, ...(seesAll ? {} : { actor: { equals: m.email, mode: "insensitive" } }) },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { mergedInto: { select: { publicTitle: true, status: true } }, attachment: { select: { id: true } } },
    })
  ).filter((r) => canSeeRequest(r, { dealerId: m.dealer.id, email: m.email, seesAll }));
  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Help &amp; feedback</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Roost is in beta, and your feedback shapes it. Questions, bugs, ideas or a call to help you get set up: send them here and a real person replies.
        </p>
      </div>
      <SupportForm initial={supportKind(sp.kind) ?? "help"} page={typeof sp.from === "string" ? sp.from : ""} />
      <section className="card p-5 text-sm">
        <h2 className="font-semibold text-white">Quick answers</h2>
        <ul className="mt-2 space-y-1.5 text-zinc-400">
          <li><b className="text-zinc-200">Spreadsheet won&apos;t import?</b> Check the file first on <Link href="/dealer/upload" className="text-brand-400 hover:underline">Upload CSV</Link>: every row&apos;s problem is listed, and nothing is saved until you import.</li>
          <li><b className="text-zinc-200">Units not showing to buyers?</b> New units arrive as drafts. Publish them under <Link href="/dealer/inventory" className="text-brand-400 hover:underline">Inventory</Link>; unverified dealers&apos; units are reviewed first.</li>
          <li><b className="text-zinc-200">Not getting lead emails?</b> Check who they go to under <Link href="/dealer/settings" className="text-brand-400 hover:underline">Settings</Link>. Every lead is also kept under Leads.</li>
          <li><b className="text-zinc-200">Rules for listings?</b> See the <Link href="/legal/listing-rules" className="text-brand-400 hover:underline">listing rules</Link> and <Link href="/legal/dealer-agreement" className="text-brand-400 hover:underline">dealer agreement</Link>.</li>
        </ul>
      </section>
      <p className="text-sm">
        <Link href="/dealer/feedback" className="font-semibold text-brand-400 hover:underline">Vote on feature ideas from other dealers →</Link>
      </p>
      {recent.length > 0 && (
        <section className="card p-5 text-sm">
          <h2 className="font-semibold text-white">{seesAll ? "Your dealership's requests" : "Your requests"}</h2>
          <ul className="mt-2 divide-y divide-carbon-800">
            {recent.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span className="min-w-0 text-zinc-300">
                  <b>{supportLabel(r.kind)}</b>{r.feature && <span className="text-zinc-500"> · {r.feature}</span>} · <span className="text-zinc-500">{r.message.slice(0, 80) || r.preferredTime}</span>
                  {seesAll && r.actor !== m.email && <span className="text-zinc-600"> · {r.actor}</span>}
                  {r.attachment && <> · <a href={`/api/feedback/${r.id}/screenshot`} target="_blank" className="text-brand-400 hover:underline">screenshot</a></>}
                </span>
                <span className={`text-xs ${r.status === "completed" ? "text-emerald-300" : "text-zinc-500"}`}>
                  {r.mergedInto ? `Merged into “${r.mergedInto.publicTitle || "an existing request"}”` : statusLabel(r.status, true)} · {r.createdAt.toISOString().slice(0, 10)}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
