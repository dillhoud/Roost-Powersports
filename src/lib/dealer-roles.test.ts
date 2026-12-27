import { test } from "node:test";
import assert from "node:assert/strict";
import { ROLES, assignableRoles, can, canManage, type Role } from "./dealer-roles";

test("each role gets exactly what the spec allows", () => {
  const who = (p: Parameters<typeof can>[1]) => ROLES.map((r) => r.id).filter((r) => can(r, p));
  assert.deepEqual(who("edit_listings"), ["owner", "manager", "inventory"]);
  assert.deepEqual(who("manage_staff"), ["owner", "manager"]);
  assert.deepEqual(who("business"), ["owner"]);
  assert.ok(!can("read_only", "edit_listings"));
  assert.ok(!can("read_only", "manage_leads"));
  assert.ok(can("read_only", "view_leads"));
  assert.ok(!can("inventory", "view_leads"));
  assert.ok(!can("salesperson", "edit_listings"));
});

test("staff can only hand out and manage roles below their own; nobody makes another owner", () => {
  for (const r of ROLES.map((x) => x.id) as Role[]) assert.ok(!assignableRoles(r).includes("owner"));
  assert.ok(canManage("owner", "manager"));
  assert.ok(!canManage("manager", "manager"));
  assert.ok(canManage("manager", "salesperson"));
  for (const r of ["salesperson", "inventory", "read_only"] as Role[]) assert.deepEqual(assignableRoles(r), []);
});
