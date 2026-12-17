const { createHash, randomBytes, timingSafeEqual } = require("node:crypto");

const cookieName = "rmb_admin_session";
const minimumPasswordLength = 16;
const defaultSessionTtlMs = 12 * 60 * 60 * 1000;
const maxFailedLoginAttempts = 5;
const failedLoginWindowMs = 15 * 60 * 1000;

function digest(value) {
  return createHash("sha256").update(value).digest();
}

function createAdminAuth(options = {}) {
  const password = options.password;
  const enabled =
    typeof password === "string" &&
    Array.from(password).length >= minimumPasswordLength;
  const passwordDigest = enabled ? digest(password) : null;
  const sessionTtlMs = options.sessionTtlMs ?? defaultSessionTtlMs;
  const secureCookies = options.secureCookies ?? false;
  const sessions = new Map();
  const failedLogins = new Map();

  function parseSession(cookieHeader = "") {
    for (const part of cookieHeader.split(";")) {
      const separator = part.indexOf("=");
      if (separator < 0) continue;
      if (part.slice(0, separator).trim() === cookieName) {
        return part.slice(separator + 1).trim();
      }
    }
    return null;
  }

  function sessionCookie(token, maxAge) {
    const cookieParts = [
      `${cookieName}=${token}`,
      "Path=/api/admin",
      "HttpOnly",
      "SameSite=Strict",
      `Max-Age=${maxAge}`,
    ];
    if (secureCookies) cookieParts.push("Secure");
    return cookieParts.join("; ");
  }

  return {
    enabled,
    verifyPassword(candidate, clientKey = "unknown") {
      if (!enabled || typeof candidate !== "string") {
        return { authenticated: false, locked: false };
      }

      const now = Date.now();
      const attempts = failedLogins.get(clientKey);
      if (attempts && attempts.lockedUntil > now) {
        return { authenticated: false, locked: true };
      }

      if (timingSafeEqual(passwordDigest, digest(candidate))) {
        failedLogins.delete(clientKey);
        return { authenticated: true, locked: false };
      }

      const current = attempts && attempts.windowEndsAt > now
        ? attempts
        : { count: 0, windowEndsAt: now + failedLoginWindowMs, lockedUntil: 0 };
      current.count += 1;
      if (current.count >= maxFailedLoginAttempts) {
        current.lockedUntil = current.windowEndsAt;
      }
      failedLogins.set(clientKey, current);
      if (failedLogins.size > 10000) {
        for (const [key, state] of failedLogins) {
          if (state.windowEndsAt <= now) failedLogins.delete(key);
        }
        while (failedLogins.size > 10000) {
          failedLogins.delete(failedLogins.keys().next().value);
        }
      }
      return { authenticated: false, locked: current.lockedUntil > now };
    },
    createSessionCookie() {
      const token = randomBytes(32).toString("base64url");
      sessions.set(token, Date.now() + sessionTtlMs);
      for (const [session, expiresAt] of sessions) {
        if (expiresAt <= Date.now()) sessions.delete(session);
      }
      return sessionCookie(token, Math.floor(sessionTtlMs / 1000));
    },
    isAuthorized(cookieHeader) {
      const token = parseSession(cookieHeader);
      if (!token) return false;
      const expiresAt = sessions.get(token);
      if (!expiresAt) return false;
      if (expiresAt <= Date.now()) {
        sessions.delete(token);
        return false;
      }
      return true;
    },
    clearSession(cookieHeader) {
      const token = parseSession(cookieHeader);
      if (token) sessions.delete(token);
      return sessionCookie("", 0);
    },
  };
}

module.exports = { createAdminAuth, minimumPasswordLength };
