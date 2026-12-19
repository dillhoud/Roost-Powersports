"use client";

import { keepForm } from "@/lib/keep-form";
import { useActionState, useState } from "react";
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
  status?: string;
}

const tri = (v: boolean | null | undefined) => (v === true ? "yes" : v === false ? "no" : "default");

export function ListingForm({
  d,
  dealerId,
  uploadsEnabled,
  sled,
}: {
  d: ListingDefaults;
  dealerId: string;
  uploadsEnabled: boolean;
  /** Snowmobile fitment picker: starting choices and any saved answers. */
  sled: { initial: OptionsResult; answers: FitmentAnswers | null };
}) {
  const [state, action, pending] = useActionState<ListingFormState, FormData>(saveListing, {});
  const [category, setCategory] = useState(d.category ?? "");
  return (
    <form action={action} onSubmit={keepForm(action)} className="space-y-6">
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
          <F label="Price (CAD)"><input name="price" type="number" required min={100} step={1} defaultValue={d.price} className="field" /></F>
          <F label="Pricing">
            <select name="priceType" defaultValue={d.priceType ?? "negotiable"} className="field">
              <option value="negotiable">Negotiable</option>
              <option value="fixed">No-haggle</option>
            </select>
          </F>
          <F label="New or used">
            <select name="condition" defaultValue={d.condition ?? "used"} className="field">
              <option value="used">Used</option>
              <option value="new">New</option>
            </select>
          </F>
          <F label="Hours (ATV/UTV) or km"><input name="usage" type="number" min={0} defaultValue={d.usage ?? 0} className="field" /></F>
        </div>
        <div className="grid gap-4 sm:grid-cols-4">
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
      </Section>

      <Section title="Details">
        <div className="grid gap-4 sm:grid-cols-3">
          <F label="Stock #" hint="Your own number. Spreadsheet uploads match on it."><input name="stockNumber" defaultValue={d.stockNumber ?? ""} className="field" /></F>
          <F label="VIN / serial"><input name="vin" defaultValue={d.vin ?? ""} className="field font-mono" /></F>
          <F label="Colour"><input name="colour" defaultValue={d.colour} className="field" /></F>
        </div>
        <F label="Features & extras" hint="Separate with commas or |, e.g. Winch, Roof, Heated grips">
          <input name="features" defaultValue={d.features?.join(", ")} className="field" />
        </F>
        <F label="Description">
          <textarea name="description" rows={5} defaultValue={d.description} placeholder="What makes this one worth a look: service done, recent parts, who owned it…" className="field" />
        </F>
      </Section>

      <Section title="Photos">
        <PhotoManager initial={d.photos ?? []} dealerId={dealerId} uploadsEnabled={uploadsEnabled} />
      </Section>

      <Section title="Offers & status">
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
          <F label="Status">
            <select name="status" defaultValue={d.status ?? "active"} className="field">
              <option value="active">For sale</option>
              <option value="pending">Sale pending</option>
              <option value="sold">Sold</option>
              <option value="expired">Hidden / expired</option>
            </select>
          </F>
        </div>
      </Section>

      <div className="flex items-center gap-4">
        <button disabled={pending} className="btn-primary disabled:opacity-60">{pending ? "Saving…" : d.id ? "Save changes" : "Publish unit"}</button>
        <span className="text-xs text-zinc-500">Goes live on Roost as soon as it&apos;s saved.</span>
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
