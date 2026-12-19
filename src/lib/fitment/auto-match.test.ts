import assert from "node:assert/strict";
import { describe, it } from "node:test";
import data from "@/data/fitment/snowmobile-catalog.json";
import { autoFitment, matchSled, tokens } from "./auto-match";
import type { Catalog } from "./types";

const c = data as unknown as Catalog;
const trimOf = (r: ReturnType<typeof matchSled>) => r.selection && c.trims.find((t) => t.trim === r.selection!.trim && t.family === r.selection!.family)?.trimLabel;

describe("matching uploaded sleds to the catalog", () => {
  it("normalizes dealer spellings", () => {
    assert.deepEqual(tokens("MXZ X-RS® 850 E-TEC (85 hp)"), ["mxz", "xrs", "850", "etec"]);
    assert.deepEqual(tokens("El Tigré"), ["el", "tigre"]);
  });

  it("picks the exact model and track from a long Ski-Doo name", () => {
    const r = matchSled(c, { year: 2025, make: "Ski-Doo", model: "Summit X with Expert Package 850 E-TEC", trim: "154" });
    assert.equal(r.level, "exact");
    assert.equal(trimOf(r), "Summit X with Expert Package 850 E-TEC");
    assert.equal(r.selection!.package, "154");
  });

  it("prefers the most specific trim (Turbo R over Turbo, X-RS over X)", () => {
    assert.equal(trimOf(matchSled(c, { year: 2025, make: "skidoo", model: "Renegade Adrenaline 900 ACE Turbo R" })), "Renegade Adrenaline 900 ACE Turbo R");
    assert.equal(trimOf(matchSled(c, { year: 2025, make: "skidoo", model: "Renegade Adrenaline 900 ACE Turbo" })), "Renegade Adrenaline 900 ACE Turbo");
    assert.equal(trimOf(matchSled(c, { year: 2025, make: "Ski Doo", model: "MXZ XRS", trim: "850 137" })), "MXZ X-RS 850 E-TEC");
  });

  it("reads track length and width", () => {
    const r = matchSled(c, { year: 2025, make: "Ski-Doo", model: "Backcountry X-RS 850", trim: '146" x 16' });
    assert.equal(r.selection!.package, "146x16");
    const unsure = matchSled(c, { year: 2025, make: "Ski-Doo", model: "Backcountry X-RS 850 E-TEC", trim: "146" });
    assert.equal(unsure.level, "model");
    assert.equal(unsure.selection!.package, "unknown");
  });

  it("uses the only track when there is just one", () => {
    const r = matchSled(c, { year: 2027, make: "Arctic Cat", model: "HCR 858" });
    assert.equal(r.level, "exact");
    assert.equal(r.selection!.package, "154");
  });

  it("leaves vague or uncovered rows alone", () => {
    assert.equal(matchSled(c, { year: 2025, make: "Ski-Doo", model: "Summit" }).level, "unmatched");
    assert.equal(matchSled(c, { year: 2019, make: "Ski-Doo", model: "MXZ X 850" }).level, "not_covered");
    assert.equal(matchSled(c, { year: 2025, make: "Honda", model: "Summit X" }).level, "not_covered");
  });

  it("stores standard equipment and marks the fitment as from the upload", () => {
    const { match, fitment } = autoFitment(c, { year: 2025, make: "Ski-Doo", model: "Summit X with Expert Package 850 E-TEC", trim: "165" });
    assert.equal(match.level, "exact");
    assert.equal(fitment!.source, "upload");
    assert.ok(fitment!.equipment.some((e) => e.origin === "factory_standard"));
    assert.ok(fitment!.equipment.every((e) => e.origin === "factory_standard" || e.origin === "unknown"));
    assert.equal(autoFitment(c, { year: 2025, make: "Ski-Doo", model: "Summit" }).fitment, null);
  });
});

describe("sleds that need finishing", async () => {
  const { finishReason } = await import("./finish");
  const base = { category: "snowmobile", year: 2025, make: "Ski-Doo", model: "Summit" };
  it("asks for the model, the track, or nothing", () => {
    assert.equal(finishReason(c, base), "model");
    assert.equal(finishReason(c, { ...base, year: 2018 }), null);
    assert.equal(finishReason(c, { ...base, category: "atv" }), null);
    const partial = autoFitment(c, { year: 2025, make: "Ski-Doo", model: "Backcountry X-RS 850 E-TEC" }).fitment;
    assert.equal(finishReason(c, { ...base, fitment: partial }), "track");
    const exact = autoFitment(c, { year: 2027, make: "Arctic Cat", model: "HCR 858" }).fitment;
    assert.equal(finishReason(c, { ...base, fitment: exact }), null);
  });
});

describe("partial matches", () => {
  it("keeps the make and family so the dealer starts further along", () => {
    assert.deepEqual(matchSled(c, { year: 2025, make: "Ski-Doo", model: "Summit" }).selection, { year: 2025, manufacturer: "ski_doo", family: "summit" });
    assert.equal(matchSled(c, { year: 2025, make: "Ski-Doo", model: "MXZ Neo" }).selection?.family, "mxz_neo");
  });
});

describe("re-uploads keep what the dealer confirmed", async () => {
  const { rowFitsSaved } = await import("./auto-match");
  const saved = { year: 2025, manufacturer: "ski_doo", family: "backcountry", trim: matchSled(c, { year: 2025, make: "Ski-Doo", model: "Backcountry X-RS 850 E-TEC" }).selection!.trim, package: "146x16" };
  it("keeps it when the row is vaguer, drops it when the row says something else", () => {
    assert.ok(rowFitsSaved(c, { year: 2025, make: "Ski-Doo", model: "Backcountry X-RS 850 E-TEC", trim: "146" }, saved));
    assert.ok(rowFitsSaved(c, { year: 2025, make: "Ski-Doo", model: "Backcountry" }, saved));
    assert.ok(!rowFitsSaved(c, { year: 2025, make: "Ski-Doo", model: "Summit X 850" }, saved));
    assert.ok(!rowFitsSaved(c, { year: 2026, make: "Ski-Doo", model: "Backcountry X-RS 850 E-TEC" }, saved));
  });
});
