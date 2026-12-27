"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState, useCallback, useState } from "react";
import { completeness } from "@/lib/listing-completeness";
import { SPEC_FIELDS, type Specs } from "@/lib/vehicle-specs";
import type { Category } from "@/data/catalog";
import type { OptionsResult } from "@/lib/fitment/engine";
import type { FitmentAnswers } from "@/lib/fitment/types";
import { SledFitmentPicker } from "@/components/SledFitmentPicker";
import { CATALOG, CATEGORIES, MAKES } from "@/data/catalog";
import { PhotoManager } from "@/components/PhotoManager";
import { saveListing, type ListingFormState } from "../../actions";

export interface ListingDefaults {
  id?: string;
  category?: string;
  year?: number;
  make?: string;
  model?: string;
  trim?: string;
  modelSlug?: string | null;
  condition?: string;
  price?: number;
  priceType?: string;
  usage?: number;
  colour?: string;
  vin?: string | null;
  stockNumber?: string | null;
  grade?: string;
  owners?: number;
  serviceRecords?: string;
  titleStatus?: string;
  features?: string[];
  description?: string;
  photos?: string[];
  financing?: boolean | null;
  delivery?: boolean | null;
  tradeIns?: boolean | null;
  status?: string;
  salePrice?: number | null;
  location?: string;
  locationId?: string | null;
  serviceNotes?: string;
  accessories?: string[];
  modifications?: string[];
  specs?: unknown;
}

/** Reads the form as completeness() sees it, so the meter updates while the dealer types. */
function readForm(form: HTMLFormElement, photos: string[]) {
  const fd = new FormData(form);
  const s = (k: string) => String(fd.get(k) ?? "");
  const n = (k: string) => Number(s(k).replace(/[^\d.]/g, "")) || 0;
  const specs: Specs = {};
  for (const [k, v] of fd.entries()) if (k.startsWith("spec_") && v !== "") specs[k.slice(5)] = String(v);
  return {
    category: s("category"),
    year: n("year"),
    make: s("make"),
    model: s("model"),
    trim: s("trim"),
    condition: s("condition"),
    price: n("price"),
    usage: n("usage"),
    stockNumber: s("stockNumber"),
    vin: s("vin"),
    description: s("description"),
    photos,
    colour: s("colour"),
    specs,
    serviceRecords: s("serviceRecords"),
    serviceNotes: s("serviceNotes"),
  };
}

const tri = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "default");

