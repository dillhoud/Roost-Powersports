import { test } from "node:test";
import assert from "node:assert/strict";
import { isEmail, parseLead } from "./lead-input";

const form = (o: Record<string, string>) => (k: string) => o[k] ?? null;
const ok = { name: "Sam", email: "Sam@Example.ca", consent: "on", t: "1000" };

test("valid enquiry", () => {
  const r = parseLead(form({ ...ok, wantsTradeIn: "on", tradeIn: "2018 RMK", bestTime: "Weekends" }), 10_000);
  assert.equal(r.error, undefined);
  assert.equal(r.data?.email, "sam@example.ca");
  assert.equal(r.data?.tradeIn, "2018 RMK");
  assert.equal(r.data?.bestTime, "Weekends");
  assert.equal(r.data?.preferredContact, "email");
});

test("spam, consent and contact checks", () => {
  assert.equal(parseLead(form({ ...ok, website: "x" }), 10_000).spam, true);
  assert.equal(parseLead(form({ ...ok, t: "9000" }), 10_000).spam, true); // 1 second to fill
  assert.match(parseLead(form({ ...ok, consent: "" }), 10_000).error ?? "", /tick the box/);
  assert.match(parseLead(form({ ...ok, preferredContact: "text" }), 10_000).error ?? "", /phone number/);
  assert.match(parseLead(form({ ...ok, message: "http://a.co http://b.co www.c.co" }), 10_000).error ?? "", /links/);
  assert.equal(isEmail("a@b"), false);
  assert.equal(isEmail("a@b..ca"), false);
  assert.equal(isEmail("first.last@shop.co.uk"), true);
});
