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
    state: { showroomReviewedAt: "2027-01-01", skipped: ["staff"] },
  };
  const p = onboardingProgress(full);
  assert.equal(p.percent, 100);
  assert.ok(p.complete);
  assert.equal(onboardingProgress({ ...full, published: 0 }).next?.id, "publish");
  assert.equal(onboardingProgress({ ...full, state: { showroomReviewedAt: "x" } }).next?.id, "staff");
  // Lead emails go to the login email once the dealer confirms that's fine.
  assert.equal(onboardingProgress({ ...full, leadEmail: "", state: { ...full.state, leadsConfirmedAt: "x" } }).complete, true);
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
