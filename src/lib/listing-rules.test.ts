import { test } from "node:test";
import assert from "node:assert/strict";
import { completeness } from "./listing-completeness";
import { duplicateWarnings, type DupCandidate } from "./listing-duplicates";
import { opTarget, dealerOps } from "./listing-status";
import { parseSpecs, specRows } from "./vehicle-specs";

const base = { category: "atv", year: 2022, make: "Polaris", model: "Sportsman 570", trim: "", condition: "used", price: 9000, usage: 120, stockNumber: "A1", vin: null, description: "x".repeat(50), photos: ["https://x/1.jpg"], colour: "", specs: {} };

test("complete listing can publish; missing photo or stock blocks it", () => {
  assert.equal(completeness(base).canPublish, true);
  const c = completeness({ ...base, photos: [], stockNumber: null });
  assert.equal(c.canPublish, false);
  assert.deepEqual(c.missing, ["Stock #", "At least one photo"]);
  assert.ok(completeness({ ...base, vin: "1ABC234", colour: "Red", trim: "EPS", photos: Array(6).fill("p"), serviceNotes: "Done", specs: { engineCc: 567, drivetrain: "4WD", winch: true } }).score === 100);
});

test("used units need usage, new units don't", () => {
  assert.equal(completeness({ ...base, usage: 0 }).canPublish, false);
  assert.equal(completeness({ ...base, usage: 0, condition: "new" }).canPublish, true);
});

const d = (o: Partial<DupCandidate>): DupCandidate => ({ id: "x", dealerId: "D1", year: 2022, make: "Polaris", model: "Sportsman 570", trim: "", price: 9000, usage: 120, vin: null, stockNumber: null, status: "published", ...o });

test("duplicate VIN across dealers, stock # and likely duplicates", () => {
  const me = d({ id: undefined, vin: "4XASEE570NA123456", stockNumber: "S9" });
  const w = duplicateWarnings(me, [
    d({ id: "a", dealerId: "D2", vin: "4xasee570na123456" }),
    d({ id: "b", stockNumber: "s9", model: "Ranger" }),
    d({ id: "c", price: 9100 }),
    d({ id: "e", price: 9100, status: "sold" }),
    d({ id: "f", price: 15000, usage: 900 }),
  ]);
  assert.deepEqual(w.map((x) => x.kind), ["vin", "stock", "likely"]);
  assert.equal(w[0].otherId, undefined);
});

test("publish goes to review for unverified dealers", () => {
  assert.equal(opTarget("publish", true), "published");
  assert.equal(opTarget("publish", false), "pending_review");
  assert.ok(!dealerOps("sold").includes("publish"));
});

test("specs parse from form and CSV names", () => {
  const { specs, errors } = parseSpecs("sxs", { spec_engineCc: undefined, enginecc: "999 cc", seats: "4", doors: "full doors", winch: "yes", roof: "Bimini" });
  assert.deepEqual(errors, []);
  assert.deepEqual(specs, { seating: "4", engineCc: 999, winch: true, doors: "Full doors", roof: "Bimini" });
  assert.deepEqual(specRows("sxs", specs)[1], { label: "Engine size", value: "999 cc" });
  assert.equal(parseSpecs("atv", { enginecc: "big" }).errors.length, 1);
});
