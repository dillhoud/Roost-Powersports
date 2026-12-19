import assert from "node:assert/strict";
import { describe, it } from "node:test";
import fixture from "./__fixtures__/test-catalog.json";
import { asListingFitment, checkListingFitment, readAnswers } from "./listing-fitment";
import { AFTERMARKET, type Catalog } from "./types";

const c = fixture as unknown as Catalog;
const sel = { year: 2023, manufacturer: "ski_doo", family: "summit", trim: "summit_sp_600r", package: "146" };

describe("fitment on dealer listings", () => {
  it("ignores missing or malformed answers (e.g. spreadsheet uploads)", () => {
    assert.deepEqual(checkListingFitment(c, undefined), { fitment: null, errors: [] });
    assert.deepEqual(checkListingFitment(c, "{not json"), { fitment: null, errors: [] });
    assert.deepEqual(checkListingFitment(c, JSON.stringify({ selection: {} })), { fitment: null, errors: [] });
    assert.equal(readAnswers(JSON.stringify({ selection: sel, factory: "x", aftermarket: [{ nope: 1 }, { key: "exhaust" }] }))!.aftermarket.length, 1);
  });

  it("stores a valid configuration with its equipment and the answers for editing", () => {
    const raw = JSON.stringify({ selection: sel, factory: { gauge_display: AFTERMARKET }, factoryAftermarket: { gauge_display: "large_touchscreen_display" }, aftermarket: [{ key: "exhaust", note: "Straightline" }] });
    const r = checkListingFitment(c, raw);
    assert.deepEqual(r.errors, []);
    assert.equal(r.fitment!.catalogVersion, c.version);
    assert.equal(r.fitment!.equipment.find((e) => e.feature === "gauge_display")!.origin, "aftermarket");
    assert.equal(r.fitment!.aftermarket[0].note, "Straightline");
    assert.equal(r.fitment!.answers.factoryAftermarket.gauge_display, "large_touchscreen_display");
    assert.ok(asListingFitment(JSON.parse(JSON.stringify(r.fitment))));
    assert.equal(asListingFitment({ junk: true }), null);
  });

  it("rejects equipment the model never came with", () => {
    const r = checkListingFitment(c, JSON.stringify({ selection: sel, factory: { gauge_display: "large_touchscreen_display" }, aftermarket: [] }));
    assert.equal(r.fitment, null);
    assert.match(r.errors[0], /isn't listed as factory equipment/);
  });
});
