import type { Metadata } from "next";
import Link from "next/link";
import { CATALOG, CATEGORIES, MAKES, categoryLabel, type Category } from "@/data/catalog";
import { CITIES, DEAL_RATINGS, filterListings } from "@/lib/listings";
import { getInventory } from "@/lib/inventory";
import { all, first, withParams } from "@/lib/format";
import { CollapsibleFilters } from "@/components/CollapsibleFilters";
import { AutoSubmitForm } from "@/components/AutoSubmitForm";
import { liveListings } from "@/lib/listings";
import { FeaturedStrip } from "@/components/FeaturedStrip";
import { ListingCard } from "@/components/ListingCard";
import { DealBadge } from "@/components/DealBadge";
import { RegionFilter } from "@/components/RegionFilter";
import { SearchTracker } from "@/components/SearchTracker";
import { PROVINCES } from "@/lib/provinces";
import { SORTS, activeFilters, parseSearch } from "@/lib/search";
import { cleanQuery, describeSearch } from "@/lib/saved-search";
import { currentBuyer, savedIds } from "@/lib/buyer-auth";
import { SaveSearch } from "@/components/SaveSearch";
import { SPEC_FIELDS } from "@/lib/vehicle-specs";

export const metadata: Metadata = { title: "Powersports for sale" };

type SP = Record<string, string | string[] | undefined>;
const PAGE_SIZE = 20;

