import { test } from "node:test";
import assert from "node:assert/strict";
import { buyerConfirmation } from "./lead-confirm";

const base = { buyerName: "Sam Lee", title: "2024 Ski-Doo Summit X", price: "$18,999", stockNumber: "T-1", dealerName: "Peak Sleds", dealerPhone: "403-555-0100", dealerAddress: "100 Trail Rd, Calgary AB", via: "phone", bestTime: "Weekday mornings", message: "Is it still available?", listingUrl: "https://roost.ca/listings/abc" };

test("buyer confirmation names the unit, dealer, contact method and listing", () => {
  const m = buyerConfirmation(base);
  assert.match(m.subject, /2024 Ski-Doo Summit X.*Peak Sleds/);
  assert.match(m.text, /^Hi Sam,/);
  assert.match(m.text, /stock #T-1/);
  assert.match(m.text, /by phone, weekday mornings/);
  assert.match(m.text, /Is it still available\?/);
  assert.match(m.text, /https:\/\/roost\.ca\/listings\/abc/);
  assert.match(m.text, /403-555-0100/);
  assert.match(m.text, /don't add you to any mailing list/);
  assert.doesNotMatch(m.text, /\n{3,}/);
});

test("optional parts are left out cleanly", () => {
  const m = buyerConfirmation({ ...base, message: "", stockNumber: "", dealerPhone: "", buyerName: "  " });
  assert.match(m.text, /^Hi there,/);
  assert.doesNotMatch(m.text, /Your message|stock #|undefined|false/);
});
