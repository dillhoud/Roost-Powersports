import { test } from "node:test";
import assert from "node:assert/strict";
import { QUIET_VIEWS, suggestionsFor, type SuggestionInput } from "./listing-suggestions";
import { averageResponseHours, MIN_RESPONSES, parseRange, rangeStart } from "./analytics-range";
import { csvSafeCell } from "./csv";

const good: SuggestionInput = { live: true, photos: 12, completeness: 95, missing: [], descriptionLength: 600, views: 50, leads: 3, deal: "fair", daysSinceUpdate: 3, daysActive: 20 };

test("a complete, enquired-about listing gets no suggestions; drafts get none", () => {
  assert.deepEqual(suggestionsFor(good), []);
  assert.deepEqual(suggestionsFor({ ...good, live: false, photos: 0 }), []);
});

test("suggestions follow what Roost can see, and never promise results", () => {
  const ids = (s: Partial<SuggestionInput>) => suggestionsFor({ ...good, ...s }).map((x) => x.id);
  assert.deepEqual(ids({ photos: 2 }), ["photos"]);
  assert.deepEqual(ids({ deal: "overpriced" }), ["price"]);
  assert.deepEqual(ids({ views: QUIET_VIEWS, leads: 0 }), ["price"]);
  assert.deepEqual(ids({ views: QUIET_VIEWS - 1, leads: 0 }), []);
  assert.deepEqual(ids({ completeness: 60, missing: ["VIN"] }), ["details"]);
  assert.deepEqual(ids({ descriptionLength: 20 }), ["description"]);
  assert.deepEqual(ids({ daysSinceUpdate: 60, daysActive: 90 }), ["refresh"]);
  for (const s of suggestionsFor({ ...good, photos: 0, deal: "high", completeness: 10, missing: ["Price"], descriptionLength: 0, daysSinceUpdate: 99, daysActive: 99 })) {
    assert.doesNotMatch(s.text, /guarantee|will (get|sell|increase)|more leads/i);
  }
});

test("date ranges and response times", () => {
  assert.equal(parseRange("7").days, 7);
  assert.equal(parseRange("all").days, null);
  assert.equal(parseRange("nonsense").id, "30");
  assert.equal(rangeStart(parseRange("all")), null);
  const now = new Date("2027-01-31T00:00:00Z");
  assert.equal(rangeStart(parseRange("7"), now)!.toISOString(), "2027-01-24T00:00:00.000Z");
  const t = (h: number) => ({ createdAt: new Date(0), respondedAt: new Date(h * 3_600_000) });
  assert.equal(averageResponseHours(Array.from({ length: MIN_RESPONSES - 1 }, () => t(2))), null);
  assert.deepEqual(averageResponseHours([...Array.from({ length: MIN_RESPONSES }, () => t(2)), { createdAt: new Date(0), respondedAt: null }]), { hours: 2, count: MIN_RESPONSES });
});

test("exported lead text can't run as a spreadsheet formula", () => {
  assert.equal(csvSafeCell("=HYPERLINK(\"x\")"), `"'=HYPERLINK(""x"")"`);
  assert.equal(csvSafeCell("+1 403 555 0100"), "'+1 403 555 0100");
  assert.equal(csvSafeCell("@SUM(1)"), "'@SUM(1)");
  assert.equal(csvSafeCell("Hello"), "Hello");
  assert.equal(csvSafeCell(-5), "-5");
});
