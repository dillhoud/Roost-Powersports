import { test } from "node:test";
import assert from "node:assert/strict";
import { MIN_COMPARABLES, groupKey, latestPerListing, marketPosition, priceStats, type Observation } from "./price-intel";

const now = new Date("2026-12-27T12:00:00Z");
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const obs = (listingId: string, price: number, o: Partial<Observation> = {}): Observation => ({
  listingId, price, observedAt: daysAgo(10), year: 2022, usage: 200, category: "sxs", groupKey: "polaris-rzr-xp-1000|used", ...o,
});
const subject = { listingId: "me", modelSlug: "polaris-rzr-xp-1000", make: "Polaris", model: "RZR XP 1000", condition: "used", year: 2022, usage: 220, category: "sxs" };

test("groups demos with used, and falls back to make:model outside the catalog", () => {
  assert.equal(groupKey({ modelSlug: "x", make: "A", model: "B", condition: "demo" }), "x|used");
  assert.equal(groupKey({ make: " Can-Am ", model: "Outlander 700 ", condition: "new" }), "can-am:outlander 700|new");
});

test("too few comparables gives no market position, never an estimate", () => {
  const latest = latestPerListing([1, 2, 3, 4].map((i) => obs(`l${i}`, 20000 + i * 500)), now);
  const p = marketPosition(subject, 18000, latest);
  assert.equal(p.status, "insufficient");
  assert.equal(p.count, 4);
  assert.equal(priceStats([1, 2, 3, 4]), null);
  assert.equal(MIN_COMPARABLES, 5);
});

test("each listing counts once at its latest price; old, other-group, far-year and own observations are ignored", () => {
  const raw = [
    obs("a", 30000, { observedAt: daysAgo(40) }), obs("a", 20000, { observedAt: daysAgo(5) }), // price drop: counts once at 20,000
    obs("b", 21000), obs("c", 22000), obs("d", 23000), obs("e", 24000),
    obs("old", 1000, { observedAt: daysAgo(400) }),
    obs("other", 1000, { groupKey: "polaris-rzr-xp-1000|new" }),
    obs("far", 1000, { year: 2018 }),
    obs("me", 1000),
    obs("hours", 1000, { usage: 5000 }),
  ];
  const latest = latestPerListing(raw, now);
  const p = marketPosition(subject, 20000, latest);
  assert.equal(p.status, "ok");
  if (p.status !== "ok") return;
  assert.equal(p.count, 5);
  assert.equal(p.median, 22000);
  assert.equal(p.diff, 2000);
  assert.equal(p.pct, 9);
  assert.equal(p.deal, "good");
});
