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
  await store.add({ name: "甲", text: "第一条" });
  await store.add({ name: "乙", text: "第二条" });
  const result = await store.add({ name: "丙", text: "第三条" });

  assert.equal(result.removedCount, 1);
  assert.deepEqual(result.messages.map((message) => message.text), ["第二条", "第三条"]);
  assert.equal(result.maxEntries, 2);
  assert.deepEqual((await store.list()).messages, result.messages);
});

test("removes the oldest messages to stay within the disk byte limit", async (t) => {
  const store = await createTemporaryStore(t, { maxStorageBytes: 300 });
  await store.add({ name: "访客", text: "旧留言".repeat(12) });
  const result = await store.add({ name: "访客", text: "新留言".repeat(12) });

  assert.equal(result.removedCount, 1);
  assert.deepEqual(result.messages.map((message) => message.text), ["新留言".repeat(12)]);
  assert.ok(result.storageBytes <= 300);
});

test("rejects empty and overlong messages without changing stored entries", async (t) => {
  const store = await createTemporaryStore(t);
  await assert.rejects(store.add({ name: "", text: "  " }), /不能为空/);
  await assert.rejects(store.add({ name: "访客", text: "字".repeat(2001) }), /不能超过 2000/);
  assert.deepEqual((await store.list()).messages, []);
});
