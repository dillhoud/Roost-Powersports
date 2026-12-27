import { test } from "node:test";
import assert from "node:assert/strict";
import { imageFileProblem, safeUploadPath, uploadErrorMessage } from "./upload-check";

test("photo files: type and size are checked", () => {
  assert.equal(imageFileProblem({ name: "a.jpg", type: "image/jpeg", size: 2e6 }), null);
  assert.equal(imageFileProblem({ name: "IMG_1.HEIC", type: "", size: 3e6 }), null);
  assert.match(imageFileProblem({ name: "inv.pdf", type: "application/pdf", size: 1e5 })!, /isn't a photo/);
  assert.match(imageFileProblem({ name: "x.svg", type: "image/svg+xml", size: 1e3 })!, /isn't a photo/);
  assert.match(imageFileProblem({ name: "big.jpg", type: "image/jpeg", size: 40e6 })!, /limit is 15 MB/);
  assert.match(imageFileProblem({ name: "e.jpg", type: "image/jpeg", size: 0 })!, /empty/);
});

test("upload paths must be the dealer's own folder and an image name", () => {
  assert.equal(safeUploadPath("listings/d1/IMG-1.jpg", "d1"), "listing");
  assert.equal(safeUploadPath("logos/d1/logo.png", "d1"), "logo");
  assert.equal(safeUploadPath("listings/d2/IMG-1.jpg", "d1"), null);
  assert.equal(safeUploadPath("listings/d1/../d2/x.jpg", "d1"), null);
  assert.equal(safeUploadPath("listings/d1/page.html", "d1"), null);
  assert.equal(safeUploadPath("listings/d1/sub/x.jpg", "d1"), null);
});

test("upload errors are never shown raw", () => {
  assert.match(uploadErrorMessage(new Error("Failed to retrieve the client token: 401")), /login expired/);
  assert.match(uploadErrorMessage(new Error("ECONNRESET socket hang up at 0x1f")), /didn't go through/);
});

import { csvFileProblem } from "./upload-check";
test("CSV uploads: Excel, PDF and binary files are refused with a fix", () => {
  const t = (s: string) => new TextEncoder().encode(s);
  assert.equal(csvFileProblem("inv.csv", t("Stock,Year\n1,2024")), null);
  assert.match(csvFileProblem("inv.xlsx", new Uint8Array([0x50, 0x4b, 3, 4]))!, /Save As/);
  assert.match(csvFileProblem("renamed.csv", new Uint8Array([0x50, 0x4b, 3, 4]))!, /Excel/);
  assert.match(csvFileProblem("inv.pdf", t("%PDF-1.7"))!, /PDF/);
  assert.match(csvFileProblem("photo.csv", new Uint8Array([0xff, 0xd8, 0, 0x10]))!, /isn't text/);
  assert.match(csvFileProblem("inv.docx", t("abc"))!, /\.csv/);
});

import { screenshotType } from "./upload-check";
test("screenshots are identified by their bytes, not their name", () => {
  assert.equal(screenshotType(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10])), "image/png");
  assert.equal(screenshotType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), "image/jpeg");
  assert.equal(screenshotType(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 ")), "image/webp");
  assert.equal(screenshotType(new TextEncoder().encode("<svg onload=alert(1)>")), null);
  assert.equal(screenshotType(new TextEncoder().encode("%PDF-1.7")), null);
});
