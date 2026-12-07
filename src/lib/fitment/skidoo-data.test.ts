import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { snowmobileCatalog as c } from "./catalog";
import { optionsFor, validateConfig } from "./engine";

/** Spot checks of the bundled Ski-Doo data against Ski-Doo Canada's published specs. */
const opts = (sel: Parameters<typeof optionsFor>[1]) => optionsFor(c, sel);
const values = (sel: Parameters<typeof optionsFor>[1], f: string) => opts(sel).features.find((x) => x.key === f)?.options.map((o) => `${o.value}:${o.origin}`) ?? [];

describe("Ski-Doo 2024-2027 (Canada)", () => {
  it("offers every Ski-Doo family for 2027", () => {
    const fams = opts({ year: 2027, manufacturer: "ski_doo" }).families.map((f) => f.key).sort();
    for (const f of ["backcountry", "expedition", "freeride", "grand_touring", "mxz", "renegade", "skandic", "summit", "summit_neo", "tundra"]) assert.ok(fams.includes(f), f);
  });

  it("2024 Summit X Expert: the 175 in. track is Turbo R only", () => {
    const base = { year: 2024, manufacturer: "ski_doo", family: "summit" };
    assert.deepEqual(opts({ ...base, trim: "summit_x_with_expert_package_850_e_tec" }).packages.map((p) => p.key), ["154", "165"]);
    assert.deepEqual(opts({ ...base, trim: "summit_x_with_expert_package_850_e_tec_turbo_r" }).packages.map((p) => p.key), ["154", "165", "175"]);
  });

  it("2025 Summit X Expert: 4.5 in. digital standard, 10.25 in. touchscreen optional", () => {
    const sel = { year: 2025, manufacturer: "ski_doo", family: "summit", trim: "summit_x_with_expert_package_850_e_tec", package: "154" };
    assert.deepEqual(values(sel, "gauge_display"), ["digital_4_5:factory_standard", "touchscreen_10_25:factory_option"]);
    assert.deepEqual(values(sel, "starter"), ["shot_starter:factory_standard"]);
  });

  it("splits engine-specific specs: 2025 MXZ X-RS Competition gauge by engine", () => {
    const base = { year: 2025, manufacturer: "ski_doo", family: "mxz", package: "137" };
    const turbo = opts({ ...base, trim: "mxz_x_rs_with_competition_package_850_e_tec_turbo_r" });
    const r600 = opts({ ...base, trim: "mxz_x_rs_with_competition_package_600r_e_tec" });
    assert.deepEqual(turbo.features.find((f) => f.key === "gauge_display")!.options.map((o) => o.value), ["touchscreen_10_25"]);
    assert.deepEqual(r600.features.find((f) => f.key === "gauge_display")!.options.map((o) => o.value), ["digital_7_2"]);
  });

  it("rejects a 10.25 in. touchscreen as factory on a 2025 Summit Adrenaline", () => {
    const sel = { year: 2025, manufacturer: "ski_doo", family: "summit", trim: "summit_adrenaline_600r_e_tec", package: "146" };
    assert.deepEqual(values(sel, "gauge_display"), ["digital_4_5:factory_standard"]);
    const r = validateConfig(c, { selection: sel, factory: { gauge_display: "touchscreen_10_25" }, aftermarket: [] });
    assert.equal(r.ok, false);
  });

  it("only marks facts verified when Ski-Doo's wording is unambiguous", () => {
    const skidoo = c.rules.filter((r) => r.when.manufacturer?.includes("ski_doo"));
    assert.ok(skidoo.length > 1000);
    for (const r of skidoo) {
      const severalStandard = (r.allow ?? []).filter((a) => a.origin === "factory_package").length > 1;
      if (severalStandard) assert.equal(r.status, "unknown", r.id);
    }
  });
});
