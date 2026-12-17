(function (root, factory) {
  const converter = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = converter;
  }
  if (root) {
    root.RmbConverter = converter;
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  const digits = ["零", "壹", "贰", "叁", "肆", "伍", "陆", "柒", "捌", "玖"];
  const smallUnits = ["", "拾", "佰", "仟"];
  const groupUnits = ["", "万", "亿", "兆"];

  function convertGroup(group) {
    let result = "";
    let pendingZero = false;

    for (let position = 3; position >= 0; position -= 1) {
      const divisor = 10 ** position;
      const digit = Math.floor(group / divisor) % 10;
      if (digit === 0) {
        if (result) pendingZero = true;
        continue;
      }

      if (pendingZero) result += digits[0];
      result += digits[digit] + smallUnits[position];
      pendingZero = false;
    }

    return result;
  }

  function integerToUppercase(integer) {
    if (/^0+$/.test(integer)) return digits[0];

    const groups = [];
    for (let end = integer.length; end > 0; end -= 4) {
      groups.push(Number(integer.slice(Math.max(0, end - 4), end)));
    }

    if (groups.length === 0) return digits[0];

    let result = "";
    let hasZeroGroup = false;
    for (let index = groups.length - 1; index >= 0; index -= 1) {
      const group = groups[index];
      if (group === 0) {
        hasZeroGroup = result.length > 0;
        continue;
      }

      if (result && (hasZeroGroup || group < 1000)) result += digits[0];
      result += convertGroup(group) + groupUnits[index];
      hasZeroGroup = false;
    }

    return result;
  }

  function convertAmount(value) {
    const input = String(value).trim();
    if (!/^\d+(?:\.\d{0,2})?$/.test(input)) {
      throw new TypeError("请输入非负数字，最多保留两位小数");
    }

    const [wholeInput, fractionInput = ""] = input.split(".");
    const whole = wholeInput.replace(/^0+(?=\d)/, "");
    if (whole.length > 16) {
      throw new RangeError("金额整数部分不能超过 16 位");
    }

    const amount = `${whole}.${fractionInput.padEnd(2, "0")}`;
    const [integerPart, centsPart] = amount.split(".");
    const jiao = Number(centsPart[0]);
    const fen = Number(centsPart[1]);

    let result = `${integerToUppercase(integerPart)}元`;
    if (jiao === 0 && fen === 0) return `${result}整`;
    if (jiao > 0) result += `${digits[jiao]}角`;
    else if (fen > 0) result += digits[0];
    if (fen > 0) result += `${digits[fen]}分`;
    return result;
  }

  return { convertAmount };
});