export function ListingForm({
  d,
  dealerId,
  uploadsEnabled,
  sled,
  verified,
  locations = [],
}: {
  d: ListingDefaults;
  dealerId: string;
  uploadsEnabled: boolean;
  /** Snowmobile fitment picker: starting choices and any saved answers. */
  sled: { initial: OptionsResult; answers: FitmentAnswers | null };
  /** Verified dealers publish straight away; others send units to Roost for review. */
  verified: boolean;
  /** The dealer's extra locations; when there are any, the unit can be placed at one. */
  locations?: { id: string; label: string }[];
}) {
  const [state, action, pending] = useActionState<ListingFormState, FormData>(saveListing, {});
  const [category, setCategory] = useState(d.category ?? "");
  const [condition, setCondition] = useState(d.condition ?? "used");
  const [photos, setPhotos] = useState<string[]>(d.photos ?? []);
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const [tick, setTick] = useState(0);
  const onPhotos = useCallback((p: string[]) => setPhotos(p), []);
  const c = completeness(
    form && tick >= 0
      ? readForm(form, photos)
      : { category: d.category ?? "", year: d.year ?? 0, make: d.make ?? "", model: d.model ?? "", trim: d.trim ?? "", condition: d.condition ?? "used", price: d.price ?? 0, usage: d.usage ?? 0, stockNumber: d.stockNumber ?? "", vin: d.vin ?? "", description: d.description ?? "", photos, colour: d.colour ?? "", specs: d.specs ?? {}, serviceRecords: d.serviceRecords, serviceNotes: d.serviceNotes },
  );
  const specs = (d.specs && typeof d.specs === "object" ? d.specs : {}) as Specs;
  const status = d.status ?? "draft";
  const isPublic = status === "published" || status === "pending_sale";
  const canSubmit = status === "draft" || status === "rejected" || status === "paused";
  return (
    <form
      ref={setForm}
      action={action}
      onSubmit={keepForm(action)}
      onInput={() => setTick((t) => t + 1)}
      onChange={() => setTick((t) => t + 1)}
      className="space-y-6"
    >
      {d.id && <input type="hidden" name="id" value={d.id} />}
      {state.errors?.length ? (
        <div className="rounded-sm border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
          <b>Please fix:</b>
          <ul className="mt-1 list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul>
        </div>
      ) : null}

      <Section title="The machine">
        <div className="grid gap-4 sm:grid-cols-4">
          <F label="Type">
            <select name="category" required value={category} onChange={(e) => setCategory(e.target.value)} className="field">
              <option value="" disabled>Choose…</option>
              {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </F>
        </div>
        {category === "snowmobile" ? (
          <SledFitmentPicker initial={sled.initial} answers={sled.answers} typed={{ year: d.year, make: d.make, model: d.model, trim: d.trim }} />
        ) : (
        <>
        <div className="grid gap-4 sm:grid-cols-3">
          <F label="Year"><input name="year" type="number" required min={1970} defaultValue={d.year} className="field" /></F>
          <F label="Make">
            <input name="make" required list="makes" defaultValue={d.make} className="field" />
            <datalist id="makes">{[...MAKES, "Triumph", "Harley-Davidson", "BMW", "Ducati", "Suzuki", "Husqvarna", "GasGas", "Beta", "Segway", "Kymco", "Lynx"].map((m) => <option key={m} value={m} />)}</datalist>
          </F>
          <F label="Model"><input name="model" required defaultValue={d.model} placeholder="RZR XP 1000" className="field" /></F>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Trim / package"><input name="trim" defaultValue={d.trim} placeholder="Premium, LE, 165 in. track…" className="field" /></F>
        </div>
        </>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Research model (for the deal rating)" hint="Leave on automatic; pick one if we guessed wrong, or “none”.">
            <select name="modelSlug" defaultValue={d.modelSlug ?? "auto"} className="field">
              <option value="auto">Automatic match</option>
              <option value="none">None — don&apos;t rate this unit</option>
              {CATEGORIES.map((c) => (
                <optgroup key={c.id} label={c.plural}>
                  {CATALOG.filter((m) => m.category === c.id).map((m) => <option key={m.slug} value={m.slug}>{m.make} {m.model}</option>)}
                </optgroup>
              ))}
            </select>
          </F>
        </div>
      </Section>

      <Section title="Price & condition">
        <div className="grid gap-4 sm:grid-cols-4">
          <F label="Price (CAD)"><input name="price" type="number" min={100} step={1} defaultValue={d.price || undefined} className="field" /></F>
          <F label="Sale price (optional)" hint="Shows the regular price crossed out."><input name="salePrice" type="number" min={100} step={1} defaultValue={d.salePrice ?? undefined} className="field" /></F>
          <F label="Pricing">
            <select name="priceType" defaultValue={d.priceType ?? "negotiable"} className="field">
              <option value="negotiable">Negotiable</option>
              <option value="fixed">No-haggle</option>
            </select>
          </F>
          <F label="New, demo or used">
            <select name="condition" value={condition} onChange={(e) => setCondition(e.target.value)} className="field">
              <option value="used">Used</option>
              <option value="demo">Demo</option>
              <option value="new">New</option>
            </select>
          </F>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
          <F label={category === "snowmobile" || category === "motorcycle" ? "Kilometres" : category ? "Hours" : "Hours (ATV/UTV) or km"}><input name="usage" type="number" min={0} defaultValue={d.usage ?? 0} className="field" /></F>
          <F label="Condition grade" hint="Used units only.">
            <select name="grade" defaultValue={d.grade && d.grade !== "New" ? d.grade : "Good"} className="field">
              {["Excellent", "Very good", "Good", "Fair"].map((g) => <option key={g}>{g}</option>)}
            </select>
          </F>
          <F label="Previous owners"><input name="owners" type="number" min={0} max={20} defaultValue={d.owners ?? 1} className="field" /></F>
          <F label="Service records">
            <select name="serviceRecords" defaultValue={d.serviceRecords ?? "none"} className="field">
              <option value="full">Full history</option>
              <option value="partial">Some records</option>
              <option value="none">None</option>
            </select>
          </F>
          <F label="Title">
            <select name="titleStatus" defaultValue={d.titleStatus ?? "Clean"} className="field">
              <option>Clean</option>
              <option>Rebuilt</option>
            </select>
          </F>
        </div>
        {condition !== "new" && (
          <F label="Service history" hint="Work done, dates, who did it. Buyers read this closely.">
            <textarea name="serviceNotes" rows={3} defaultValue={d.serviceNotes} placeholder="Dealer serviced every 50 hrs. New belt and clutch rebuild at 1,800 km (Oct 2025)…" className="field" />
          </F>
        )}
      </Section>

      {category && SPEC_FIELDS[category as Category]?.length > 0 && (
        <Section title="Specs">
          <div className="grid gap-4 sm:grid-cols-4">
            {SPEC_FIELDS[category as Category].map((f) => {
              const v = specs[f.key];
              return (
                <F key={f.key} label={f.unit ? `${f.label} (${f.unit})` : f.label}>
                  {f.type === "number" ? (
                    <input name={`spec_${f.key}`} type="number" min={0} step="any" defaultValue={typeof v === "number" ? v : undefined} className="field" />
                  ) : (
                    <select name={`spec_${f.key}`} defaultValue={typeof v === "boolean" ? (v ? "yes" : "no") : v === undefined ? "" : String(v)} className="field">
                      <option value="">—</option>
                      {f.type === "yesno" ? (
                        <>
                          <option value="yes">Yes</option>
                          <option value="no">No</option>
                        </>
                      ) : (
                        [...(f.options ?? []), ...(typeof v === "string" && !f.options?.includes(v) ? [v] : [])].map((o) => <option key={o} value={o}>{o}</option>)
                      )}
                    </select>
                  )}
                </F>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Details">
        <div className="grid gap-4 sm:grid-cols-4">
          <F label="Stock #" hint="Your own number. Spreadsheet uploads match on it."><input name="stockNumber" defaultValue={d.stockNumber ?? ""} className="field" /></F>
          <F label="VIN / serial (optional)"><input name="vin" defaultValue={d.vin ?? ""} className="field font-mono" /></F>
          <F label="Colour"><input name="colour" defaultValue={d.colour} className="field" /></F>
          <F label="Location" hint="Leave blank if it's at your main store."><input name="location" defaultValue={d.location} placeholder="e.g. Red Deer lot" className="field" /></F>
        </div>
        {locations.length > 0 && (
          <F label="Which of your locations?" hint="Fills in the location above when it's blank.">
            <select name="locationId" defaultValue={d.locationId ?? ""} className="field sm:max-w-sm">
              <option value="">Main address</option>
              {locations.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          </F>
        )}
        <F label="Factory features" hint="Separate with commas or |, e.g. Power steering, Heated grips">
          <input name="features" defaultValue={d.features?.join(", ")} className="field" />
        </F>
        <div className="grid gap-4 sm:grid-cols-2">
          <F label="Accessories" hint="Added extras, e.g. Roof | Half windshield | Cargo box">
            <input name="accessories" defaultValue={d.accessories?.join(" | ")} className="field" />
          </F>
          <F label="Modifications" hint="Changes from stock, e.g. Exhaust | Clutch kit | Lift kit">
            <input name="modifications" defaultValue={d.modifications?.join(" | ")} className="field" />
          </F>
        </div>
        <F label="Description">
          <textarea name="description" rows={5} defaultValue={d.description} placeholder="What makes this one worth a look: service done, recent parts, who owned it…" className="field" />
        </F>
      </Section>

      <Section title="Photos">
        <PhotoManager initial={d.photos ?? []} dealerId={dealerId} uploadsEnabled={uploadsEnabled} onChange={onPhotos} />
      </Section>

      <Section title="Offers">
        <div className="grid gap-4 sm:grid-cols-3">
          <F label="Financing on this unit">
            <select name="financing" defaultValue={tri(d.financing)} className="field">
              <option value="default">Use my dealership default</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </F>
          <F label="Delivery on this unit">
            <select name="delivery" defaultValue={tri(d.delivery)} className="field">
              <option value="default">Use my dealership default</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </F>
          <F label="Trade-ins on this unit">
            <select name="tradeIns" defaultValue={tri(d.tradeIns)} className="field">
              <option value="default">Use my dealership default</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </F>
        </div>
      </Section>

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-carbon-800 bg-carbon-950/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-sm sm:border sm:px-4">
        <div className="flex items-center gap-3">
          <Meter score={c.score} ok={c.canPublish} />
          <div className="flex flex-1 justify-end gap-2">
            {isPublic ? (
              <button name="intent" value="save" disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Saving…" : "Save changes"}</button>
            ) : (
              <>
                <button name="intent" value={d.id ? "save" : "draft"} disabled={pending} className="btn-ghost px-3! disabled:opacity-60 sm:px-4!">{pending ? "Saving…" : d.id ? "Save" : "Save draft"}</button>
                {(canSubmit || !d.id) && (
                  <button name="intent" value="publish" disabled={pending || !c.canPublish} title={c.canPublish ? undefined : `Still needed: ${c.missing.join(", ")}`} className="btn-primary px-3! disabled:cursor-not-allowed disabled:opacity-50 sm:px-4!">
                    {verified ? "Publish" : "Submit for review"}
                  </button>
                )}
              </>
            )}
          </div>
        </div>
        {!c.canPublish && (
          <p className="mt-1.5 text-xs text-amber-300">
            <span className="sm:hidden">Still needed: {c.missing[0].toLowerCase()}{c.missing.length > 1 ? ` + ${c.missing.length - 1} more` : ""}.</span>
            <span className="hidden sm:inline">{isPublic ? "This unit is live but missing" : "To publish, add"}: {c.missing.join(", ").toLowerCase()}.</span>
          </p>
        )}
      </div>
    </form>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="card space-y-4 p-6">
      <h2 className="font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}

function F({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-xs text-zinc-600">{hint}</span>}
    </label>
  );
}

function Meter({ score, ok }: { score: number; ok: boolean }) {
  return (
    <div className="flex shrink-0 items-center gap-2" title="How complete this listing is. Complete listings get more enquiries.">
      <div className="hidden h-1.5 w-24 overflow-hidden sm:block rounded-full bg-carbon-800" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={score} aria-label="Listing completeness">
        <div className={`h-full ${ok ? "bg-emerald-500" : "bg-amber-400"}`} style={{ width: `${score}%` }} />
      </div>
      <span className={`text-xs font-semibold tabular-nums ${ok ? "text-emerald-400" : "text-amber-300"}`}>{score}%<span className="hidden sm:inline"> complete</span></span>
    </div>
  );
}
