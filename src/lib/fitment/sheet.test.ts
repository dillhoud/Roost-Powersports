import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fixture from "./__fixtures__/test-catalog.json";
import { checkCatalog } from "./catalog-tools";
import { optionsFor } from "./engine";
import { applySheet, sheetCsvUrl } from "./sheet";
import type { Catalog } from "./types";

const base = fixture as unknown as Catalog;

const MODELS = `manufacturer,family,model,years,engine,track_lengths,track_width,verified,source_url,notes
Polaris,RMK,850 RMK Khaos,2025-2027,850 Patriot 2-stroke,"146, 155, 165",15,yes,https://www.polaris.com/en-ca/,
Polaris,RMK,650 RMK,2025,650 Patriot 2-stroke,155,15,no,,
,,,,,,,,,
`;
const EQUIPMENT = `manufacturer,model,years,track_length,equipment,value,comes_as,verified,source_url,notes
Polaris,850 RMK Khaos,2025,,Gauge / display,7 in. Ride Command touchscreen,Factory option,yes,,
Polaris,850 RMK Khaos,2025,,Gauge / display,Basic LCD gauge,Factory standard,yes,,
Polaris,850 RMK Khaos,2025,146,Track lug height,2.5 in,Factory standard,yes,,
Polaris,850 RMK Khaos,,,Starter,Electric start,Factory option,no,,checked brochure only
Polaris,850 RMK Khaos,2024,,Starter,Electric start,Factory option,yes,,
Polaris,Made Up,2025,,Starter,Electric start,Factory option,yes,,
Polaris,850 RMK Khaos,2025,,Teleporter,Yes,Factory option,yes,,
Polaris,850 RMK Khaos,2025,,Reverse,Electronic reverse,Sometimes,yes,,
`;

describe("Google Sheet spec database", () => {
  const r = applySheet(base, MODELS, EQUIPMENT, "https://docs.google.com/spreadsheets/d/abc");

  it("creates models and replaces unverified seed data for that brand", () => {
    assert.equal(r.trims, 2);
    assert.deepEqual(r.replacedSeed, ["polaris"]);
    const polaris = r.catalog.trims.filter((t) => t.manufacturer === "polaris");
    assert.deepEqual(polaris.map((t) => t.trimLabel).sort(), ["650 RMK", "850 RMK Khaos"]);
    assert.ok(!r.catalog.rules.some((x) => x.status === "seed_unverified" && x.when.manufacturer?.includes("polaris") && x.when.manufacturer.length === 1));
    // Other brands are untouched.
    assert.equal(r.catalog.trims.filter((t) => t.manufacturer === "ski_doo").length, base.trims.filter((t) => t.manufacturer === "ski_doo").length);
  });

  it("groups rows into rules, adds new equipment names and keeps verification honest", () => {
    const sel = { year: 2025, manufacturer: "polaris", family: "rmk", trim: "850_rmk_khaos", package: "146" };
    const o = optionsFor(r.catalog, sel);
    const gauge = o.features.find((f) => f.key === "gauge_display")!.options.map((x) => `${x.label}:${x.origin}:${x.status}`);
    assert.deepEqual(gauge, ["Basic LCD gauge:factory_standard:admin_verified", "7 in. Ride Command touchscreen:factory_option:admin_verified"]);
    assert.deepEqual(r.newValues, ["Gauge / display: 7 in. Ride Command touchscreen"]);
    assert.deepEqual(o.features.find((f) => f.key === "lug_height")!.options.map((x) => x.value), ["lug_2_5"]);
    // A row left unverified marks its rule as needing review.
    assert.equal(o.features.find((f) => f.key === "starter")!.options[0].status, "unknown");
  });

  it("reports bad rows without stopping the rest", () => {
    assert.equal(r.errors.length, 4);
    assert.match(r.errors.join("\n"), /isn't listed for 2024/);
    assert.match(r.errors.join("\n"), /model "Made Up" isn't on the Models tab/);
    assert.match(r.errors.join("\n"), /unknown equipment "Teleporter"/);
    assert.match(r.errors.join("\n"), /"comes as" must be/);
  });

  it("produces a catalog that passes the integrity check, and re-syncing replaces rather than duplicates", () => {
    assert.deepEqual(checkCatalog(r.catalog), []);
    const again = applySheet(r.catalog, MODELS, EQUIPMENT);
    assert.equal(again.catalog.trims.length, r.catalog.trims.length);
    assert.equal(again.catalog.rules.length, r.catalog.rules.length);
    const fewer = applySheet(r.catalog, MODELS.replace(/^Polaris,RMK,650 RMK.*$/m, ""), EQUIPMENT);
    assert.ok(!fewer.catalog.trims.some((t) => t.trimLabel === "650 RMK"));
  });

  it("turns sheet links into CSV download links and rejects other sites", () => {
    assert.equal(
      sheetCsvUrl("https://docs.google.com/spreadsheets/d/1AbC_d-9/edit#gid=12345"),
      "https://docs.google.com/spreadsheets/d/1AbC_d-9/export?format=csv&gid=12345",
    );
    const pub = "https://docs.google.com/spreadsheets/d/e/2PACX-x/pub?gid=0&single=true&output=csv";
    assert.equal(sheetCsvUrl(pub), pub);
    assert.throws(() => sheetCsvUrl("https://evil.example.com/spreadsheets/d/x"));
    assert.throws(() => sheetCsvUrl("http://docs.google.com/spreadsheets/d/x"));
  });
});
