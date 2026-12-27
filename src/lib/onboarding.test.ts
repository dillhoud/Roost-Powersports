import { test } from "node:test";
import assert from "node:assert/strict";
import { newlyDone, onboardingProgress, type OnboardingFacts } from "./onboarding";
import { loginBlockedMessage, statusHasAccess } from "./dealer-status";

const blank: OnboardingFacts = { about: "", hours: [], website: "", publicEmail: "", logoUrl: "", phone: "", street: "", postalCode: "T2P 1J9", leadEmail: "", leadCc: [], staff: 0, listings: 0, published: 0, state: {} };

test("a new dealer starts at 0% with profile as the next step", () => {
  const p = onboardingProgress(blank);
  assert.equal(p.percent, 0);
  assert.equal(p.next?.id, "profile");
  assert.equal(p.complete, false);
});

test("steps complete from real data, and skipping staff counts", () => {
  const full: OnboardingFacts = {
    ...blank,
    about: "Family-run sled and side-by-side dealer since 1988, Calgary.",
    hours: [{ open: "09:00", close: "17:00" }, null],
    website: "https://example.ca",
    logoUrl: "https://x/logo.png",
    phone: "403-555-0100",
    street: "1 Main St",
    leadEmail: "sales@example.ca",
    listings: 3,
    published: 1,
    state: { showroomReviewedAt: "2027-01-01", skipped: ["staff"], leadTestedAt: "2027-01-01" },
  };
  const p = onboardingProgress(full);
  assert.equal(p.percent, 100);
  assert.ok(p.complete);
  assert.equal(onboardingProgress({ ...full, published: 0 }).next?.id, "publish");
  assert.equal(onboardingProgress({ ...full, state: { showroomReviewedAt: "x", leadTestedAt: "x" } }).next?.id, "staff");
  // Choosing recipients isn't enough: a test lead has to go out.
  assert.equal(onboardingProgress({ ...full, state: { ...full.state, leadTestedAt: undefined } }).next?.id, "notifications");
});

test("completion times are recorded once per step", () => {
  const now = new Date("2027-01-02T00:00:00Z");
  const first = newlyDone({ ...blank, listings: 2 }, now);
  assert.deepEqual(first, { inventory: now.toISOString() });
  assert.equal(newlyDone({ ...blank, listings: 2, state: { done: first! } }, new Date()), null);
});

test("only approved, beta and active dealers get in", () => {
  for (const s of ["approved", "beta", "active"]) assert.ok(statusHasAccess(s) && loginBlockedMessage(s) === null);
  for (const s of ["invited", "pending", "inactive", "suspended"]) assert.ok(!statusHasAccess(s) && loginBlockedMessage(s));
  assert.match(loginBlockedMessage("suspended")!, /suspended/);
});

import { humanDuration, median, pct } from "./beta-metrics";
test("beta metric helpers", () => {
  assert.equal(median([]), null);
  assert.equal(median([5, 1, 3]), 3);
  assert.equal(median([1, 2, 3, 4]), 2.5);
  assert.equal(humanDuration(null), "–");
  assert.equal(humanDuration(20 * 60_000), "20 min");
  assert.equal(humanDuration(3 * 3_600_000), "3 h");
  assert.equal(humanDuration(72 * 3_600_000), "3 d");
  assert.equal(pct(1, 3), "33%");
  assert.equal(pct(0, 0), "–");
});

import { readInterest } from "./interest";
test("pricing-interest form validates server-side and refuses card numbers", () => {
  const base: Record<string, string> = { kind: "pricing", business: "North Sleds", name: "Pat", email: "Pat@North.ca", phone: "", province: "ab", units: "40", dms: "", message: "" };
  const get = (o: Record<string, string>) => (k: string) => o[k] ?? "";
  const ok = readInterest(get(base));
  assert.ok(!("error" in ok) && ok.email === "pat@north.ca" && ok.province === "AB");
  assert.ok("error" in readInterest(get({ ...base, kind: "subscribe" })));
  assert.ok("error" in readInterest(get({ ...base, email: "nope" })));
  assert.ok("error" in readInterest(get({ ...base, province: "ZZ" })));
  assert.match((readInterest(get({ ...base, message: "card 4111 1111 1111 1111" })) as { error: string }).error, /payment/);
});

import { DEFAULT_DISCLAIMERS, mergeDisclaimers } from "./disclaimers";
test("disclaimers fall back to defaults for blank or missing entries", () => {
  assert.deepEqual(mergeDisclaimers(null), DEFAULT_DISCLAIMERS);
  const m = mergeDisclaimers({ price: "  Call for price.  ", financing: "", bogus: "x" });
  assert.equal(m.price, "Call for price.");
  assert.equal(m.financing, DEFAULT_DISCLAIMERS.financing);
  assert.ok(!("bogus" in m));
});

import { canSeeRequest, defaultCategory, priorityRank, readSupport } from "./support";
test("feedback: privacy, categories and validation", () => {
  const r = { dealerId: "d1", actor: "sam@a.ca" };
  assert.ok(canSeeRequest(r, { dealerId: "d1", email: "SAM@a.ca", seesAll: false }));
  assert.ok(canSeeRequest(r, { dealerId: "d1", email: "owner@a.ca", seesAll: true }));
  assert.ok(!canSeeRequest(r, { dealerId: "d1", email: "kim@a.ca", seesAll: false }));
  assert.ok(!canSeeRequest(r, { dealerId: "d2", email: "sam@a.ca", seesAll: true }));
  assert.equal(defaultCategory("bug"), "bug");
  assert.equal(defaultCategory("call"), "question");
  assert.ok(priorityRank("urgent") < priorityRank("low"));
  const get = (o: Record<string, string>) => (k: string) => o[k] ?? "";
  assert.ok("error" in readSupport(get({ kind: "nope", message: "hello there" })));
  assert.ok("error" in readSupport(get({ kind: "call", message: "" })));
  const ok = readSupport(get({ kind: "bug", message: "Import hangs", page: "https://evil.test", feature: "  CSV   upload " }));
  assert.ok(!("error" in ok) && ok.page === "" && ok.feature === "CSV upload" && ok.category === "bug");
});

test("a delivered real lead email also proves lead emails work", () => {
  const f = { about: "", hours: null, website: "", publicEmail: "", logoUrl: "", phone: "", street: "", postalCode: "", leadEmail: "", leadCc: [], staff: 0, listings: 0, published: 0, state: {} };
  const step = (x: typeof f & { leadEmailed?: boolean }) => onboardingProgress(x).steps.find((s) => s.id === "notifications")!.done;
  assert.equal(step(f), false);
  assert.equal(step({ ...f, leadEmailed: true }), true);
  assert.equal(step({ ...f, state: { leadTestedAt: "2027-01-01" } }), true);
});
