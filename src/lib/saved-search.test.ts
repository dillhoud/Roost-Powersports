import { test } from "node:test";
import assert from "node:assert/strict";
import { cleanQuery, describeSearch, matching, newSince, toSP } from "./saved-search";
import { sampleListings, type Listing } from "./listings";
import { trustIndicators } from "./trust";

test("saved queries drop paging and sorting and keep filters in a stable order", () => {
  assert.equal(cleanQuery("?sort=newest&province=AB&page=3&category=sxs&make=Polaris&make=Can-Am"), "category=sxs&make=Polaris&make=Can-Am&province=AB");
  assert.deepEqual(toSP("make=Polaris&make=Can-Am&q=x"), { make: ["Polaris", "Can-Am"], q: "x" });
  assert.match(describeSearch("category=sxs&province=AB&maxPrice=25000"), /Side-by-Sides · AB · under \$25,000/);
});

test("alerts only include real listings that went live after the last check", () => {
  const base = sampleListings().filter((l) => l.model.category === "sxs").slice(0, 3);
  const t = Date.parse("2026-12-20T00:00:00Z");
  const ls: Listing[] = base.map((l, i) => ({ ...l, real: true, status: "published", listedAtTs: t + (i - 1) * 86_400_000 }));
  const matches = matching(ls, "category=sxs");
  assert.equal(matches.length, 3);
  const fresh = newSince(matches, new Date(t));
  assert.deepEqual(fresh.map((l) => l.id), [ls[2].id]);
  assert.equal(newSince(matches.map((l) => ({ ...l, real: false })), new Date(0)).length, 0);
});

test("trust indicators state facts only and explain each", () => {
  const l: Listing = { ...sampleListings()[0], condition: "used", real: true, vin: "1ABCDEF1234567890", dealerVerified: true, photos: ["a", "b"], serviceInfo: false, completeness: 72, detailsComplete: false, updatedAt: new Date().toISOString().slice(0, 10) };
  const ind = trustIndicators(l);
  const by = (id: string) => ind.find((i) => i.id === id)!;
  assert.equal(by("dealer").ok, true);
  assert.equal(by("vin").label, "VIN supplied");
  assert.equal(by("service").ok, false);
  assert.equal(by("photos").label, "2 photos");
  assert.equal(by("updated").ok, true);
  assert.equal(by("score").label, "Completeness 72/100");
  for (const i of ind) {
    assert.ok(i.explain.length > 20);
    assert.doesNotMatch(i.label, /inspected/i);
  }
  assert.match(by("dealer").explain, /not of this vehicle/);
});
