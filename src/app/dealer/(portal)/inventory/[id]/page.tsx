import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireMember } from "@/lib/dealer-auth";
import { can } from "@/lib/dealer-roles";
import { prisma } from "@/lib/db";
import { ConfirmButton } from "@/components/ConfirmButton";
import { quickListing } from "../../../actions";
import { ListingForm } from "../ListingForm";
import { catalogYears, optionsFor } from "@/lib/fitment/engine";
import { asListingFitment } from "@/lib/fitment/listing-fitment";
import { getLiveCatalog } from "@/lib/fitment/store";
import { matchSled } from "@/lib/fitment/auto-match";
import { UNKNOWN } from "@/lib/fitment/types";
import { completeness } from "@/lib/listing-completeness";
import { duplicateWarnings } from "@/lib/listing-duplicates";
import { OP_LABEL, PUBLIC_PAGE, STATUS_LABEL, STATUS_TONE, dealerOps } from "@/lib/listing-status";
import { History } from "@/components/ListingHistory";

const SAVED: Record<string, string> = {
  "1": "Saved.",
  draft: "Saved as a draft. Buyers can't see it until you publish it.",
  published: "Published. It's live on Roost now.",
  pending_review: "Sent to Roost for review. We'll publish it once it's checked (usually within a business day).",
};

