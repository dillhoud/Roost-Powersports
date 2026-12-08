import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDealer } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { ConfirmButton } from "@/components/ConfirmButton";
import { quickListing } from "../../../actions";
import { ListingForm } from "../ListingForm";

export default async function EditUnit({ params }: { params: Promise<{ id: string }> }) {
  const dealer = await requireDealer();
  const { id } = await params;
  const isNew = id === "new";
  const l = isNew ? null : await prisma.listing.findFirst({ where: { id, dealerId: dealer.id } });
  if (!isNew && !l) notFound();
  const leads = l ? await prisma.lead.count({ where: { listingId: l.id } }) : 0;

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
      <div className="mt-6">
        <ListingForm d={l ?? {}} dealerId={dealer.id} uploadsEnabled={Boolean(process.env.BLOB_READ_WRITE_TOKEN)} />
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
