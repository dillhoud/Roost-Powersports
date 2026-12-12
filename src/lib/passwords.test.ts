import assert from "node:assert/strict";
import { test } from "node:test";
import { hashPassword, sessionSignature, signaturesMatch, tempPassword, verifyPassword } from "./passwords";

test("password hashing round-trips and rejects wrong passwords", async () => {
  const h = await hashPassword("correct horse battery");
  assert.ok(h.startsWith("scrypt$"));
  assert.equal(await verifyPassword("correct horse battery", h), true);
  assert.equal(await verifyPassword("wrong", h), false);
  assert.equal(await verifyPassword("x", null), false);
  assert.equal(await verifyPassword("x", "garbage"), false);
  assert.notEqual(await hashPassword("same"), await hashPassword("same"));
});

test("temporary passwords are readable", () => {
  assert.match(tempPassword(), /^[a-z]+-[0-9a-f]{4}-[a-z]+$/);
});

test("session signatures change when the password changes", async () => {
  const a = sessionSignature("k", "dealer1", 123, await hashPassword("one-password"));
  const b = sessionSignature("k", "dealer1", 123, await hashPassword("two-password"));
  assert.notEqual(a, b);
  assert.equal(signaturesMatch(a, a), true);
  assert.equal(signaturesMatch(a, b), false);
  assert.equal(signaturesMatch(a, "short"), false);
});
