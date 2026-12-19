"use client";

import { useMemo, useRef, useState } from "react";
import type { OptionsResult } from "@/lib/fitment/engine";
import { AFTERMARKET, UNKNOWN, VERIFIED, type FitmentAnswers, type Origin, type Selection } from "@/lib/fitment/types";

export type { FitmentAnswers };

export const ORIGIN_LABEL: Record<Origin, string> = {
  factory_standard: "Factory standard",
  factory_option: "Factory option",
  factory_package: "Factory package equipment",
  dealer_accessory: "Dealer-installed accessory",
  aftermarket: "Aftermarket",
  unknown: "Needs verification",
};

export const VERIFICATION_LABEL = {
  verified: "Catalog verified",
  partially_verified: "Partially verified",
  unverified: "Not verified",
} as const;

type Answers = Record<string, string>;

/**
 * Fitment-aware snowmobile picker: year → make → family → exact model → package, then the
 * factory equipment that configuration could have, then aftermarket changes. It renders inside
 * a parent <form> and submits:
 *   - `fitment`: the answers as JSON (checked again on the server), and
 *   - `year`, `make`, `model`, `trim`: filled in from the choices, or typed by the dealer when
 *     the machine isn't in the catalog ("Other / not listed", "I don't know").
 */
export function SledFitmentPicker({
  initial,
  answers,
  catalog,
  typed,
}: {
  initial: OptionsResult;
  answers?: FitmentAnswers | null;
  /** "draft" reads choices from the catalog being edited (admin preview). */
  catalog?: "draft";
  /** What the listing already says, used when the machine isn't in the catalog. */
  typed?: { year?: number; make?: string; model?: string; trim?: string };
}) {
  const [opts, setOpts] = useState(initial);
  const [sel, setSel] = useState<Selection>(initial.selection);
  // Answers survive going back a step, so a dealer who switches models doesn't lose work.
  const [remembered, setRemembered] = useState<Answers>(answers?.factory ?? {});
  const [rememberedAm, setRememberedAm] = useState<Answers>(answers?.factoryAftermarket ?? {});
  const [mods, setMods] = useState<Record<string, string | undefined>>(() => Object.fromEntries((answers?.aftermarket ?? []).map((a) => [a.key, a.note ?? ""])));
  const [notice, setNotice] = useState("");
  const [loading, setLoading] = useState(false);
  // Years the catalog doesn't cover (it starts at 2024): the dealer types the machine instead.
  const [manual, setManual] = useState(() => !answers && typed?.year !== undefined && !initial.years.includes(typed.year));
  const req = useRef(0);

  async function choose(patch: Partial<Selection>) {
    const next = { ...sel, ...patch };
    setSel(next);
    const id = ++req.current;
    setLoading(true);
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(next)) if (v !== undefined && v !== "" && k !== "market") q.set(k, String(v));
    if (catalog) q.set("catalog", catalog);
    try {
      const res = await fetch(`/api/snowmobiles/fitment/options?${q}`);
      const data: OptionsResult = await res.json();
      if (id !== req.current) return; // a newer choice is already loading
      setOpts(data);
      setSel(data.selection);
      const what = data.trims.find((t) => t.key === data.selection.trim)?.label ?? data.families.find((f) => f.key === data.selection.family)?.label;
      setNotice(
        data.cleared.length
          ? `Some later choices no longer fit and were cleared (${data.cleared.join(", ")}).`
          : data.stage === "equipment" && what
            ? `Options updated for ${what}.`
            : "",
      );
    } catch {
      if (id === req.current) setNotice("Couldn't load the choices. Check your connection and pick again.");
    } finally {
      if (id === req.current) setLoading(false);
    }
  }

  // Only answers that still fit the current configuration count.
  const factory = useMemo(() => {
    const out: Answers = {};
    for (const f of opts.features) {
      const a = remembered[f.key];
      if (!a) continue;
      if (a === UNKNOWN || (a === AFTERMARKET && f.aftermarketValues) || f.options.some((o) => o.value === a)) out[f.key] = a;
    }
    return out;
  }, [opts.features, remembered]);
  const factoryAm = useMemo(() => {
    const out: Answers = {};
    for (const f of opts.features) if (factory[f.key] === AFTERMARKET && rememberedAm[f.key]) out[f.key] = rememberedAm[f.key];
    return out;
  }, [opts.features, factory, rememberedAm]);

  const factoryDone = opts.stage === "equipment" && opts.features.every((f) => factory[f.key] && (factory[f.key] !== AFTERMARKET || factoryAm[f.key]));
  const showMods = opts.stage === "equipment" && (factoryDone || opts.features.length === 0);
  const unanswered = opts.features.filter((f) => !factory[f.key]).length;
  const value: FitmentAnswers = {
    selection: sel,
    factory,
    factoryAftermarket: factoryAm,
    aftermarket: Object.entries(mods)
      .filter(([, v]) => v !== undefined)
      .map(([key, note]) => ({ key, note: note || undefined })),
  };

  // Fields the parent form needs, derived from the choices where the catalog knows them.
  const other = manual || sel.manufacturer === "other";
  const makeLabel = opts.manufacturers.find((m) => m.key === sel.manufacturer)?.label;
  const familyLabel = opts.families.find((f) => f.key === sel.family)?.label;
  const trimLabel = opts.trims.find((t) => t.key === sel.trim)?.label;
  const pkgLabel = opts.packages.find((p) => p.key === sel.package)?.label;
  const derivedModel = trimLabel ?? (sel.trim === UNKNOWN ? familyLabel : undefined);

  return (
    <div className="space-y-5">
      <input type="hidden" name="fitment" value={manual ? "" : JSON.stringify(value)} />
      {!manual && sel.year !== undefined && <input type="hidden" name="year" value={sel.year} />}
      {!other && makeLabel && <input type="hidden" name="make" value={makeLabel} />}
      {!other && derivedModel && <input type="hidden" name="model" value={derivedModel} />}
      {!other && <input type="hidden" name="trim" value={pkgLabel ?? ""} />}

      <div>
        <p className="text-sm text-zinc-500">Each choice narrows the next one to what was actually sold, so the equipment on the listing matches the machine.</p>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Select
            label="Model year"
            value={manual ? "manual" : sel.year?.toString() ?? ""}
            onChange={(v) => {
              setManual(v === "manual");
              if (v !== "manual") choose({ year: v ? Number(v) : undefined });
            }}
            placeholder="Choose a year…"
            options={[...opts.years.map((y) => ({ value: String(y), label: String(y) })), { value: "manual", label: "Older year / not listed" }]}
          />
          {manual && <label className="block"><span className="label">Year</span><input name="year" type="number" required min={1970} defaultValue={typed?.year} className="field" /></label>}
          {!manual && sel.year !== undefined && (
            <Select label="Manufacturer" value={sel.manufacturer ?? ""} onChange={(v) => choose({ manufacturer: v || undefined })} placeholder="Choose…" options={opts.manufacturers.map((m) => ({ value: m.key, label: m.label }))} />
          )}
          {!manual && sel.manufacturer && opts.families.length > 0 && (
            <Select label="Model family" value={sel.family ?? ""} onChange={(v) => choose({ family: v || undefined })} placeholder="Choose…" options={opts.families.map((f) => ({ value: f.key, label: f.label }))} />
          )}
          {!manual && sel.family && (
            <Select
              label="Exact model"
              value={sel.trim ?? ""}
              onChange={(v) => choose({ trim: v || undefined })}
              placeholder="Choose…"
              options={[...opts.trims.map((t) => ({ value: t.key, label: t.label.includes(t.engine) ? t.label : `${t.label} (${t.engine})` })), { value: UNKNOWN, label: "I don't know" }]}
            />
          )}
          {!manual && sel.trim && sel.trim !== UNKNOWN && (
            <Select label="Track / package" value={sel.package ?? ""} onChange={(v) => choose({ package: v || undefined })} placeholder="Choose…" options={[...opts.packages.map((p) => ({ value: p.key, label: p.label })), { value: UNKNOWN, label: "I don't know" }]} />
          )}
          {other && (
            <>
              <label className="block"><span className="label">Make</span><input name="make" required defaultValue={typed?.make} list="sled-makes" className="field" /></label>
              <datalist id="sled-makes">{["Ski-Doo", "Polaris", "Arctic Cat", "Yamaha", "Lynx"].map((m) => <option key={m} value={m} />)}</datalist>
              <label className="block"><span className="label">Model</span><input name="model" required defaultValue={typed?.model} className="field" /></label>
              <label className="block"><span className="label">Trim / package</span><input name="trim" defaultValue={typed?.trim} className="field" /></label>
            </>
          )}
        </div>
        <div aria-live="polite" className="mt-3 space-y-2 text-sm">
          {loading && <p className="text-zinc-500">Updating choices…</p>}
          {notice && !loading && <p className="text-emerald-300">{notice}</p>}
          {opts.messages.map((m) => <p key={m} className="rounded-sm border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-amber-200">{m}</p>)}
        </div>
        {manual && <p className="mt-2 text-xs text-zinc-500">This year isn&apos;t in the model catalog yet, so type the machine in. Factory equipment won&apos;t be checked; list extras under Features.</p>}
        {!manual && opts.stage !== "year" && (
          <p className="mt-2 text-xs text-zinc-500">
            {opts.summary.title}
            {opts.summary.detail && ` · ${opts.summary.detail}`} · Factory configuration:{" "}
            <b className={opts.summary.verification === "verified" ? "text-emerald-300" : "text-amber-300"}>{VERIFICATION_LABEL[opts.summary.verification]}</b>
          </p>
        )}
      </div>

      {!manual && opts.stage === "equipment" && opts.features.length > 0 && (
        <div className="border-t border-carbon-800 pt-5">
          <h3 className="font-semibold text-white">Factory equipment</h3>
          <p className="mt-1 text-sm text-zinc-500">Only choices this configuration could have come with. If something was added later, pick the aftermarket choice or list it below.</p>
          <div className="mt-4 space-y-5">
            {opts.features.map((f) => (
              <fieldset key={f.key}>
                <legend className="label">{f.label}</legend>
                {f.help && <p className="-mt-1 mb-2 text-xs text-zinc-600">{f.help}</p>}
                <div className="grid gap-1.5 sm:grid-cols-2">
                  {f.options.map((o) => (
                    <Radio key={o.value} name={f.key} checked={factory[f.key] === o.value} onChange={() => setRemembered({ ...remembered, [f.key]: o.value })}>
                      {o.label}
                      <span className="block text-xs text-zinc-500">
                        {ORIGIN_LABEL[o.origin]}
                        {!VERIFIED.includes(o.status) && o.origin !== "unknown" && " · not yet verified"}
                      </span>
                    </Radio>
                  ))}
                  {f.aftermarketValues && (
                    <Radio name={f.key} checked={factory[f.key] === AFTERMARKET} onChange={() => setRemembered({ ...remembered, [f.key]: AFTERMARKET })}>
                      {f.aftermarketLabel}
                      <span className="block text-xs text-zinc-500">Fitted after it left the factory</span>
                    </Radio>
                  )}
                  <Radio name={f.key} checked={factory[f.key] === UNKNOWN} onChange={() => setRemembered({ ...remembered, [f.key]: UNKNOWN })}>
                    I don&apos;t know
                  </Radio>
                </div>
                {factory[f.key] === AFTERMARKET && f.aftermarketValues && (
                  <div className="mt-2 max-w-sm">
                    <Select label={`Which ${f.label.toLowerCase()} is fitted?`} value={factoryAm[f.key] ?? ""} onChange={(v) => setRememberedAm({ ...rememberedAm, [f.key]: v })} placeholder="Choose…" options={f.aftermarketValues} />
                  </div>
                )}
              </fieldset>
            ))}
          </div>
        </div>
      )}

      {!manual && opts.stage === "equipment" && (
        <div className="border-t border-carbon-800 pt-5">
          <h3 className="font-semibold text-white">Aftermarket modifications</h3>
          {!showMods ? (
            <p className="mt-1 text-sm text-zinc-500">Answer each factory item above first (&quot;I don&apos;t know&quot; is fine). {unanswered > 0 && `${unanswered} left.`}</p>
          ) : (
            <>
              <p className="mt-1 text-sm text-zinc-500">Anything added or changed after it left the factory. Buyers see these as reported by you.</p>
              <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                {opts.aftermarket.map((a) => (
                  <label key={a.value} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" checked={mods[a.value] !== undefined} onChange={(e) => setMods({ ...mods, [a.value]: e.target.checked ? "" : undefined })} className="accent-brand-500" />
                    {a.label}
                  </label>
                ))}
              </div>
              {Object.values(mods).some((v) => v !== undefined) && (
                <div className="mt-3 space-y-2">
                  {Object.entries(mods)
                    .filter(([, v]) => v !== undefined)
                    .map(([k, v]) => (
                      <label key={k} className="block">
                        <span className="label">{opts.aftermarket.find((a) => a.value === k)?.label ?? k}: details{k === "other" ? "" : " (optional)"}</span>
                        <input value={v ?? ""} onChange={(e) => setMods({ ...mods, [k]: e.target.value })} placeholder="Brand, part, when it was done…" className="field" />
                      </label>
                    ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function Select({ label, value, onChange, options, placeholder }: { label: string; value: string; onChange: (v: string) => void; options: { value: string; label: string }[]; placeholder: string }) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="field">
        <option value="">{placeholder}</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

function Radio({ name, checked, onChange, children }: { name: string; checked: boolean; onChange: () => void; children: React.ReactNode }) {
  return (
    <label className={`flex cursor-pointer items-start gap-2 rounded-sm border p-2.5 text-sm ${checked ? "border-brand-500 bg-brand-500/10" : "border-carbon-800 hover:border-carbon-600"}`}>
      <input type="radio" name={`f-${name}`} checked={checked} onChange={onChange} className="mt-0.5 accent-brand-500" />
      <span>{children}</span>
    </label>
  );
}
