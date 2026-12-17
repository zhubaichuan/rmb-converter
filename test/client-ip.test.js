const test = require("node:test");
const assert = require("node:assert/strict");
const { getClientIp, isLoopback, normalizeIp } = require("../client-ip.js");

function request(remoteAddress, headers = {}) {
  return { socket: { remoteAddress }, headers };
}

test("normalizes IPv4-mapped addresses and identifies loopback peers", () => {
  assert.equal(normalizeIp("::ffff:192.0.2.10"), "192.0.2.10");
  assert.equal(isLoopback("127.0.0.1"), true);
  assert.equal(isLoopback("::1"), true);
  assert.equal(isLoopback("192.0.2.1"), false);
});

test("uses X-Real-IP only when explicitly enabled and the peer is loopback", () => {
  const localProxyRequest = request("127.0.0.1", { "x-real-ip": "203.0.113.8" });
  assert.equal(getClientIp(localProxyRequest), "127.0.0.1");
  assert.equal(getClientIp(localProxyRequest, { trustLocalProxy: true }), "203.0.113.8");
  assert.equal(
    getClientIp(request("::ffff:127.0.0.1", { "x-real-ip": "2001:db8::8" }), { trustLocalProxy: true }),
    "2001:db8::8",
  );
});

test("ignores spoofed forwarded headers from remote peers and malformed values", () => {
  assert.equal(
    getClientIp(request("192.0.2.20", { "x-real-ip": "203.0.113.8" }), { trustLocalProxy: true }),
    "192.0.2.20",
  );
  assert.equal(
    getClientIp(request("127.0.0.1", { "x-real-ip": "203.0.113.8, 198.51.100.4" }), { trustLocalProxy: true }),
    "127.0.0.1",
  );
  assert.equal(getClientIp(request(undefined)), null);
});
