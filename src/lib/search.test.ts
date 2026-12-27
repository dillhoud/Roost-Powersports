import { test } from "node:test";
import assert from "node:assert/strict";
import { activeFilters, parseSearch } from "./search";
import { filterListings, sampleListings } from "./listings";

test("parses region, distance, dealer and spec filters from the URL", () => {
  const f = parseSearch({ province: "AB", near: "Calgary", radius: "100", category: "sxs", sp_seating: "4", sp_engineCc_min: "900", sp_winch: "1", page: "2" });
  assert.equal(f.province, "AB");
  assert.equal(f.radius, 100);
  assert.equal(f.page, 2);
  assert.deepEqual(f.specs, [
    { key: "seating", kind: "is", value: "4" },
    { key: "engineCc", kind: "range", min: 900, max: undefined },
    { key: "winch", kind: "yes" },
  ]);
  // A radius means nothing without a starting point; an unknown city is ignored.
  assert.equal(parseSearch({ radius: "100" }).radius, undefined);
  assert.equal(parseSearch({ near: "Atlantis", radius: "100" }).near, undefined);
  assert.deepEqual(parseSearch({ lat: "51.05", lon: "-114.07", radius: "50" }).origin, { lat: 51.05, lon: -114.07 });
});

test("filters by province, distance and engine size", () => {
  const all = sampleListings();
  const ab = filterListings(all, parseSearch({ province: "AB" }));
  assert.ok(ab.length > 0 && ab.every((l) => l.city.province === "AB"));
  const near = filterListings(all, parseSearch({ near: "Calgary", radius: "150", sort: "closest" }));
  assert.ok(near.length > 0 && near.every((l) => (l.distance ?? 0) <= 150));
  const big = filterListings(all, parseSearch({ category: "atv", sp_engineCc_min: "650" }));
  assert.ok(big.length > 0 && big.every((l) => l.model.category === "atv" && parseInt(l.model.engine) >= 650));
  assert.deepEqual(activeFilters({ province: "AB", near: "Calgary", radius: "100", sp_engineCc_min: "800", sort: "best", page: "2", q: "" }), ["distance", "province", "sp_engineCc"]);
});

test("dealer distance uses their own town, not a nearest city in another province", async () => {
  const { dealerCity } = await import("./listings");
  const d = { city: "Calgary", province: "AB", postalCode: "T2P 1J9", nearestCity: "Vancouver" };
  assert.equal(Math.round(dealerCity(d).lat), 51);
  assert.equal(dealerCity({ ...d, city: "Okotoks", nearestCity: "Calgary" }).lat, 51.05);
  assert.equal(dealerCity({ ...d, city: "Cochrane" }).province, "AB");
});
