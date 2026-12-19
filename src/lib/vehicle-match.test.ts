import assert from "node:assert/strict";
import { test } from "node:test";
import { canonicalMake, matchCatalogModel, parseCategory } from "./vehicle-match";

test("matches catalog models from dealer text", () => {
  assert.equal(matchCatalogModel("Polaris", "RZR XP 1000", "Premium")?.slug, "polaris-rzr-xp-1000");
  assert.equal(matchCatalogModel("polaris", "Sportsman 570 EPS")?.slug, "polaris-sportsman-570");
  assert.equal(matchCatalogModel("Polaris", "Slingshot"), undefined);
  assert.equal(matchCatalogModel("Polaris", "RZR XP Turbo"), undefined);
  assert.equal(matchCatalogModel("Honda", "RZR XP 1000"), undefined);
  assert.equal(matchCatalogModel("Ski-Doo", "Summit X with Expert Package 850 E-TEC", "154")?.model, "Summit X 850 E-TEC");
  assert.equal(matchCatalogModel("Ski-Doo", "Summit X-RS 850 E-TEC"), undefined);
});

test("normalises makes and categories", () => {
  assert.equal(canonicalMake("can am"), "Can-Am");
  assert.equal(canonicalMake("SKIDOO"), "Ski-Doo");
  assert.equal(parseCategory("UTV"), "sxs");
  assert.equal(parseCategory("Side-by-Side"), "sxs");
  assert.equal(parseCategory("Snowmobile"), "snowmobile");
  assert.equal(parseCategory("Dirt bike"), "motorcycle");
  assert.equal(parseCategory("ATV"), "atv");
  assert.equal(parseCategory("boat"), undefined);
});
