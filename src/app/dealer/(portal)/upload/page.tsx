import { requireDealer } from "@/lib/dealer-auth";
import { TEMPLATE_COLUMNS } from "@/lib/listing-input";
import { UploadForm } from "./UploadForm";

export default async function UploadPage() {
  await requireDealer();
  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">Upload inventory</h1>
        <p className="mt-1 text-sm text-zinc-500">
          Export a spreadsheet from your dealer system (or fill in ours) and upload it as CSV. Check the file first to see every row&apos;s
          problems, then import. New units arrive as drafts for you to review and publish. Re-upload any time: units are matched by Stock # (or
          VIN), so existing ones are updated, not duplicated.
        </p>
      </div>

      <UploadForm />

      <section className="card p-6 text-sm text-zinc-400">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">Columns</h2>
          <a href="/dealer/template.csv" className="btn-ghost">Download template</a>
        </div>
        <p className="mt-2">
          Required: <b className="text-zinc-200">Stock # or VIN, Type, Year, Make, Model</b>. To publish, a unit also needs a price, km or hours (used),
          a photo and a short description; you can add those in Roost after import. Common names from
          dealer systems work too (e.g. <i>Stock No</i>, <i>Unit Type</i>, <i>Internet Price</i>, <i>Odometer</i>, <i>Image URLs</i>).
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {TEMPLATE_COLUMNS.map(([name, ex]) => (
            <li key={name} className="flex min-w-0 justify-between gap-3 border-b border-carbon-800 py-1.5">
              <span className="shrink-0 text-zinc-200">{name}</span>
              <span className="min-w-0 truncate text-right text-zinc-500">{ex}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          Type: ATV, Side-by-side (or UTV), Snowmobile, Motorcycle. Condition: New, Demo or Used. Photos: full links separated by |. Features, accessories
          and modifications separated by | or commas. Specs by type: Engine (cc) for all; snowmobiles Riding category, Track length, Track profile,
          Electric start, Reverse; ATVs Use, Drivetrain, Power steering, Winch; side-by-sides Seats, Drivetrain, Bed / cargo, Winch, Doors, Roof,
          Windshield. Other optional columns: Status (write &quot;sold&quot; to mark a unit already on Roost as sold), Price type (negotiable or no-haggle),
          Title (Clean or Rebuilt), Financing, Delivery and Trade-ins (yes/no).
        </p>
      </section>
    </div>
  );
}
