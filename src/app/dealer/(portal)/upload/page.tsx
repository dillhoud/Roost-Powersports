import { requireMember } from "@/lib/dealer-auth";
import { prisma } from "@/lib/db";
import { FEED_FIELDS } from "@/lib/inventory-feed";
import { TEMPLATE_COLUMNS } from "@/lib/listing-input";
import { deleteImportTemplate } from "../../actions";
import { TemplateForm } from "./TemplateForm";
import { UploadForm } from "./UploadForm";

const STATUS: Record<string, [string, string]> = {
  success: ["Imported", "text-emerald-300"],
  partial: ["Some rows skipped", "text-amber-300"],
  failed: ["Failed", "text-red-300"],
};
type RowMsg = { row: number; messages: string[] };

export default async function UploadPage() {
  const { dealer } = await requireMember("edit_listings");
  const [templates, logs] = await Promise.all([
    prisma.importTemplate.findMany({ where: { dealerId: dealer.id }, orderBy: { name: "asc" } }),
    prisma.importLog.findMany({ where: { dealerId: dealer.id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  const label = (k: string) => FEED_FIELDS.find((f) => f.key === k)?.label ?? k;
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

      <UploadForm templates={templates.map((t) => ({ id: t.id, name: t.name }))} />

      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Import history</h2>
        {logs.length ? (
          <ul className="mt-3 divide-y divide-carbon-800">
            {logs.map((l) => {
              const [word, tone] = STATUS[l.status] ?? [l.status, "text-zinc-300"];
              const errs = (Array.isArray(l.errors) ? l.errors : []) as RowMsg[];
              const warns = (Array.isArray(l.warnings) ? l.warnings : []) as RowMsg[];
              return (
                <li key={l.id} className="py-3">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                    <span><b className={tone}>{word}</b> <span className="text-zinc-400">{l.fileName || "file"}</span></span>
                    <time className="text-xs text-zinc-500" dateTime={l.createdAt.toISOString()}>{l.createdAt.toLocaleString("en-CA", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Edmonton" })}{l.actor ? ` · ${l.actor}` : ""}</time>
                  </div>
                  <p className="mt-1 text-xs text-zinc-400">
                    {l.received} rows · {l.created} new · {l.updated} updated · {l.unchanged} unchanged · {l.markedSold} marked sold · {l.skipped} with errors · {warns.length} with warnings
                  </p>
                  {l.note && <p className="mt-1 text-xs text-amber-300">{l.note}</p>}
                  {(errs.length > 0 || warns.length > 0) && (
                    <details className="mt-1 text-xs">
                      <summary className="cursor-pointer text-zinc-500 hover:text-zinc-300">Row details</summary>
                      <ul className="mt-1 space-y-0.5">
                        {errs.slice(0, 50).map((e) => <li key={`e${e.row}`} className="text-red-300">Row {e.row}: {e.messages.join(" ")}</li>)}
                        {warns.slice(0, 50).map((w) => <li key={`w${w.row}`} className="text-amber-200/80">Row {w.row}: {w.messages.join(" ")}</li>)}
                      </ul>
                    </details>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-zinc-500">No imports yet. Checking a file doesn&apos;t count; importing does.</p>
        )}
      </section>

      <section className="card p-6 text-sm">
        <h2 className="font-semibold text-white">Column templates</h2>
        <p className="mt-1 text-zinc-400">If your dealer system names columns differently (e.g. <i>Unit No</i> for Stock #), save a template once and pick it when you upload.</p>
        {templates.length > 0 && (
          <ul className="mt-3 divide-y divide-carbon-800">
            {templates.map((t) => {
              const mapping = (t.mapping ?? {}) as Record<string, string>;
              return (
                <li key={t.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
                  <div>
                    <b className="text-zinc-200">{t.name}</b>
                    <p className="text-xs text-zinc-500">{Object.entries(mapping).map(([k, v]) => `${v} → ${label(k)}`).join(" · ")}</p>
                  </div>
                  <form action={deleteImportTemplate}>
                    <input type="hidden" name="id" value={t.id} />
                    <button className="text-xs text-zinc-500 underline hover:text-white">Delete</button>
                  </form>
                </li>
              );
            })}
          </ul>
        )}
        <details className="mt-3">
          <summary className="cursor-pointer font-semibold text-brand-400">{templates.length ? "Add or update a template" : "Create a template"}</summary>
          <div className="mt-3"><TemplateForm /></div>
        </details>
      </section>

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