export default async function ListingsPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const f = parseSearch(sp);
  const category = f.category as Category | undefined;
  const makes = f.make ?? [];
  const deals = f.deal ?? [];
  const page = f.page;
  const listed = first(sp.listed);
  const drop = f.drop;
  const hasOrigin = Boolean(f.near || f.origin);

  const [inventory, buyer, saved] = await Promise.all([getInventory(), currentBuyer(), savedIds()]);
  const rows = filterListings(inventory, f);
  const query = cleanQuery(new URLSearchParams(Object.entries(sp).flatMap(([k, v]) => (Array.isArray(v) ? v : v ? [v] : []).map((x) => [k, x]))).toString());
  const dealers = [...new Map(inventory.filter((l) => l.real && l.dealerSlug).map((l) => [l.dealerSlug!, l.seller])).entries()].sort((a, b) => a[1].localeCompare(b[1]));
  const specFields = category ? SPEC_FIELDS[category] : [];
  // Category placement: up to 4 featured units of the type being browsed, in a labelled row on page 1.
  const featuredRow = page > 1 ? [] : liveListings(inventory).filter((l) => l.featuredIn?.includes("category") && (!category || l.model.category === category)).slice(0, 4);
  const filtersUsed = activeFilters(sp);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const shown = rows.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const models = CATALOG.filter((m) => (!category || m.category === category) && (!makes.length || makes.includes(m.make)));
  const usageLabel = category === "atv" || category === "sxs" ? "Max hours" : category ? "Max km" : "Max hours / km";
  const dealCounts = Object.fromEntries(DEAL_RATINGS.map((d) => [d.id, rows.filter((r) => r.deal === d.id).length]));

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-bold uppercase italic tracking-tight text-white">
            {category ? `${categoryLabel(category)}s` : "Powersports"} for sale
            {makes.length === 1 && <span className="text-zinc-500"> · {makes[0]}</span>}
          </h1>
          <p className="mt-1 text-zinc-500">{rows.length} matches · priced against similar listings when there are enough to compare</p>
        </div>
        <SaveSearch query={query} suggestedName={describeSearch(query)} signedIn={Boolean(buyer)} />
      </div>
      {inventory.length > 0 && !inventory[0].real && (
        <p className="mt-3 rounded-sm border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-sm text-amber-200">
          Preview: these are sample listings while dealers join Roost. <Link href="/dealers/join" className="font-semibold underline">Are you a dealer?</Link>
        </p>
      )}

      <AutoSubmitForm className="mt-6 grid gap-6 lg:grid-cols-[280px_1fr]">
        {/* Filters */}
        <CollapsibleFilters>
        <aside className="card space-y-5 p-5">
          <div className="flex items-center justify-between">
            <span className="font-bold">Filters</span>
            <Link href="/listings" className="text-xs font-semibold text-brand-400 hover:underline">Clear all</Link>
          </div>
          <div>
            <label className="label" htmlFor="q">Keyword</label>
            <input id="q" name="q" defaultValue={first(sp.q)} placeholder="RZR, Grizzly, turbo, VIN…" className="field" />
          </div>
          <div>
            <span className="label">Type</span>
            <div className="grid grid-cols-2 gap-1.5">
              <Radio name="category" value="" label="All" checked={!category} />
              {CATEGORIES.map((c) => <Radio key={c.id} name="category" value={c.id} label={c.plural} checked={category === c.id} />)}
            </div>
          </div>
          <RegionFilter
            provinces={PROVINCES}
            cities={CITIES}
            initial={{ province: f.province, near: f.near, radius: f.radius, lat: f.origin?.lat, lon: f.origin?.lon }}
          />
          {specFields.length > 0 && (
            <div className="space-y-3 border-t border-carbon-800 pt-4">
              <span className="label">{categoryLabel(category!)} specs</span>
              {specFields.map((sf) =>
                sf.type === "number" ? (
                  <div key={sf.key}>
                    <span className="label">{sf.label}{sf.unit ? ` (${sf.unit})` : ""}</span>
                    <div className="grid grid-cols-2 gap-2">
                      <input name={`sp_${sf.key}_min`} type="number" min={0} defaultValue={first(sp[`sp_${sf.key}_min`])} placeholder="Min" aria-label={`Minimum ${sf.label}`} className="field" />
                      <input name={`sp_${sf.key}_max`} type="number" min={0} defaultValue={first(sp[`sp_${sf.key}_max`])} placeholder="Max" aria-label={`Maximum ${sf.label}`} className="field" />
                    </div>
                  </div>
                ) : sf.type === "yesno" ? (
                  <label key={sf.key} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input type="checkbox" name={`sp_${sf.key}`} value="1" defaultChecked={first(sp[`sp_${sf.key}`]) === "1"} className="accent-brand-500" /> {sf.label}
                  </label>
                ) : (
                  <div key={sf.key}>
                    <label className="label" htmlFor={`sp_${sf.key}`}>{sf.label}</label>
                    <select id={`sp_${sf.key}`} name={`sp_${sf.key}`} defaultValue={first(sp[`sp_${sf.key}`]) ?? ""} className="field">
                      <option value="">Any</option>
                      {sf.options?.map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                ),
              )}
            </div>
          )}
          <div>
            <span className="label">Deal rating</span>
            <div className="space-y-1.5">
              {DEAL_RATINGS.map((d) => (
                <label key={d.id} className="flex cursor-pointer items-center justify-between gap-2 text-sm">
                  <span className="flex items-center gap-2">
                    <input type="checkbox" name="deal" value={d.id} defaultChecked={deals.includes(d.id)} className="accent-brand-500" />
                    <DealBadge deal={d.id} />
                  </span>
                  <span className="text-xs text-zinc-500">{dealCounts[d.id]}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Make</span>
            <div className="grid max-h-44 grid-cols-2 gap-1.5 overflow-auto">
              {MAKES.map((m) => (
                <label key={m} className="flex cursor-pointer items-center gap-2 text-sm">
                  <input type="checkbox" name="make" value={m} defaultChecked={makes.includes(m)} className="accent-brand-500" /> {m}
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="model">Model</label>
            <select id="model" name="model" defaultValue={first(sp.model) ?? ""} className="field">
              <option value="">Any model</option>
              {models.map((m) => <option key={m.slug} value={m.slug}>{m.make} {m.model}</option>)}
            </select>
          </div>
          <div>
            <span className="label">Condition</span>
            <div className="grid grid-cols-4 gap-1.5">
              <Radio name="condition" value="" label="Any" checked={!f.condition} />
              <Radio name="condition" value="used" label="Used" checked={f.condition === "used"} />
              <Radio name="condition" value="demo" label="Demo" checked={f.condition === "demo"} />
              <Radio name="condition" value="new" label="New" checked={f.condition === "new"} />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="label" htmlFor="minPrice">Min price</label>
              <input id="minPrice" name="minPrice" type="number" step="500" defaultValue={first(sp.minPrice)} placeholder="$0" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="maxPrice">Max price</label>
              <input id="maxPrice" name="maxPrice" type="number" step="500" defaultValue={first(sp.maxPrice)} placeholder="Any" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="minYear">Min year</label>
              <input id="minYear" name="minYear" type="number" defaultValue={first(sp.minYear)} placeholder="2012" className="field" />
            </div>
            <div>
              <label className="label" htmlFor="maxYear">Max year</label>
              <input id="maxYear" name="maxYear" type="number" defaultValue={first(sp.maxYear)} placeholder="2026" className="field" />
            </div>
          </div>
          <div>
            <label className="label" htmlFor="maxUsage">{usageLabel}</label>
            <input id="maxUsage" name="maxUsage" type="number" defaultValue={first(sp.maxUsage)} placeholder="Any" className="field" />
          </div>
          {dealers.length > 1 && (
            <div>
              <label className="label" htmlFor="dealer">Dealer</label>
              <select id="dealer" name="dealer" defaultValue={f.dealer ?? ""} className="field">
                <option value="">Any dealer</option>
                {dealers.map(([slug, name]) => <option key={slug} value={slug}>{name}</option>)}
              </select>
            </div>
          )}
          <div>
            <span className="label">Dealer offers</span>
            <div className="space-y-1.5 text-sm">
              {([["financing", "Financing available"], ["delivery", "Delivery available"], ["records", "Full service records"]] as const).map(([k, label]) => (
                <label key={k} className="flex cursor-pointer items-center gap-2">
                  <input type="checkbox" name={k} value="1" defaultChecked={first(sp[k]) === "1"} className="accent-brand-500" /> {label}
                </label>
              ))}
            </div>
          </div>
          <div>
            <span className="label">Listed</span>
            <div className="grid grid-cols-5 gap-1.5">
              <Radio name="listed" value="" label="Any" checked={!listed} />
              <Radio name="listed" value="1" label="24h" checked={listed === "1"} />
              <Radio name="listed" value="new" label="7d" checked={listed === "new"} />
              <Radio name="listed" value="30" label="30d+" checked={listed === "30"} />
              <Radio name="listed" value="60" label="60d+" checked={listed === "60"} />
            </div>
            <p className="mt-1.5 text-xs text-zinc-600">24h and 7d: recently added. 30d+ and 60d+: listed a while, often more room to negotiate.</p>
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm">
            <input type="checkbox" name="drop" value="1" defaultChecked={drop} className="accent-brand-500" />
            Price drops only
          </label>
          <noscript><button className="btn-primary w-full">Apply filters</button></noscript>
        </aside>
        </CollapsibleFilters>

        {/* Results */}
        <section className="min-w-0 transition-opacity [[data-pending]_&]:opacity-50">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {makes.map((m) => <span key={m} className="chip">{m}</span>)}
              {deals.map((d) => <DealBadge key={d} deal={d as never} />)}
            </div>
            <label className="flex items-center gap-2 text-sm">
              <span className="text-zinc-500">Sort</span>
              <select name="sort" defaultValue={first(sp.sort) ?? "best"} className="field w-auto">
                {SORTS.filter(([k]) => k !== "closest" || hasOrigin).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
              </select>
            </label>
          </div>
          {featuredRow.length > 0 && <div className="mb-4"><FeaturedStrip listings={featuredRow} placement="category" /></div>}
          <SearchTracker key={JSON.stringify(sp)} filters={filtersUsed} results={rows.length} category={category} q={first(sp.q)} makes={makes} models={f.model ? [f.model] : []} />
          {shown.length === 0 ? (
            <NoResults sp={sp} filters={filtersUsed} hasOrigin={hasOrigin} />
          ) : (
            <div className="space-y-3">
              {shown.map((l) => <ListingCard key={l.id} l={l} distance={l.distance} saved={saved.has(l.id)} />)}
            </div>
          )}
          {pages > 1 && (
            <nav className="mt-6 flex items-center justify-center gap-2 text-sm">
              {page > 1 && <Link className="btn-ghost" href={`/listings${withParams(sp, { page: String(page - 1) })}`}>← Prev</Link>}
              <span className="text-zinc-500">Page {page} of {pages}</span>
              {page < pages && <Link className="btn-ghost" href={`/listings${withParams(sp, { page: String(page + 1) })}`}>Next →</Link>}
            </nav>
          )}
        </section>
      </AutoSubmitForm>
    </div>
  );
}

function Radio({ name, value, label, checked }: { name: string; value: string; label: string; checked: boolean }) {
  return (
    <label className="cursor-pointer">
      <input type="radio" name={name} value={value} defaultChecked={checked} className="peer sr-only" />
      <span className="block rounded-sm border border-carbon-800 px-2 py-1.5 text-center text-xs font-medium text-zinc-400 peer-checked:border-brand-500 peer-checked:bg-brand-500/10 peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-brand-100">
        {label}
      </span>
    </label>
  );
}

/** No matches: offer one-tap ways to widen the search, most useful first. */
function NoResults({ sp, filters, hasOrigin }: { sp: SP; filters: string[]; hasOrigin: boolean }) {
  const drop = (...keys: string[]) => {
    const next: SP = {};
    for (const [k, v] of Object.entries(sp)) if (!keys.some((d) => k === d || k.startsWith(`${d}_`)) && k !== "page") next[k] = v;
    return `/listings${withParams(next, {})}`;
  };
  const specKeys = filters.filter((k) => k.startsWith("sp_"));
  const ideas: [string, string][] = [
    ...(hasOrigin && first(sp.radius) ? ([[drop("radius"), "Search any distance"]] as [string, string][]) : []),
    ...(specKeys.length ? ([[drop(...specKeys), "Remove spec filters"]] as [string, string][]) : []),
    ...(first(sp.minPrice) || first(sp.maxPrice) ? ([[drop("minPrice", "maxPrice"), "Any price"]] as [string, string][]) : []),
    ...(first(sp.province) ? ([[drop("province"), "All of Canada"]] as [string, string][]) : []),
    ...(first(sp.model) ? ([[drop("model"), "Any model"]] as [string, string][]) : []),
  ];
  return (
    <div className="card p-10 text-center">
      <p className="font-semibold text-white">No machines match all of these filters.</p>
      <p className="mt-1 text-sm text-zinc-500">New units are added every day. Try widening your search:</p>
      <div className="mt-4 flex flex-wrap justify-center gap-2">
        {ideas.slice(0, 4).map(([href, label]) => <Link key={label} href={href} className="btn-ghost">{label}</Link>)}
        <Link href="/listings" className="btn-primary">Clear all filters</Link>
      </div>
    </div>
  );
}
