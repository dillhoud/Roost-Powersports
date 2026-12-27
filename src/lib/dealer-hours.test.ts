import { test } from "node:test";
import assert from "node:assert/strict";
import { formatTime, hoursFromForm, hoursSummary, parseHours } from "./dealer-hours";

const form = (v: Record<string, string>) => (k: string) => v[k] ?? null;

test("reads a typical week and groups matching days", () => {
  const v: Record<string, string> = {};
  for (let i = 0; i < 5; i++) Object.assign(v, { [`open-${i}`]: "09:00", [`close-${i}`]: "18:00" });
  Object.assign(v, { "open-5": "10:00", "close-5": "16:30", "closed-6": "on" });
  const r = hoursFromForm(form(v));
  assert.ok("hours" in r);
  assert.deepEqual(hoursSummary(r.hours), [
    { label: "Monday – Friday", hours: "9 am – 6 pm" },
    { label: "Saturday", hours: "10 am – 4:30 pm" },
    { label: "Sunday", hours: "Closed" },
  ]);
  assert.deepEqual(parseHours(JSON.parse(JSON.stringify(r.hours))), r.hours);
});

test("a blank form means hours aren't set", () => {
  const r = hoursFromForm(form({}));
  assert.deepEqual(r, { hours: [] });
  assert.deepEqual(hoursSummary([]), []);
});

test("rejects half-filled days and backwards times", () => {
  assert.ok("error" in hoursFromForm(form({ "open-2": "09:00" })));
  assert.ok("error" in hoursFromForm(form({ "open-0": "17:00", "close-0": "09:00" })));
});

test("bad stored data reads as not set", () => {
  assert.deepEqual(parseHours("nope"), []);
  assert.deepEqual(parseHours([{ open: "9", close: "5" }, null, null, null, null, null, null]), []);
});

test("formats times", () => {
  assert.equal(formatTime("00:00"), "12 am");
  assert.equal(formatTime("12:15"), "12:15 pm");
});
