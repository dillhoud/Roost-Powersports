import { test } from "node:test";
import assert from "node:assert/strict";
import { betaStage, inviteState, type StageInput } from "./beta-stage";

const now = new Date("2027-02-01T00:00:00Z");
const base: StageInput = { status: "beta", registered: true, inviteOpened: true, profileDone: false, setupComplete: false, listings: 0, everPublished: 0, live: 0, lastSeenAt: new Date("2027-01-31"), now };

test("beta stages follow real progress", () => {
  assert.equal(betaStage({ ...base, status: "invited", registered: false, inviteOpened: false }), "invited");
  assert.equal(betaStage({ ...base, status: "invited", registered: false }), "opened");
  assert.equal(betaStage(base), "profile_incomplete");
  assert.equal(betaStage({ ...base, profileDone: true }), "registered");
  assert.equal(betaStage({ ...base, listings: 4 }), "inventory_uploaded");
  assert.equal(betaStage({ ...base, listings: 4, everPublished: 1, live: 1 }), "first_published");
  assert.equal(betaStage({ ...base, listings: 4, everPublished: 1, live: 1, setupComplete: true }), "active");
  assert.equal(betaStage({ ...base, listings: 4, everPublished: 2, live: 0, setupComplete: true }), "first_published");
});

test("inactive and rejected override progress", () => {
  assert.equal(betaStage({ ...base, status: "suspended", everPublished: 3, live: 3, setupComplete: true }), "inactive");
  assert.equal(betaStage({ ...base, status: "rejected" }), "rejected");
  assert.equal(betaStage({ ...base, lastSeenAt: new Date("2026-12-01") }), "inactive");
  assert.equal(betaStage({ ...base, lastSeenAt: null }), "inactive");
});

test("invitation states", () => {
  const t = { usedAt: null, openedAt: null, supersededAt: null, expiresAt: new Date("2027-02-05") };
  assert.equal(inviteState(null, now), "none");
  assert.equal(inviteState(t, now), "pending");
  assert.equal(inviteState({ ...t, openedAt: now }, now), "opened");
  assert.equal(inviteState({ ...t, expiresAt: new Date("2027-01-30") }, now), "expired");
  assert.equal(inviteState({ ...t, supersededAt: now }, now), "replaced");
  assert.equal(inviteState({ ...t, usedAt: now, expiresAt: new Date("2027-01-01") }, now), "accepted");
});

import { inAudience, inSegment, type BetaRow } from "./beta-stage";
const row: BetaRow = { id: "a", status: "beta", hasAccess: true, registeredAt: new Date("2027-01-20"), listings: 0, everPublished: 0, live: 0, leads7: 0, leads30: 0, failedImports30: 0, setupComplete: false, stage: "registered" };

test("dashboard segments", () => {
  assert.ok(inSegment(row, "incomplete") && inSegment(row, "unpublished") && !inSegment(row, "no_leads"));
  assert.ok(inSegment({ ...row, live: 3, listings: 3, everPublished: 3 }, "no_leads"));
  assert.ok(!inSegment({ ...row, live: 3, leads30: 1 }, "no_leads"));
  assert.ok(inSegment({ ...row, leads7: 2 }, "recent_leads"));
  assert.ok(inSegment({ ...row, failedImports30: 1 }, "import_failures"));
  assert.ok(inSegment({ ...row, hasAccess: false, registeredAt: null, stage: "opened" }, "invited"));
  assert.ok(!inSegment({ ...row, hasAccess: false, registeredAt: null, stage: "invited" }, "incomplete"));
});

test("announcement audiences only reach dealers with access", () => {
  const none = new Set<string>();
  assert.ok(inAudience(row, "all", none, now));
  assert.ok(!inAudience({ ...row, hasAccess: false }, "all", none, now));
  assert.ok(!inAudience({ ...row, hasAccess: false }, "selected", new Set(["a"]), now));
  assert.ok(inAudience(row, "new", none, now));
  assert.ok(!inAudience({ ...row, registeredAt: new Date("2026-11-01") }, "new", none, now));
  assert.ok(!inAudience(row, "inventory", none, now) && inAudience({ ...row, listings: 1 }, "inventory", none, now));
  assert.ok(inAudience(row, "unpublished", none, now) && !inAudience({ ...row, everPublished: 1 }, "unpublished", none, now));
  assert.ok(inAudience(row, "selected", new Set(["a"]), now) && !inAudience(row, "selected", none, now));
});

import { readAnnouncement } from "./announcements";
test("announcement checks", () => {
  const read = (o: Record<string, string>, dealers: string[] = []) =>
    readAnnouncement((k) => ({ title: "Photo upload fixed", body: "Uploads from iPhones work again.", audience: "all", channel: "both", key: "abcdef123456", ...o })[k] ?? "", () => dealers);
  assert.ok(!("error" in read({})));
  assert.ok("error" in read({ link: "javascript:alert(1)" }));
  assert.ok("error" in read({ link: "http://x.ca" }));
  assert.ok("error" in read({ link: "//evil.test" }));
  assert.ok(!("error" in read({ link: "/dealer/upload" })) && !("error" in read({ link: "https://roost.ca/help" })));
  assert.ok("error" in read({ audience: "everyone" }));
  assert.ok("error" in read({ audience: "selected" }));
  assert.ok(!("error" in read({ audience: "selected" }, ["d1"])));
  assert.ok("error" in read({ key: "" }));
  const ok = read({ showDays: "999" });
  assert.ok(!("error" in ok) && ok.showDays === 60);
});
