const { isIP } = require("node:net");

function normalizeIp(address) {
  if (typeof address !== "string") return null;
  const value = address.trim();
  if (isIP(value) === 4 || isIP(value) === 6) {
    return value.startsWith("::ffff:") ? value.slice(7) : value;
  }
  return null;
}

function isLoopback(address) {
  const normalized = normalizeIp(address);
  if (!normalized) return false;
  if (normalized === "::1") return true;
  return normalized.startsWith("127.");
}

function getClientIp(request, options = {}) {
  const peerIp = normalizeIp(request.socket?.remoteAddress);
  if (!peerIp) return null;
  if (!options.trustLocalProxy || !isLoopback(peerIp)) return peerIp;

  const forwardedIp = normalizeIp(request.headers?.["x-real-ip"]);
  return forwardedIp || peerIp;
}

module.exports = { getClientIp, isLoopback, normalizeIp };
