import type { ListingFitment } from "@/lib/fitment/listing-fitment";
import { VERIFIED, type Catalog, type EquipmentEntry } from "@/lib/fitment/types";

const GROUPS: { title: string; origins: EquipmentEntry["origin"][]; note?: string }[] = [
  { title: "Factory equipment", origins: ["factory_standard", "factory_option", "factory_package"] },
  { title: "Dealer-installed accessories", origins: ["dealer_accessory"] },
  { title: "Added after the factory", origins: ["aftermarket"], note: "Reported by the dealer" },
  { title: "Not known", origins: ["unknown"], note: "Ask the dealer" },
];
const ORIGIN: Record<EquipmentEntry["origin"], string> = {
  factory_standard: "Standard",
  factory_option: "Factory option",
  factory_package: "Factory package",
  dealer_accessory: "Dealer accessory",
  aftermarket: "",
  unknown: "",
};

/** A snowmobile's equipment as the dealer configured it, grouped by where each item came from. */
export function FitmentEquipment({ fitment, catalog }: { fitment: ListingFitment; catalog: Pick<Catalog, "features"> }) {
  const feature = (k: string) => catalog.features.find((f) => f.key === k);
  const valueLabel = (e: EquipmentEntry) => (e.value === "unknown" ? "Unknown" : feature(e.feature)?.values.find((v) => v.value === e.value)?.label ?? e.value.replace(/_/g, " "));
  const badge =
    fitment.verification === "verified"
      ? ["Configuration checked against the manufacturer's catalog", "bg-emerald-500/15 text-emerald-300"]
      : fitment.verification === "partially_verified"
        ? ["Configuration partly checked against the catalog", "bg-amber-500/15 text-amber-300"]
        : ["Configuration as described by the dealer", "bg-carbon-700 text-zinc-300"];

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-bold">Equipment</h2>
        <span className={`rounded-sm px-2 py-0.5 text-[11px] font-semibold ${badge[1]}`}>{badge[0]}</span>
      </div>
      {(fitment.identity.engine || fitment.identity.package) && (
        <p className="mt-1 text-sm text-zinc-500">{[fitment.identity.engine, fitment.identity.package].filter(Boolean).join(" · ")}</p>
      )}
      {GROUPS.map((g) => {
        const rows = g.origins.includes("aftermarket")
          ? [
              ...fitment.equipment.filter((e) => e.origin === "aftermarket").map((e) => ({ k: e.feature, label: feature(e.feature)?.label ?? e.feature, value: valueLabel(e), tag: "" })),
              ...fitment.aftermarket.map((m) => ({ k: `mod-${m.key}`, label: m.label, value: m.note ?? "", tag: "" })),
            ]
          : fitment.equipment
              .filter((e) => g.origins.includes(e.origin))
              .map((e) => ({
                k: e.feature,
                label: feature(e.feature)?.label ?? e.feature,
                value: valueLabel(e),
                tag: `${ORIGIN[e.origin]}${e.origin !== "unknown" && !VERIFIED.includes(e.catalog_status) ? " · not yet verified" : ""}`,
              }));
        if (!rows.length) return null;
        return (
          <div key={g.title} className="mt-5">
            <h3 className="text-sm font-semibold text-zinc-200">
              {g.title}
              {g.note && <span className="ml-2 text-xs font-normal text-zinc-500">{g.note}</span>}
            </h3>
            <ul className="mt-1 divide-y divide-carbon-800 text-sm">
              {rows.map((r) => (
                <li key={r.k} className="flex flex-wrap justify-between gap-2 py-2">
                  <span className="text-zinc-400">{r.label}</span>
                  <span className="text-right text-zinc-200">
                    {r.value}
                    {r.tag && <span className="block text-xs text-zinc-500">{r.tag}</span>}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
