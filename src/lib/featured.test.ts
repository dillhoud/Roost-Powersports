import { test } from "node:test";
import assert from "node:assert/strict";
import { filterListings, sampleListings } from "./listings";
import { placementState, scheduleError } from "./featured-rules";

test("featured units don't jump the organic search order", () => {
  const all = sampleListings();
  const live = filterListings(all, {});
  const last = live[live.length - 1];
  const marked = all.map((l) => (l.id === last.id ? { ...l, featured: true, featuredIn: ["category" as const] } : l));
  assert.deepEqual(filterListings(marked, {}).map((l) => l.id), live.map((l) => l.id));
});

test("a placement starts and ends on its dates and stops when the unit isn't for sale", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const d = (s: string) => new Date(s);
  const forSale = { status: "published", hidden: false };
  assert.equal(placementState({ startsAt: d("2027-01-12"), endsAt: null, endedAt: null }, forSale, now), "scheduled");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: d("2027-01-20"), endedAt: null }, forSale, now), "live");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: d("2027-01-10T12:00:00Z"), endedAt: null }, forSale, now), "ended");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: null, endedAt: d("2027-01-05") }, forSale, now), "ended");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: null, endedAt: null }, { status: "sold", hidden: false }, now), "not_for_sale");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: null, endedAt: null }, { status: "paused", hidden: false }, now), "not_for_sale");
  assert.equal(placementState({ startsAt: d("2027-01-01"), endsAt: null, endedAt: null }, { status: "published", hidden: true }, now), "not_for_sale");
});

test("admins can't feature sold, paused or hidden units or set backwards dates", () => {
  const now = new Date("2027-01-10T12:00:00Z");
  const ok = { startsAt: now, endsAt: new Date("2027-02-10"), status: "published", hidden: false };
  assert.equal(scheduleError(ok, now), null);
  assert.match(scheduleError({ ...ok, status: "sold" }, now)!, /for sale/);
  assert.match(scheduleError({ ...ok, status: "paused" }, now)!, /for sale/);
  assert.match(scheduleError({ ...ok, hidden: true }, now)!, /hidden/);
  assert.match(scheduleError({ ...ok, endsAt: new Date("2027-01-01") }, now)!, /after the start/);
  assert.equal(scheduleError({ ...ok, status: "pending_sale", endsAt: null }, now), null);
});
