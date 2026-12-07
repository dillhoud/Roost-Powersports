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
          Export a spreadsheet from your dealer system (or fill in ours) and upload it as CSV. Re-upload any time: units are matched by
          Stock # (or VIN), so existing ones are updated, not duplicated.
        </p>
      </div>

      <UploadForm />

      <section className="card p-6 text-sm text-zinc-400">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold text-white">Columns</h2>
          <a href="/dealer/template.csv" className="btn-ghost">Download template</a>
        </div>
        <p className="mt-2">
          Required: <b className="text-zinc-200">Stock # or VIN, Type, Year, Make, Model, Price</b>. Everything else is optional. Common names from
          dealer systems work too (e.g. <i>Stock No</i>, <i>Unit Type</i>, <i>Internet Price</i>, <i>Odometer</i>, <i>Image URLs</i>).
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1 sm:grid-cols-2">
          {TEMPLATE_COLUMNS.map(([name, ex]) => (
            <li key={name} className="flex justify-between gap-3 border-b border-carbon-800 py-1.5">
              <span className="text-zinc-200">{name}</span>
              <span className="truncate text-right text-zinc-500">{ex}</span>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          Type: ATV, Side-by-side (or UTV), Snowmobile, Motorcycle. Condition: New or Used. Photos: full links separated by |. Features separated by | or commas.
          Optional extra columns: Status (active, pending, sold), Price type (negotiable or no-haggle), Title (Clean or Rebuilt), Financing and Delivery (yes/no).
        </p>
      </section>
    </div>
  );
}
