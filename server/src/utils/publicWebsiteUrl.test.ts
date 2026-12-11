import test from "node:test";
import assert from "node:assert/strict";
import { validatePublicWebsiteUrl } from "./publicWebsiteUrl.js";

test("accepts a public HTTP URL when all resolved addresses are public", async () => {
  const url = await validatePublicWebsiteUrl(
    "https://example.com/path",
    async () => [{ address: "93.184.216.34", family: 4 }]
  );

  assert.equal(url.hostname, "example.com");
});

test("rejects localhost and literal IP targets", async () => {
  await assert.rejects(validatePublicWebsiteUrl("http://localhost"));
  await assert.rejects(validatePublicWebsiteUrl("http://127.0.0.1"));
  await assert.rejects(validatePublicWebsiteUrl("http://10.1.2.3"));
});

test("rejects hostnames resolving to private or mixed public/private addresses", async () => {
  await assert.rejects(
    validatePublicWebsiteUrl("https://example.com", async () => [
      { address: "93.184.216.34", family: 4 },
      { address: "192.168.1.10", family: 4 },
    ])
  );
});

test("rejects internal host suffixes and non-HTTP protocols", async () => {
  await assert.rejects(validatePublicWebsiteUrl("http://service.internal"));
  await assert.rejects(validatePublicWebsiteUrl("ftp://example.com"));
});
