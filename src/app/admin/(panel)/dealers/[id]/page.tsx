import Link from "next/link";
import { roleLabel } from "@/lib/dealer-roles";
import { notFound, redirect } from "next/navigation";
import { hasDb, prisma } from "@/lib/db";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteDealer, saveInternalNotes, setDealerStatus, setDealerVerification } from "../../../dealer-actions";
import { DEALER_STATUSES, dealerStatusLabel, statusHasAccess } from "@/lib/dealer-status";
import { loadOnboarding } from "@/lib/onboarding-server";
import { inviteState } from "@/lib/beta-stage";
import { VerificationTag } from "../../VerificationTag";
import { DealerForm, LinkAction, ResetPassword } from "../DealerForm";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; verified?: string; status?: string; notes?: string }> };

export default async function AdminDealer({ params, searchParams }: Props) {
  if (!hasDb) redirect("/admin");
  const [{ id }, sp] = await Promise.all([params, searchParams]);

  if (id === "new") {
    // Optionally prefill from a dealer application.
    const from = typeof sp.from === "string" ? sp.from : "";
    const app = from ? await prisma.dealerApplication.findUnique({ where: { id: from } }) : null;
    return (
      <div className="max-w-3xl">
        <Link href="/admin/dealers" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Dealers</Link>
        <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">Add dealer</h1>
        <p className="mt-1 mb-6 text-sm text-zinc-500">Creates their account and, by default, emails them an invitation to set their password.</p>
        <DealerForm
          v={app ? { name: app.business, email: app.email, phone: app.phone, city: app.city, province: app.province, website: app.website, applicationId: app.id } : {}}
        />
      </div>
    );
  }

  const d = await prisma.dealer.findUnique({ where: { id } });
  if (!d) notFound();
  const [live, total, leads, staff, imports, history, onboarding] = await Promise.all([
    prisma.listing.count({ where: { dealerId: id, status: { in: ["published", "pending_sale"] } } }),
    prisma.listing.count({ where: { dealerId: id } }),
    prisma.lead.count({ where: { dealerId: id } }),
    prisma.dealerUser.findMany({ where: { dealerId: id }, orderBy: { createdAt: "asc" }, select: { id: true, name: true, email: true, role: true, active: true } }),
    prisma.importLog.findMany({ where: { dealerId: id }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.auditLog.findMany({ where: { dealerId: id }, orderBy: { createdAt: "desc" }, take: 25 }),
    loadOnboarding(d),
  ]);
  const invite = await prisma.authToken.findFirst({ where: { dealerId: id, kind: "invite" }, orderBy: { createdAt: "desc" } });
  const inv = inviteState(invite, new Date());
  const INVITE_TEXT: Record<string, string> = {
    pending: "sent, not opened yet",
    opened: "link opened, password not set yet",
    accepted: "accepted",
    expired: "expired; send a new one",
    replaced: "replaced by a newer link",
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <Link href="/admin/dealers" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Dealers</Link>
        <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">{d.name}</h1>
        <p className="mt-1 text-sm text-zinc-500">
          {live} live of {total} units · {leads} leads · last login {d.lastLoginAt ? d.lastLoginAt.toISOString().slice(0, 10) : "never"} ·{" "}
          <Link href={`/dealers/${d.slug}`} className="text-brand-400 hover:underline">public page ↗</Link> ·{" "}
          <Link href={`/admin/leads?dealer=${d.id}`} className="text-brand-400 hover:underline">their leads</Link> ·{" "}
          <Link href={`/admin/analytics/dealers/${d.id}`} className="text-brand-400 hover:underline">analytics</Link>
        </p>
      </div>
      <section className="card space-y-3 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">Account status</h2>
          <span className={`text-sm font-semibold ${statusHasAccess(d.status) ? "text-emerald-300" : "text-amber-300"}`}>{dealerStatusLabel(d.status)}{statusHasAccess(d.status) ? " · can log in" : " · no access, listings hidden"}</span>
        </div>
        {sp.status && <p className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">Status changed to {dealerStatusLabel(sp.status)}.</p>}
        <form action={setDealerStatus} className="grid gap-3 sm:grid-cols-[auto_1fr_auto] sm:items-end">
          <input type="hidden" name="id" value={d.id} />
          <label className="block">
            <span className="label">Status</span>
            <select name="status" defaultValue={d.status} className="field">
              {DEALER_STATUSES.map((x) => <option key={x.id} value={x.id}>{x.label}: {x.explain}</option>)}
            </select>
          </label>
          <label className="block"><span className="label">Reason (kept in history)</span><input name="reason" maxLength={500} className="field" /></label>
          <button className="btn-primary">Change</button>
        </form>
        <p className="text-xs text-zinc-500">Inactive and suspended dealers are logged out straight away, their listings are hidden and featured placements end. Invited dealers can only get in with their invitation link.</p>
        <div className="flex flex-wrap gap-3 border-t border-carbon-800 pt-3">
          {["invited", "approved", "beta", "active"].includes(d.status) && <LinkAction id={d.id} kind="invite" />}
          {statusHasAccess(d.status) && <LinkAction id={d.id} kind="reset" />}
        </div>
        {invite && (
          <p className="text-xs text-zinc-500">
            Invitation <b className={inv === "accepted" ? "text-emerald-300" : inv === "expired" ? "text-amber-300" : "text-zinc-300"}>{INVITE_TEXT[inv]}</b>
            {" · "}sent {invite.createdAt.toISOString().slice(0, 10)}
            {invite.openedAt && ` · first opened ${invite.openedAt.toISOString().slice(0, 16).replace("T", " ")} UTC`}
            {!invite.usedAt && ` · ${invite.expiresAt > new Date() ? "expires" : "expired"} ${invite.expiresAt.toISOString().slice(0, 10)}`}
            {d.registeredAt && ` · registered ${d.registeredAt.toISOString().slice(0, 10)}`}.
            {invite.openedAt && !invite.usedAt && " Some email virus scanners open links automatically, so “opened” isn't proof a person saw it."}
          </p>
        )}
      </section>

      <section className="card p-6 text-sm">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-semibold text-white">Setup checklist</h2>
          <span className="tabular-nums text-zinc-300">{onboarding.percent}%{onboarding.dismissed ? " · hidden by dealer" : ""}</span>
        </div>
        <ul className="mt-2 grid gap-1 sm:grid-cols-2">
          {onboarding.steps.map((s) => <li key={s.id} className={s.done ? "text-emerald-300" : "text-zinc-500"}>{s.done ? "✓" : "○"} {s.label}{s.skipped ? " (skipped)" : ""}</li>)}
        </ul>
        {onboarding.next && <p className="mt-2 text-xs text-zinc-500">Next step for them: <b className="text-zinc-300">{onboarding.next.label}</b>. Last seen {(d.lastSeenAt ?? d.lastLoginAt)?.toISOString().slice(0, 10) ?? "never"}.</p>}
      </section>

      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Internal notes</h2>
        <p className="text-xs text-zinc-500">Only Roost admins see these. Onboarding calls, what they need, who to talk to.</p>
        {sp.notes && <p className="mt-2 text-emerald-300">Notes saved.</p>}
        <form action={saveInternalNotes} className="mt-2 space-y-2">
          <input type="hidden" name="id" value={d.id} />
          <textarea name="notes" rows={4} maxLength={10000} defaultValue={d.internalNotes} className="field" />
          <button className="btn-ghost">Save notes</button>
        </form>
      </section>

      <section className="card space-y-4 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-semibold text-white">Verification</h2>
            <p className="text-sm text-zinc-500">
              Verified dealers get a &ldquo;Verified dealer&rdquo; badge on their dealer page, in the dealer directory and on their listings. Only Roost admins can change this.
            </p>
          </div>
          <VerificationTag status={d.verification} />
        </div>
        {sp.verified && <p className="rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-sm text-emerald-300">Verification updated.</p>}
        <form action={setDealerVerification} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="id" value={d.id} />
          <label className="block">
            <span className="label">Status</span>
            <select name="verification" defaultValue={d.verification} className="field">
              <option value="unverified">Not verified</option>
              <option value="pending">Checking (in progress)</option>
              <option value="verified">Verified</option>
            </select>
          </label>
          <button className="btn-primary">Update</button>
        </form>
        <p className="text-xs text-zinc-500">
          Before verifying, check: the business is registered, it holds a dealer licence where the province requires one, and the phone and address match the dealership.
          {d.verifiedAt && <> Verified on {d.verifiedAt.toISOString().slice(0, 10)}.</>}
        </p>
      </section>
      {/* Pass only form fields to the browser — never the password hash. */}
      <DealerForm
        v={{
          id: d.id,
          slug: d.slug,
          name: d.name,
          email: d.email,
          phone: d.phone,
          website: d.website,
          street: d.street,
          city: d.city,
          province: d.province,
          postalCode: d.postalCode,
          nearestCity: d.nearestCity,
          leadEmail: d.leadEmail,
          about: d.about,
          plan: d.plan,
          financing: d.financing,
          delivery: d.delivery,
          active: d.active,
        }}
      />
      <section className="card flex flex-wrap items-center justify-between gap-4 p-6">
        <div>
          <h2 className="font-semibold text-white">Password</h2>
          <p className="text-sm text-zinc-500">Dealer forgot it? Make a new one to send them.</p>
        </div>
        <ResetPassword id={d.id} />
      </section>
      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Staff logins</h2>
        {staff.length ? (
          <ul className="mt-2 space-y-1 text-zinc-300">
            {staff.map((u) => <li key={u.id}>{u.name || u.email} <span className="text-zinc-500">· {u.email} · {roleLabel(u.role)}{u.active ? "" : " · paused"}</span></li>)}
          </ul>
        ) : (
          <p className="mt-1 text-zinc-500">Only the dealership login. The owner adds staff under Team.</p>
        )}
      </section>
      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Recent imports</h2>
        {imports.length ? (
          <ul className="mt-2 divide-y divide-carbon-800">
            {imports.map((l) => (
              <li key={l.id} className="py-2">
                <span className={l.status === "failed" ? "text-red-300" : l.status === "partial" ? "text-amber-300" : "text-emerald-300"}>{l.status}</span>{" "}
                <span className="text-zinc-400">{l.fileName} · {l.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC · {l.actor}</span>
                <div className="text-xs text-zinc-500">{l.received} rows · {l.created} new · {l.updated} updated · {l.markedSold} marked sold · {l.skipped} with errors</div>
                {l.note && <div className="text-xs text-amber-300">{l.note}</div>}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-zinc-500">No spreadsheet imports yet.</p>
        )}
      </section>
      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">History</h2>
        {history.length ? (
          <ul className="mt-2 divide-y divide-carbon-800">
            {history.map((h) => (
              <li key={h.id} className="flex flex-wrap justify-between gap-2 py-1.5">
                <span className="text-zinc-300">{h.action.replace(/[._]/g, " ")} <span className="text-zinc-500">· {h.actor}</span>{(h.details as { reason?: string; to?: string })?.to ? <span className="text-zinc-500"> → {String((h.details as { to?: string }).to)}</span> : null}{(h.details as { reason?: string })?.reason ? <span className="text-zinc-500"> ({String((h.details as { reason?: string }).reason)})</span> : null}</span>
                <time className="text-xs text-zinc-500">{h.createdAt.toISOString().slice(0, 16).replace("T", " ")} UTC</time>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-1 text-zinc-500">Nothing recorded yet.</p>
        )}
      </section>
      <form action={deleteDealer}>
        <input type="hidden" name="id" value={d.id} />
        <ConfirmButton message={`Delete ${d.name}, all ${total} of their units and their leads for good? To stop them temporarily, set the status to Inactive instead.`} confirmLabel="Yes, delete" className="text-xs font-bold uppercase tracking-wider text-red-400 hover:text-red-300">
          Delete dealer
        </ConfirmButton>
      </form>
    </div>
  );
}
