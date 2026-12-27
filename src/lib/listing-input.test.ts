import assert from "node:assert/strict";
import { test } from "node:test";
import { csvRecords, parseCsv } from "./csv";
import { parseListingInput, TEMPLATE_COLUMNS } from "./listing-input";

test("parses quoted CSV with commas, quotes and newlines", () => {
  const rows = parseCsv('a,b,c\r\n"x, y","say ""hi""","line1\nline2"\n\n1,,3\n');
  assert.deepEqual(rows, [
    ["a", "b", "c"],
    ["x, y", 'say "hi"', "line1\nline2"],
    ["1", "", "3"],
  ]);
});

test("the upload template's example row is valid", () => {
  const csv = `${TEMPLATE_COLUMNS.map((c) => c[0]).join(",")}\n${TEMPLATE_COLUMNS.map((c) => `"${c[1]}"`).join(",")}`;
  const { records } = csvRecords(csv);
  const { data, errors } = parseListingInput(records[0]);
  assert.deepEqual(errors, []);
  assert.equal(data?.modelSlug, "polaris-rzr-xp-1000");
  assert.equal(data?.category, "sxs");
  assert.equal(data?.usage, 210);
  assert.equal(data?.stockNumber, "U1042");
  assert.deepEqual(data?.features, ["Power steering", "Premium audio"]);
  assert.deepEqual(data?.accessories, ["Roof", "Half windshield"]);
  assert.deepEqual(data?.modifications, ["4500 lb winch", "LED light bar"]);
  assert.equal(data?.photos.length, 2);
  assert.equal(data?.serviceRecords, "full");
  assert.match(data?.serviceNotes ?? "", /new belt/);
  assert.equal(data?.price, 21999);
  assert.equal(data?.salePrice, 20999);
  assert.equal(data?.tradeIns, true);
  assert.deepEqual(data?.specs, { seating: "2", engineCc: 999, drivetrain: "4WD", doors: "Half doors" });
});

test("drafts may leave the price blank; sale price must be below price; demo condition", () => {
  const rec = { stock: "D1", type: "ATV", year: "2025", make: "Can-Am", model: "Outlander 700", condition: "Demo" };
  assert.ok(parseListingInput(rec).errors.some((e) => e.startsWith("Price")));
  const draft = parseListingInput(rec, { draft: true });
  assert.deepEqual(draft.errors, []);
  assert.equal(draft.data?.price, 0);
  assert.equal(draft.data?.condition, "demo");
  assert.ok(parseListingInput({ ...rec, price: "9000", saleprice: "9500" }).errors.some((e) => e.startsWith("Sale price")));
});

test("accepts common dealer-export column names and formats", () => {
  const { records } = csvRecords('Stock No,Unit Type,Model Year,Brand,Model Name,New/Used,Internet Price,Odometer,Image URLs\nS9,Snowmobile,2024,SKIDOO,Summit X 850 E-TEC,New,"$18,999",12 km,https://a.com/1.jpg;https://a.com/2.jpg');
  const { data, errors } = parseListingInput(records[0]);
  assert.deepEqual(errors, []);
  assert.equal(data?.make, "Ski-Doo");
  assert.equal(data?.condition, "new");
  assert.equal(data?.grade, "New");
  assert.equal(data?.owners, 0);
  assert.equal(data?.price, 18999);
  assert.equal(data?.usage, 12);
  assert.equal(data?.photos.length, 2);
});

test("units outside the catalog are fine but need a type", () => {
  const ok = parseListingInput({ type: "motorcycle", year: "2023", make: "Triumph", model: "Tiger 900", price: "16500" });
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.data?.modelSlug, null);
  const bad = parseListingInput({ year: "2023", make: "Triumph", model: "Tiger 900", price: "16500" });
  assert.match(bad.errors.join(" "), /Type must be/);
});

test("reports every problem in one go", () => {
  const { data, errors } = parseListingInput({ type: "atv", year: "1850", price: "abc", vin: "IOQ" });
  assert.equal(data, undefined);
  assert.ok(errors.length >= 4, errors.join(" | "));
});

test("an explicit catalog choice overrides matching; 'none' unlinks", () => {
  const base = { type: "sxs", year: "2022", make: "Polaris", model: "RZR XP 1000", price: "20000" };
  assert.equal(parseListingInput({ ...base, modelslug: "none" }).data?.modelSlug, null);
  assert.equal(parseListingInput({ ...base, modelslug: "polaris-rzr-pro-r" }).data?.modelSlug, "polaris-rzr-pro-r");
});
