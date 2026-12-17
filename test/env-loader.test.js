const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { loadEnvFile, parseEnvFile } = require("../env-loader.js");

test("parses comments, export prefixes, quotes, and inline comments", () => {
  assert.deepEqual(parseEnvFile([
    "# ignored",
    "PORT=3000",
    "export NODE_ENV=production",
    'ADMIN_PASSWORD="value with spaces # kept"',
    "MESSAGE='line one\\nline two'",
    "FLAG=true # comment",
  ].join("\n")), [
    ["PORT", "3000"],
    ["NODE_ENV", "production"],
    ["ADMIN_PASSWORD", "value with spaces # kept"],
    ["MESSAGE", "line one\\nline two"],
    ["FLAG", "true"],
  ]);
});

test("does not override existing environment and allows a missing file", async (t) => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), "env-loader-test-"));
  t.after(() => fs.rm(directory, { recursive: true, force: true }));
  const filePath = path.join(directory, ".env");
  const environment = { PORT: "4000" };

  assert.equal(loadEnvFile(filePath, environment), false);
  await fs.writeFile(filePath, "PORT=3000\nNODE_ENV=test\n");
  assert.equal(loadEnvFile(filePath, environment), true);
  assert.deepEqual(environment, { PORT: "4000", NODE_ENV: "test" });
});
