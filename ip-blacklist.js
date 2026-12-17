const fs = require("node:fs/promises");
const path = require("node:path");
const { isIP } = require("node:net");
const { randomUUID } = require("node:crypto");

const spamhausDropUrl = "https://www.spamhaus.org/drop/drop.txt";
const refreshIntervalMs = 6 * 60 * 60 * 1000;
const maxListBytes = 2 * 1024 * 1024;
const minimumPrefixLength = 8;

function normalizeIPv4(address) {
  const normalized = address.startsWith("::ffff:") ? address.slice(7) : address;
  if (isIP(normalized) !== 4) return null;
  return normalized.split(".").reduce((value, part) => (value << 8n) | BigInt(part), 0n);
}

function parseIPv4Cidr(value) {
  const match = /^(\d{1,3}(?:\.\d{1,3}){3})\/(\d{1,2})$/.exec(value);
  if (!match) throw new TypeError(`无效的黑名单网段：${value}`);

  const address = normalizeIPv4(match[1]);
  const prefixLength = Number(match[2]);
  if (address === null || prefixLength < minimumPrefixLength || prefixLength > 32) {
    throw new TypeError(`无效或过宽的黑名单网段：${value}`);
  }

  const hostBits = 32n - BigInt(prefixLength);
  const network = (address >> hostBits) << hostBits;
  return { cidr: `${match[1]}/${prefixLength}`, network, hostBits };
}

function parseSpamhausList(content) {
  if (typeof content !== "string" || Buffer.byteLength(content) > maxListBytes) {
    throw new RangeError("Spamhaus 黑名单文件大小无效");
  }

  const ranges = new Map();
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.split(";", 1)[0].trim();
    if (!line || line.startsWith("#")) continue;
    const range = parseIPv4Cidr(line);
    ranges.set(range.cidr, range);
  }

  if (ranges.size === 0) throw new TypeError("Spamhaus 黑名单未包含有效网段");
  return [...ranges.values()];
}

function createIpBlacklist(options = {}) {
  const cachePath = options.cachePath || path.join(__dirname, "data", "spamhaus-drop.json");
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const refreshEvery = options.refreshIntervalMs ?? refreshIntervalMs;
  const logger = options.logger || console;
  let ranges = [];
  let initialized = false;
  let startPromise;
  let refreshPromise;
  let refreshTimer;

  async function saveCache(nextRanges, fetchedAt) {
    const temporaryPath = `${cachePath}.${process.pid}.${randomUUID()}.tmp`;
    await fs.mkdir(path.dirname(cachePath), { recursive: true, mode: 0o700 });
    try {
      await fs.writeFile(
        temporaryPath,
        JSON.stringify({ fetchedAt: fetchedAt.toISOString(), ranges: nextRanges.map((range) => range.cidr) }),
        { encoding: "utf8", mode: 0o600 },
      );
      await fs.rename(temporaryPath, cachePath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true });
      throw error;
    }
  }

  async function loadCache() {
    let content;
    try {
      content = await fs.readFile(cachePath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return null;
      throw error;
    }

    const cache = JSON.parse(content);
    if (
      !cache ||
      typeof cache.fetchedAt !== "string" ||
      !Number.isFinite(Date.parse(cache.fetchedAt)) ||
      !Array.isArray(cache.ranges) ||
      cache.ranges.length === 0
    ) {
      throw new TypeError("Spamhaus 黑名单缓存格式无效");
    }
    return {
      fetchedAt: new Date(cache.fetchedAt),
      ranges: cache.ranges.map(parseIPv4Cidr),
    };
  }

  function refresh() {
    if (refreshPromise) return refreshPromise;
    refreshPromise = (async () => {
      const response = await fetchImpl(spamhausDropUrl, {
        headers: { Accept: "text/plain" },
        signal: AbortSignal.timeout(options.timeoutMs ?? 10000),
      });
      if (!response.ok) throw new Error(`Spamhaus 返回 HTTP ${response.status}`);
      const content = await response.text();
      const nextRanges = parseSpamhausList(content);
      const fetchedAt = new Date();
      await saveCache(nextRanges, fetchedAt);
      ranges = nextRanges;
      logger.info?.(`Spamhaus DROP 黑名单已更新：${ranges.length} 个 IPv4 网段`);
    })()
      .catch((error) => {
        logger.warn?.(`Spamhaus DROP 更新失败，继续使用已有缓存：${error.message}`);
      })
      .finally(() => {
        refreshPromise = undefined;
      });
    return refreshPromise;
  }

  async function initialize() {
    if (startPromise) return startPromise;
    startPromise = (async () => {
      try {
        const cache = await loadCache();
        if (cache) ranges = cache.ranges;
      } catch (error) {
        logger.warn?.(`无法读取 Spamhaus DROP 缓存：${error.message}`);
      }

      await refresh();
      initialized = true;
      refreshTimer = setInterval(() => {
        refresh();
      }, refreshEvery);
      refreshTimer.unref?.();
    })();
    return startPromise;
  }

  return {
    async isBlocked(address) {
      if (!initialized) await initialize();
      const ip = normalizeIPv4(address);
      if (ip === null) return false;
      return ranges.some(({ network, hostBits }) => (ip >> hostBits) === (network >> hostBits));
    },
    initialize,
    stop() {
      if (refreshTimer) clearInterval(refreshTimer);
    },
  };
}

module.exports = {
  createIpBlacklist,
  parseIPv4Cidr,
  parseSpamhausList,
  spamhausDropUrl,
};
