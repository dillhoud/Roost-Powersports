import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { snowmobileCatalog as c } from "./catalog";
import { optionsFor, validateConfig } from "./engine";

/** Spot checks of the bundled Arctic Cat data against Arctic Cat Canada's published 2027 configurations. */
const opts = (sel: Parameters<typeof optionsFor>[1]) => optionsFor(c, sel);
const vals = (sel: Parameters<typeof optionsFor>[1], f: string) => opts(sel).features.find((x) => x.key === f)?.options.map((o) => `${o.value}:${o.origin}`) ?? [];

describe("Arctic Cat 2027 (Canada)", () => {
  it("has the 2027 families and no sample models left", () => {
    const fams = opts({ year: 2027, manufacturer: "arctic_cat" }).families.map((f) => f.key).sort();
    assert.deepEqual(fams, ["bearcat", "el_tigre", "hcr", "hcx", "jag", "m", "pantera", "thundercat", "widescape", "xf", "zr"]);
    assert.equal(c.trims.filter((t) => t.manufacturer === "arctic_cat" && t.status !== "verified_manufacturer_source").length, 0);
  });

  it("ZR 858: power steering comes with the G8 display configuration", () => {
    const sel = { year: 2027, manufacturer: "arctic_cat", family: "zr", trim: "zr_858", package: "137" };
    assert.deepEqual(vals(sel, "power_steering").sort(), ["eps:factory_package", "no_eps:factory_package"]);
    assert.deepEqual(vals(sel, "gauge_display").sort(), ["ac_deluxe:factory_package", "ac_g8:factory_package"]);
    assert.deepEqual(vals(sel, "track"), ["ripsaw_ii_1_25:factory_standard"]);
  });

  it("M 858 Sno Pro Alpha One: track sizes and lugs per length", () => {
    const base = { year: 2027, manufacturer: "arctic_cat", family: "m", trim: "m_858_sno_pro_alpha_one" };
    assert.deepEqual(opts(base).packages.map((p) => p.key), ["146", "154", "165"]);
    assert.deepEqual(vals({ ...base, package: "165" }, "track"), ["powerclaw_3:factory_standard"]);
    assert.deepEqual(vals({ ...base, package: "154" }, "track").sort(), ["powerclaw_2_6:factory_package", "powerclaw_3:factory_package"]);
  });

  it("400 engines are two-strokes", () => {
    for (const t of c.trims.filter((x) => x.manufacturer === "arctic_cat" && x.trimLabel.includes("400"))) assert.match(t.engine, /397cc 2-stroke/, t.trimLabel);
  });

  it("accepts the G8 display on a ZR 858 but rejects it as factory on a Jag 400", () => {
    const sel = { year: 2027, manufacturer: "arctic_cat", family: "zr", trim: "zr_858", package: "137" };
    assert.equal(validateConfig(c, { selection: sel, factory: { gauge_display: "ac_g8" }, aftermarket: [] }).ok, true);
    const jag = { year: 2027, manufacturer: "arctic_cat", family: "jag", trim: "jag_400", package: "121" };
    const g = vals(jag, "gauge_display").map((x) => x.split(":")[0]);
    assert.ok(!g.includes("ac_g8"));
    assert.equal(validateConfig(c, { selection: jag, factory: { gauge_display: "ac_g8" }, aftermarket: [] }).ok, false);
  });
});
