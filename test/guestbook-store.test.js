const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createGuestbookStore } = require("../guestbook-store.js");

async function createTemporaryStore(t, options) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "guestbook-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  return createGuestbookStore(path.join(directory, "messages.json"), options);
}

test("keeps the newest messages when the entry limit is reached", async (t) => {
  const store = await createTemporaryStore(t, { maxEntries: 2 });
  await store.add({ name: "甲", text: "第一条", sourceIp: "192.0.2.1" });
  await store.add({ name: "乙", text: "第二条", sourceIp: "192.0.2.2" });
  const result = await store.add({ name: "丙", text: "第三条", sourceIp: "192.0.2.3" });
  const storedMessages = (await store.list()).messages;

  assert.equal(result.removedCount, 1);
  assert.deepEqual(storedMessages.map((message) => message.text), ["第二条", "第三条"]);
  assert.deepEqual(storedMessages.map((message) => message.sourceIp), ["192.0.2.2", "192.0.2.3"]);
  assert.equal(result.maxEntries, 2);
  assert.deepEqual((await store.list()).messages, storedMessages);
});

test("removes the oldest messages to stay within the disk byte limit", async (t) => {
  const store = await createTemporaryStore(t, { maxStorageBytes: 300 });
  await store.add({ name: "访客", text: "旧留言".repeat(12), sourceIp: "192.0.2.1" });
  const result = await store.add({ name: "访客", text: "新留言".repeat(12), sourceIp: "192.0.2.2" });

  assert.equal(result.removedCount, 1);
  assert.ok(result.storageBytes <= 300);
  assert.deepEqual((await store.list()).messages.map((message) => message.sourceIp), ["192.0.2.2"]);
});

test("rejects empty and overlong messages without changing stored entries", async (t) => {
  const store = await createTemporaryStore(t);
  await assert.rejects(store.add({ name: "", text: "  ", sourceIp: "192.0.2.1" }), /不能为空/);
  await assert.rejects(store.add({ name: "访客", text: "字".repeat(2001), sourceIp: "192.0.2.1" }), /不能超过 2000/);
  assert.deepEqual((await store.list()).messages, []);
});

test("requires a valid source IP and stores it with the message", async (t) => {
  const store = await createTemporaryStore(t);
  await assert.rejects(store.add({ name: "访客", text: "留言", sourceIp: "not-an-ip" }), /来源 IP/);

  const result = await store.add({ name: "访客", text: "留言", sourceIp: "::ffff:192.0.2.5" });
  assert.equal(result.removedCount, 0);
  assert.equal((await store.list()).messages[0].sourceIp, "192.0.2.5");
});

test("deletes only the requested message", async (t) => {
  const store = await createTemporaryStore(t);
  const first = await store.add({ name: "访客", text: "第一条", sourceIp: "192.0.2.1" });
  const firstId = (await store.list()).messages[0].id;
  await store.add({ name: "访客", text: "第二条", sourceIp: "192.0.2.2" });

  assert.equal(await store.remove(firstId), true);
  assert.equal(await store.remove(firstId), false);
  assert.deepEqual((await store.list()).messages.map((message) => message.text), ["第二条"]);
  assert.equal(first.removedCount, 0);
});
