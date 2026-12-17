const test = require("node:test");
const assert = require("node:assert/strict");
const {
  calculateDuration,
  calculateEndDate,
  calculateStartDate,
  normalizeDate,
} = require("../public/calendar-calculator.js");

test("normalizes common year-month-day input formats", () => {
  assert.equal(normalizeDate("2026年12月17日"), "2026/12/17");
  assert.equal(normalizeDate("2026年2月7日"), "2026/02/07");
  assert.equal(normalizeDate("2026-12-17"), "2026/12/17");
  assert.equal(normalizeDate("2026/2/7"), "2026/02/07");
  assert.equal(normalizeDate("20261217"), "2026/12/17");
});

test("counts both the start and end dates as calendar days", () => {
  assert.equal(calculateDuration("2026/12/01", "2026/12/01"), 1);
  assert.equal(calculateDuration("2026/12/01", "2026/12/31"), 31);
});

test("calculates forward and backward dates with inclusive durations", () => {
  assert.equal(calculateEndDate("2026/12/01", 1), "2026/12/01");
  assert.equal(calculateEndDate("2026/12/01", 31), "2026/12/31");
  assert.equal(calculateStartDate("2026/12/31", 31), "2026/12/01");
});

test("handles month, year, and leap-day boundaries", () => {
  assert.equal(calculateEndDate("2024/02/28", 2), "2024/02/29");
  assert.equal(calculateEndDate("2024/12/31", 2), "2025/01/01");
  assert.equal(calculateStartDate("2025/01/01", 2), "2024/12/31");
});

test("rejects invalid date ranges, invalid dates, and non-positive durations", () => {
  assert.throws(() => calculateDuration("2026/12/02", "2026/12/01"), /结束日期不能早于开始日期/);
  assert.throws(() => calculateDuration("2026/02/30", "2026/03/01"), /有效日期/);
  assert.throws(() => calculateEndDate("2026/12/01", 0), /大于或等于 1/);
  assert.throws(() => calculateStartDate("2026/12/01", 1.5), /大于或等于 1/);
});
