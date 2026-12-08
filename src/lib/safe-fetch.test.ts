import assert from "node:assert/strict";
import { test } from "node:test";
import { assertPublicUrl, isPrivateAddress, sniffImage } from "./safe-fetch";

test("private and internal addresses are blocked", () => {
  for (const ip of [
    "127.0.0.1",
    "10.1.2.3",
    "172.16.0.1",
    "172.31.255.255",
    "192.168.1.1",
    "169.254.169.254", // cloud metadata
    "100.64.0.1",
    "0.0.0.0",
    "224.0.0.1",
    "255.255.255.255",
    "::1",
    "::",
    "fd00::1",
    "fe80::1",
    "::ffff:127.0.0.1",
    "::ffff:10.0.0.1",
    "not-an-ip",
  ]) {
    assert.equal(isPrivateAddress(ip), true, ip);
  }
});

test("public addresses are allowed", () => {
  for (const ip of ["8.8.8.8", "1.1.1.1", "172.32.0.1", "192.169.0.1", "2606:4700:4700::1111", "::ffff:8.8.8.8"]) {
    assert.equal(isPrivateAddress(ip), false, ip);
  }
});

test("only public http(s) links on standard ports pass", async () => {
  await assert.rejects(assertPublicUrl("file:///etc/passwd"), /Only http/);
  await assert.rejects(assertPublicUrl("ftp://example.com/a.jpg"), /Only http/);
  await assert.rejects(assertPublicUrl("http://127.0.0.1/a.jpg"), /public internet/);
  await assert.rejects(assertPublicUrl("http://169.254.169.254/latest/meta-data/"), /public internet/);
  await assert.rejects(assertPublicUrl("http://[::1]/a.jpg"), /public internet/);
  await assert.rejects(assertPublicUrl("http://8.8.8.8:6379/"), /standard web ports/);
  await assert.rejects(assertPublicUrl("https://user:pw@8.8.8.8/a.jpg"), /passwords/);
  await assert.rejects(assertPublicUrl("not a url"), /valid link/);
  assert.equal((await assertPublicUrl("https://8.8.8.8/a.jpg")).hostname, "8.8.8.8");
});

test("image sniffing accepts rasters and rejects SVG/HTML", () => {
  const bytes = (...xs: (number | string)[]) => Uint8Array.from(xs.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));
  assert.equal(sniffImage(bytes(0xff, 0xd8, 0xff, 0xe0))?.type, "image/jpeg");
  assert.equal(sniffImage(bytes(0x89, "PNG", 0x0d, 0x0a))?.type, "image/png");
  assert.equal(sniffImage(bytes("RIFF", 0, 0, 0, 0, "WEBP"))?.type, "image/webp");
  assert.equal(sniffImage(bytes(0, 0, 0, 0x1c, "ftyp", "avif"))?.type, "image/avif");
  assert.equal(sniffImage(bytes("<svg xmlns=")), null);
  assert.equal(sniffImage(bytes("<!DOCTYPE html>")), null);
});
