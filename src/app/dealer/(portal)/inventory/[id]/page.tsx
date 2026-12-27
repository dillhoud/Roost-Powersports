import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { ConfirmButton } from "@/components/ConfirmButton";
import { quickListing } from "../../../actions";
import { ListingForm } from "../ListingForm";
import { catalogYears, optionsFor } from "@/lib/fitment/engine";
import { asListingFitment } from "@/lib/fitment/listing-fitment";
import { getLiveCatalog } from "@/lib/fitment/store";
import { matchSled } from "@/lib/fitment/auto-match";
import { UNKNOWN } from "@/lib/fitment/types";

export default async function EditUnit({ params }: { params: Promise<{ id: string }> }) {
  const dealer = await requireDealer();
  const { id } = await params;
  const isNew = id === "new";
  const l = isNew ? null : await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } });
  if (!isNew && !l) notFound();
  const leads = l ? await prisma.lead.count({ where: { listingId: l.id } }) : 0;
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
        <p className="mt-1 text-sm text-zinc-500">
          {l.views} views · {leads} lead{leads === 1 ? "" : "s"} · listed {l.listedAt.toISOString().slice(0, 10)} ·{" "}
          <Link href={`/listings/${l.id}`} className="text-brand-400 hover:underline">see it on Roost ↗</Link>
        </p>
      )}
      {l?.hidden && (
        <p className="mt-4 rounded-sm border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-zinc-200">
          Roost has taken this unit off the public site, usually because a buyer reported a problem with it. Fix the details below and{" "}
          <Link href="/contact" className="font-semibold text-brand-400 hover:underline">contact us</Link> to have it shown again.
        </p>
      )}
      {notice && <p className="mt-4 rounded-sm border border-brand-500/40 bg-brand-500/10 px-4 py-3 text-sm text-zinc-200">{notice}</p>}
      <div className="mt-6">
        <ListingForm d={l ?? {}} dealerId={dealer.id} uploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} sled={sled} />
      </div>
      {l && (
        <form action={quickListing} className="mt-8 border-t border-carbon-800 pt-6">
          <input type="hidden" name="id" value={l.id} />
          <input type="hidden" name="op" value="delete" />
          <ConfirmButton message="Delete this unit and its history? To take it off the site but keep the record, mark it Sold instead." className="text-xs font-bold uppercase tracking-wider text-red-400 hover:text-red-300">
            Delete this unit
          </ConfirmButton>
        </form>
      )}
    </div>
  );
}