export default async function EditUnit({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ saved?: string; incomplete?: string; done?: string }> }) {
  const m = await requireMember();
  const dealer = m.dealer;
  const canEdit = can(m.role, "edit_listings");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  if (id === "new" && !canEdit) redirect("/dealer?denied=edit_listings");
  const locations = (await prisma.dealerLocation.findMany({ where: { dealerId: dealer.id }, orderBy: { name: "asc" } })).map((x) => ({ id: x.id, label: `${x.name} · ${x.city}, ${x.province}` }));
  const isNew = id === "new";
  const l = isNew ? null : await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } });
  if (!isNew && !l) notFound();
  const [leads, events, mine, sameVin] = l
    ? await Promise.all([
        prisma.lead.count({ where: { listingId: l.id } }),
        prisma.listingEvent.findMany({ where: { listingId: l.id }, orderBy: { createdAt: "desc" }, take: 50 }),
        prisma.listing.findMany({ where: { dealerId: dealer.id, id: { not: l.id } }, select: { id: true, dealerId: true, year: true, make: true, model: true, trim: true, price: true, usage: true, vin: true, stockNumber: true, status: true } }),
        l.vin ? prisma.listing.findMany({ where: { vin: { equals: l.vin, mode: "insensitive" }, dealerId: { not: dealer.id }, status: { not: "archived" } }, select: { id: true, dealerId: true, year: true, make: true, model: true, trim: true, price: true, usage: true, vin: true, stockNumber: true, status: true } }) : [],
      ])
    : [0, [], [], []];
  const dups = l ? duplicateWarnings(l, [...mine, ...sameVin]) : [];
  const score = l ? completeness(l) : null;
  const verified = dealer.verification === "verified";
  const isPublic = l ? (PUBLIC_PAGE as string[]).includes(l.status) && !l.hidden : false;
  // Snowmobile picker: resume saved answers, or start from the listing's year if the catalog covers it.
  const catalog = await getLiveCatalog();
  const saved = asListingFitment(l?.fitment);
  const fromUpload = saved?.source === "upload";
  const answers = saved?.answers ?? null;
  // An uploaded sled without a fitment starts from whatever the upload text identified (year, make, family).
  const guess = !saved && l?.category === "snowmobile" ? matchSled(catalog, { year: l.year, make: l.make, model: l.model, trim: l.trim ?? "" }) : null;
  let start = answers?.selection ?? guess?.selection ?? (l?.category === "snowmobile" && catalogYears(catalog).includes(l.year) ? { year: l.year } : {});
  // The upload couldn't tell the track: ask for it rather than showing "I don't know".
  if (fromUpload && start.package === UNKNOWN) start = { ...start, package: undefined };
  const sled = { initial: optionsFor(catalog, start), answers: answers && { ...answers, selection: start } };
  const notice = fromUpload
    ? start.package
      ? "We filled this in from your upload. Check the model, track and equipment below (factory options like a touchscreen aren't in a spreadsheet), then save."
      : "We matched the model from your upload but couldn't tell the track. Pick it below, check the equipment, then save."
    : guess && guess.level !== "not_covered"
      ? `We couldn't tell the exact model from "${[l!.model, l!.trim].filter(Boolean).join(" ")}". Pick it below so buyers see the right factory equipment, then save.`
      : null;

  return (
    <div className="max-w-4xl">
      <Link href="/dealer/inventory" className="text-xs font-bold uppercase tracking-wider text-zinc-500 hover:text-white">← Inventory</Link>
      <h1 className="font-display mt-2 text-4xl font-bold uppercase italic tracking-tight text-white">
        {l ? `${l.year} ${l.make} ${l.model}` : "Add a unit"}
      </h1>
      {l && (
        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-zinc-500">
          <span className={`rounded-sm border px-1.5 py-0.5 text-[11px] font-bold uppercase ${STATUS_TONE[l.status]}`}>{STATUS_LABEL[l.status]}</span>
          <span>{l.views} views · {leads} lead{leads === 1 ? "" : "s"} · listed {l.listedAt.toISOString().slice(0, 10)}</span>
          <Link href={isPublic ? `/listings/${l.id}` : `/listings/${l.id}?preview=1`} className="text-brand-400 hover:underline">{isPublic ? "See it on Roost ↗" : "Preview ↗"}</Link>
        </div>
      )}
      {l && canEdit && (
        <div className="mt-4 flex flex-wrap gap-2">
          {dealerOps(l.status).map((op) => (
            <form key={op} action={quickListing}>
              <input type="hidden" name="id" value={l.id} />
              <input type="hidden" name="op" value={op} />
              <input type="hidden" name="back" value={`/dealer/inventory/${l.id}`} />
              <button className={op === "publish" ? "btn-primary py-1.5!" : "btn-ghost py-1.5!"}>{op === "publish" && !verified ? "Submit for review" : OP_LABEL[op]}</button>
            </form>
          ))}
        </div>
      )}
      {sp.saved && SAVED[sp.saved] && <p className="mt-4 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{SAVED[sp.saved]}</p>}
      {sp.done && <p className="mt-4 rounded-sm border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-300">{sp.done === "published" ? SAVED.published : SAVED.pending_review}</p>}
      {sp.incomplete && score && !score.canPublish && (
        <p className="mt-4 rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-zinc-200">Can&apos;t publish yet. Still needed: {score.missing.join(", ").toLowerCase()}.</p>
      )}
      {l?.status === "rejected" && (
        <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-zinc-200">
          <b className="text-red-300">Roost didn&apos;t approve this unit.</b> {l.rejectionReason || "Contact us for details."} Fix it below and submit it again.
        </p>
      )}
      {l?.status === "pending_review" && (
        <p className="mt-4 rounded-sm border border-sky-400/40 bg-sky-400/10 px-4 py-3 text-sm text-zinc-200">Waiting for Roost to review it. You can still edit it; changes are included in the review.</p>
      )}
      {dups.length > 0 && (
        <div className="mt-4 rounded-sm border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-zinc-200">
          <b className="text-amber-300">Possible duplicate</b>
          <ul className="mt-1 space-y-0.5">
            {dups.map((w) => (
              <li key={w.message}>
                {w.message}{" "}
                {w.otherId && <Link href={`/dealer/inventory/${w.otherId}`} className="text-brand-400 hover:underline">Open it</Link>}
              </li>
            ))}
          </ul>
        </div>
      )}
      {score && (
        <details className="card mt-4 p-4 text-sm" open={!score.canPublish}>
          <summary className="cursor-pointer font-semibold text-white">
            Listing checklist · <span className={score.canPublish ? "text-emerald-400" : "text-amber-300"}>{score.score}% complete</span>
          </summary>
          <div className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
            {[...score.required.map((c) => ({ ...c, req: true })), ...score.recommended.map((c) => ({ ...c, req: false }))].map((c) => (
              <div key={c.label} className="flex items-center gap-2">
                <span className={c.ok ? "text-emerald-400" : c.req ? "text-amber-300" : "text-zinc-600"} aria-hidden>{c.ok ? "✓" : "○"}</span>
                <span className={c.ok ? "text-zinc-300" : "text-zinc-400"}>{c.label}</span>
                {c.req && !c.ok && <span className="text-[10px] font-bold uppercase text-amber-300">needed</span>}
              </div>
            ))}
          </div>
        </details>
      )}
      {l?.hidden && (
        <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-zinc-200">
          Roost has taken this unit off the public site, usually because a buyer reported a problem with it. Fix the details below and{" "}
          <Link href="/contact" className="font-semibold text-brand-400 hover:underline">contact us</Link> to have it shown again.
        </p>
      )}
      {notice && <p className="mt-4 rounded-sm border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-zinc-200">{notice}</p>}
      <div className="mt-6">
        {!canEdit && <p className="mb-4 rounded-sm border border-carbon-700 bg-carbon-900 px-4 py-3 text-sm text-zinc-400">Your role can view this unit but not change it.</p>}
        <fieldset disabled={!canEdit} className="min-w-0">
          <ListingForm d={l ?? { priceType: dealer.defaultPriceType }} dealerId={dealer.id} uploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} sled={sled} verified={verified} locations={locations} />
        </fieldset>
      </div>
      {events.length > 0 && (
        <section className="card mt-8 p-6">
          <h2 className="font-semibold text-white">History</h2>
          <History events={events} />
        </section>
      )}
      {l && canEdit && (
        <form action={quickListing} className="mt-8 border-t border-carbon-800 pt-6">
          <input type="hidden" name="id" value={l.id} />
          <input type="hidden" name="op" value="delete" />
          <ConfirmButton message="Delete this unit and its history? To take it off the site but keep the record, archive it or mark it sold instead." className="text-xs font-bold uppercase tracking-wider text-red-400 hover:text-red-300">
            Delete this unit
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
