const test = require("node:test");
const assert = require("node:assert/strict");
const { createAdminAuth, minimumPasswordLength } = require("../admin-auth.js");

const password = "a-secure-test-password";

test("requires a sufficiently long password to enable admin login", () => {
  assert.equal(createAdminAuth({ password: "short" }).enabled, false);
  assert.equal(createAdminAuth({ password: "x".repeat(minimumPasswordLength) }).enabled, true);
});

test("authenticates the configured password and rate-limits repeated failures", () => {
  const auth = createAdminAuth({ password });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    assert.deepEqual(auth.verifyPassword("incorrect", "192.0.2.10"), {
      authenticated: false,
      locked: false,
    });
  }
  assert.deepEqual(auth.verifyPassword("incorrect", "192.0.2.10"), {
    authenticated: false,
    locked: true,
  });
  assert.deepEqual(auth.verifyPassword(password, "192.0.2.10"), {
    authenticated: false,
    locked: true,
  });
  assert.deepEqual(auth.verifyPassword(password, "192.0.2.11"), {
    authenticated: true,
    locked: false,
  });
});

test("issues an HttpOnly same-site session cookie and revokes it on logout", () => {
  const auth = createAdminAuth({ password, secureCookies: true });
  const login = auth.verifyPassword(password, "192.0.2.12");
  assert.equal(login.authenticated, true);

  const cookie = auth.createSessionCookie();
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /SameSite=Strict/);
  assert.match(cookie, /Secure/);
  const header = cookie.split(";")[0];
  assert.equal(auth.isAuthorized(header), true);
  assert.match(auth.clearSession(header), /Max-Age=0/);
  assert.equal(auth.isAuthorized(header), false);
});
