const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createIpBlacklist, parseIPv4Cidr, parseSpamhausList } = require("../ip-blacklist.js");

async function createTemporaryCache(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "ip-blacklist-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return path.join(directory, "spamhaus-drop.json");
}

test("parses Spamhaus CIDR entries and matches addresses in blocked ranges", () => {
  const ranges = parseSpamhausList("; Spamhaus DROP\n192.0.2.0/24 ; example range\n198.51.100.0/25");
  assert.equal(ranges.length, 2);
  assert.equal(parseIPv4Cidr("192.0.2.1/24").cidr, "192.0.2.1/24");
});

test("rejects malformed or dangerously broad blacklist ranges", () => {
  assert.throws(() => parseIPv4Cidr("not-an-ip/24"), /无效/);
  assert.throws(() => parseIPv4Cidr("0.0.0.0/0"), /过宽/);
  assert.throws(() => parseSpamhausList("; empty list"), /未包含有效网段/);
});

test("refreshes the public list and blocks matching IPv4 clients", async (t) => {
  const cachePath = await createTemporaryCache(t);
  const blacklist = createIpBlacklist({
    cachePath,
    fetchImpl: async () => new Response("203.0.113.0/24 ; test\n"),
    logger: { info() {}, warn() {} },
  });
  t.after(() => blacklist.stop());

  await blacklist.initialize();
  assert.equal(await blacklist.isBlocked("203.0.113.42"), true);
  assert.equal(await blacklist.isBlocked("198.51.100.42"), false);
  assert.equal(await blacklist.isBlocked("2001:db8::1"), false);
});

test("continues using the last cached list when refresh fails", async (t) => {
  const cachePath = await createTemporaryCache(t);
  await fs.writeFile(cachePath, JSON.stringify({
    fetchedAt: "2020-01-01T00:00:00.000Z",
    ranges: ["198.51.100.0/24"],
  }));
  const blacklist = createIpBlacklist({
    cachePath,
    fetchImpl: async () => { throw new Error("offline"); },
    logger: { info() {}, warn() {} },
  });
  t.after(() => blacklist.stop());

  await blacklist.initialize();
  assert.equal(await blacklist.isBlocked("198.51.100.23"), true);
  assert.equal(await blacklist.isBlocked("203.0.113.23"), false);
});
