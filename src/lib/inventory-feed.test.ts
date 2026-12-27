import { test } from "node:test";
import assert from "node:assert/strict";
import { applyMapping, cleanMapping, missingSoldGuard } from "./inventory-feed";
import { csvRecords } from "./csv";
import { parseListingInput } from "./listing-input";

test("a failed or partial file never marks inventory sold", () => {
  assert.deepEqual(missingSoldGuard({ received: 20, rowErrors: 0, live: 20, missing: 0 }), { ok: true });
  assert.deepEqual(missingSoldGuard({ received: 18, rowErrors: 0, live: 20, missing: 2 }), { ok: true });
  assert.equal(missingSoldGuard({ received: 18, rowErrors: 1, live: 20, missing: 2 }).ok, false);
  assert.equal(missingSoldGuard({ received: 0, rowErrors: 0, live: 20, missing: 20 }).ok, false);
  assert.equal(missingSoldGuard({ received: 5, rowErrors: 0, live: 20, missing: 15 }).ok, false);
  assert.equal(missingSoldGuard({ received: 10, rowErrors: 0, live: 20, missing: 10 }).ok, true);
});

test("a saved template maps the dealer's own column names", () => {
  const csv = "Unit No,Yr,Mfr,Model,Unit Type,Web Price,Notes\nA7,2022,Polaris,RZR XP 1000,UTV,19999,Nice\n";
  const { headers, records } = csvRecords(csv);
  // Without a template, "Unit No" isn't recognised.
  assert.equal(parseListingInput(records[0], { draft: true }).data?.stockNumber ?? "", "");
  const mapping = cleanMapping({ stockNumber: "Unit No", price: "Web Price", description: "", bogus: "x" });
  assert.deepEqual(mapping, { stockNumber: "Unit No", price: "Web Price" });
  const m = applyMapping(headers, records, mapping);
  const d = parseListingInput(m.records[0], { draft: true }).data!;
  assert.equal(d.stockNumber, "A7");
  assert.equal(d.price, 19999);
  assert.equal(d.year, 2022);
  assert.ok(m.headers.includes("stocknumber"));
  assert.deepEqual(m.missing, []);
  assert.deepEqual(applyMapping(headers, records, { vin: "Serial Code" }).missing, ["Serial Code"]);
});

test("a mapped column wins over a column with the field's usual name", () => {
  const { headers, records } = csvRecords("Stock,Our Stock,Year,Make,Model,Type\nOLD,NEW1,2021,Ski-Doo,MXZ,Snowmobile\n");
  const m = applyMapping(headers, records, { stockNumber: "Our Stock" });
  assert.equal(parseListingInput(m.records[0], { draft: true }).data?.stockNumber, "NEW1");
});
