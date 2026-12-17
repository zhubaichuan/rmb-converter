const test = require("node:test");
const assert = require("node:assert/strict");
const { convertAmount, uppercaseToAmount, convertAutomatically } = require("../public/converter.js");

test("converts integer and decimal currency amounts", () => {
  assert.equal(convertAmount("1234.56"), "壹仟贰佰叁拾肆元伍角陆分");
  assert.equal(convertAmount("100"), "壹佰元整");
  assert.equal(convertAmount("0.01"), "零元零壹分");
});

test("keeps required zero placeholders across positions and groups", () => {
  assert.equal(convertAmount("1001"), "壹仟零壹元整");
  assert.equal(convertAmount("10001"), "壹万零壹元整");
  assert.equal(convertAmount("100000001"), "壹亿零壹元整");
  assert.equal(convertAmount("10.05"), "壹拾元零伍分");
});

test("normalizes leading zeros and accepts the supported maximum", () => {
  assert.equal(convertAmount("00012.3"), "壹拾贰元叁角");
  assert.equal(convertAmount("9999999999999999"), "玖仟玖佰玖拾玖兆玖仟玖佰玖拾玖亿玖仟玖佰玖拾玖万玖仟玖佰玖拾玖元整");
});

test("rejects malformed, negative, over-precision, and oversized amounts", () => {
  for (const value of ["", "-1", "1.234", "1,000", "abc"]) {
    assert.throws(() => convertAmount(value), TypeError);
  }
  assert.throws(() => convertAmount("10000000000000000"), RangeError);
});

test("converts uppercase RMB amounts back to exact decimal strings", () => {
  assert.equal(uppercaseToAmount("壹仟贰佰叁拾肆元伍角陆分"), "1234.56");
  assert.equal(uppercaseToAmount("壹佰元整"), "100");
  assert.equal(uppercaseToAmount("零元零伍分"), "0.05");
  assert.equal(uppercaseToAmount("壹拾元零伍分"), "10.05");
  assert.equal(uppercaseToAmount("壹圆伍角"), "1.5");
});

test("round-trips the maximum supported integer without precision loss", () => {
  const amount = "9999999999999999";
  assert.equal(uppercaseToAmount(convertAmount(amount)), amount);
});

test("rejects malformed uppercase RMB input", () => {
  for (const value of ["", "123元", "壹佰", "壹元伍角整", "壹元叁分角"]) {
    assert.throws(() => uppercaseToAmount(value), TypeError);
  }
  assert.throws(() => uppercaseToAmount("壹京元整"), TypeError);
});

test("automatically detects numeric and uppercase RMB input", () => {
  assert.deepEqual(convertAutomatically(" 1234.56 "), {
    input: "1234.56",
    output: "壹仟贰佰叁拾肆元伍角陆分",
    direction: "数字转大写",
  });
  assert.deepEqual(convertAutomatically("壹仟贰佰叁拾肆元伍角陆分"), {
    input: "壹仟贰佰叁拾肆元伍角陆分",
    output: "1234.56",
    direction: "大写转数字",
  });
  assert.throws(() => convertAutomatically("人民币abc"), TypeError);
});
