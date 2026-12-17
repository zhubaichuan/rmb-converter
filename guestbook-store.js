const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { isIP } = require("node:net");

const maxStorageBytes = 100 * 1024 * 1024;
const maxEntries = 1000;
const maxNameLength = 40;
const maxMessageLength = 2000;

function createGuestbookStore(filePath, options = {}) {
  const storageLimit = options.maxStorageBytes ?? maxStorageBytes;
  const entryLimit = options.maxEntries ?? maxEntries;
  let writeQueue = Promise.resolve();

  async function readMessages() {
    let content;
    try {
      content = await fs.readFile(filePath, "utf8");
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }

    const messages = JSON.parse(content);
    if (
      !Array.isArray(messages) ||
      messages.some((message) =>
        !message ||
        typeof message.id !== "string" ||
        typeof message.name !== "string" ||
        typeof message.text !== "string" ||
        typeof message.createdAt !== "string" ||
        (message.sourceIp !== undefined && typeof message.sourceIp !== "string")
      )
    ) {
      throw new Error("留言数据文件格式无效");
    }
    return messages;
  }

  async function saveMessages(messages) {
    const directory = path.dirname(filePath);
    const temporaryPath = `${filePath}.${process.pid}.${randomUUID()}.tmp`;
    await fs.mkdir(directory, { recursive: true, mode: 0o700 });
    try {
      await fs.writeFile(temporaryPath, JSON.stringify(messages), { encoding: "utf8", mode: 0o600 });
      await fs.rename(temporaryPath, filePath);
    } catch (error) {
      await fs.rm(temporaryPath, { force: true });
      throw error;
    }
  }

  function serialize(operation) {
    const pending = writeQueue.then(operation);
    writeQueue = pending.catch(() => {});
    return pending;
  }

  return {
    async list() {
      await writeQueue;
      const messages = await readMessages();
      const storageBytes = Buffer.byteLength(JSON.stringify(messages));
      return { messages, storageBytes, maxStorageBytes: storageLimit, maxEntries: entryLimit };
    },

    add({ name, text, sourceIp }) {
      return serialize(async () => {
        if (typeof name !== "string" || typeof text !== "string") {
          throw new TypeError("请填写留言内容");
        }
        if (typeof sourceIp !== "string" || isIP(sourceIp) === 0) {
          throw new TypeError("无法识别留言来源 IP");
        }

        const normalizedName = name.trim() || "访客";
        const normalizedText = text.trim();
        if (!normalizedText) throw new TypeError("留言内容不能为空");
        if (Array.from(normalizedName).length > maxNameLength) {
          throw new RangeError(`昵称不能超过 ${maxNameLength} 个字`);
        }
        if (Array.from(normalizedText).length > maxMessageLength) {
          throw new RangeError(`留言不能超过 ${maxMessageLength} 个字`);
        }

        const messages = await readMessages();
        messages.push({
          id: randomUUID(),
          name: normalizedName,
          text: normalizedText,
          sourceIp: sourceIp.startsWith("::ffff:") ? sourceIp.slice(7) : sourceIp,
          createdAt: new Date().toISOString(),
        });

        let storageBytes = Buffer.byteLength(JSON.stringify(messages));
        let removedCount = 0;
        while (messages.length > entryLimit || storageBytes > storageLimit) {
          messages.shift();
          removedCount += 1;
          storageBytes = Buffer.byteLength(JSON.stringify(messages));
        }

        await saveMessages(messages);
        return { storageBytes, removedCount, maxStorageBytes: storageLimit, maxEntries: entryLimit };
      });
    },

    remove(id) {
      return serialize(async () => {
        if (typeof id !== "string") throw new TypeError("留言编号无效");
        const messages = await readMessages();
        const index = messages.findIndex((message) => message.id === id);
        if (index === -1) return false;
        messages.splice(index, 1);
        await saveMessages(messages);
        return true;
      });
    },
  };
}

module.exports = {
  createGuestbookStore,
  maxEntries,
  maxMessageLength,
  maxNameLength,
  maxStorageBytes,
};
