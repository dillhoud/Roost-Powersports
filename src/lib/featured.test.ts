import { test } from "node:test";
import assert from "node:assert/strict";
import { filterListings, sampleListings } from "./listings";

test("featured listings sort first in the default order", () => {
  const all = sampleListings();
  const live = filterListings(all, {});
  const last = live[live.length - 1];
  const marked = all.map((l) => (l.id === last.id ? { ...l, featured: true } : l));
  assert.equal(filterListings(marked, {})[0].id, last.id);
  // Other sorts are left alone.
  const cheapest = filterListings(marked, { sort: "price-asc" })[0];
  assert.equal(cheapest.id, filterListings(all, { sort: "price-asc" })[0].id);
});
