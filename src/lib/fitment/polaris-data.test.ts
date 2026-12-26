import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { snowmobileCatalog as c } from "./catalog";
import { optionsFor } from "./engine";
import { matchSled } from "./auto-match";

/** Spot checks of the bundled Polaris data against the 2027 configurations a Canadian Polaris dealer lists. */
const opts = (sel: Parameters<typeof optionsFor>[1]) => optionsFor(c, sel);
const vals = (sel: Parameters<typeof optionsFor>[1], f: string) => opts(sel).features.find((x) => x.key === f)?.options.map((o) => `${o.value}:${o.origin}`).sort() ?? [];
const trimLabel = (r: ReturnType<typeof matchSled>) => c.trims.find((t) => t.trim === r.selection?.trim)?.trimLabel;

describe("Polaris 2027 (Canada)", () => {
  it("has the 2027 families and no sample models left", () => {
    const fams = opts({ year: 2027, manufacturer: "polaris" }).families.map((f) => f.key).sort();
    assert.deepEqual(fams, ["indy_200", "indy_adventure", "indy_sp", "indy_vr1", "indy_xc", "indy_xcr", "pro_rmk", "rmk_factory_edition", "rmk_khaos", "rmk_sp", "rmk_sps", "switchback_assault", "switchback_sp", "switchback_xc", "titan", "voyageur"]);
    assert.equal(c.trims.filter((t) => t.manufacturer === "polaris" && t.status === "seed_unverified").length, 0);
    assert.equal(opts({ year: 2024, manufacturer: "polaris" }).families.length, 0);
  });

  it("RMK Khaos: 9R in 146/155/165, Boost in 155/165", () => {
    assert.deepEqual(opts({ year: 2027, manufacturer: "polaris", family: "rmk_khaos", trim: "patriot_9r_rmk_khaos" }).packages.map((p) => p.key), ["146", "155", "165"]);
    assert.deepEqual(opts({ year: 2027, manufacturer: "polaris", family: "rmk_khaos", trim: "patriot_boost_rmk_khaos" }).packages.map((p) => p.key), ["155", "165"]);
  });

  it("records 7S display, electric start and lug choices as factory options", () => {
    const sps = { year: 2027, manufacturer: "polaris", family: "rmk_sps", trim: "850_rmk_sps", package: "155" };
    assert.deepEqual(vals(sps, "gauge_display"), ["polaris_7s:factory_option"]);
    assert.deepEqual(vals(sps, "starter"), ["electric_start:factory_option", "recoil:factory_option"]);
    const fe = { year: 2027, manufacturer: "polaris", family: "rmk_factory_edition", trim: "patriot_9r_rmk_factory_edition", package: "155" };
    assert.deepEqual(vals(fe, "lug_height"), ["lug_2_75:factory_option", "lug_3_25:factory_option"]);
  });

  it("matches the way dealers write Polaris names", () => {
    assert.equal(trimLabel(matchSled(c, { year: 2027, make: "Polaris", model: "9R RMK Khaos", trim: "155" })), "Patriot 9R RMK Khaos");
    assert.equal(trimLabel(matchSled(c, { year: 2027, make: "Polaris", model: "RMK Khaos Patriot Boost 165" })), "Patriot Boost RMK Khaos");
    assert.equal(trimLabel(matchSled(c, { year: 2027, make: "Polaris", model: "850 Switchback XC 146" })), "850 Switchback XC");
    assert.equal(trimLabel(matchSled(c, { year: 2027, make: "Polaris", model: "Indy XCR 650", trim: "129" })), "650 INDY XCR");
    assert.equal(matchSled(c, { year: 2027, make: "Polaris", model: "Indy XCR 650", trim: "129" }).level, "exact");
    assert.equal(matchSled(c, { year: 2027, make: "Polaris", model: "Indy SP" }).level, "unmatched");
    assert.equal(trimLabel(matchSled(c, { year: 2027, make: "Polaris", model: "RMK SP 850 ES 155" })), "850 RMK SP");
  });
});
