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
  const digitValues = new Map(digits.map((digit, value) => [digit, value]));
  const smallUnits = ["", "拾", "佰", "仟"];
  const groupUnits = ["", "万", "亿", "兆"];
  const smallUnitValues = new Map([["拾", 10n], ["佰", 100n], ["仟", 1000n]]);
  const groupUnitValues = new Map([["万", 10000n], ["亿", 100000000n], ["兆", 1000000000000n]]);
  const maxIntegerAmount = 9999999999999999n;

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

  function parseUppercaseInteger(value) {
    if (!value) return 0n;

    let total = 0n;
    let section = 0n;
    let pendingDigit = null;
    let previousWasDigit = false;
    let lastSmallUnit = 10000n;
    let lastGroupUnit = maxIntegerAmount;

    for (const character of value) {
      if (digitValues.has(character)) {
        const digit = digitValues.get(character);
        if (digit === 0) {
          pendingDigit = null;
          previousWasDigit = false;
          continue;
        }
        if (previousWasDigit) throw new TypeError("人民币大写金额格式无效");
        pendingDigit = BigInt(digit);
        previousWasDigit = true;
        continue;
      }

      if (smallUnitValues.has(character)) {
        const unit = smallUnitValues.get(character);
        if (unit >= lastSmallUnit || (pendingDigit === null && !(character === "拾" && section === 0n))) {
          throw new TypeError("人民币大写金额格式无效");
        }
        section += (pendingDigit ?? 1n) * unit;
        pendingDigit = null;
        previousWasDigit = false;
        lastSmallUnit = unit;
        continue;
      }

      if (groupUnitValues.has(character)) {
        const unit = groupUnitValues.get(character);
        if (unit >= lastGroupUnit) throw new TypeError("人民币大写金额格式无效");
        section += pendingDigit ?? 0n;
        if (section === 0n) throw new TypeError("人民币大写金额格式无效");
        total += section * unit;
        section = 0n;
        pendingDigit = null;
        previousWasDigit = false;
        lastSmallUnit = 10000n;
        lastGroupUnit = unit;
        continue;
      }

      throw new TypeError("人民币大写金额格式无效");
    }

    const result = total + section + (pendingDigit ?? 0n);
    if (result > maxIntegerAmount) throw new RangeError("金额整数部分不能超过 16 位");
    return result;
  }

  function uppercaseToAmount(value) {
    let input = String(value).trim().replace(/\s+/g, "").replace(/^人民币/, "").replace(/圆/g, "元");
    if (input.endsWith("正")) input = `${input.slice(0, -1)}整`;

    const yuanIndex = input.indexOf("元");
    if (yuanIndex === -1 || input.indexOf("元", yuanIndex + 1) !== -1) {
      throw new TypeError("请输入包含“元”的人民币大写金额");
    }

    const integerPart = parseUppercaseInteger(input.slice(0, yuanIndex));
    const fraction = input.slice(yuanIndex + 1);
    let jiao = 0;
    let fen = 0;

    if (fraction === "整") {
      return integerPart.toString();
    }

    if (fraction) {
      const match = /^(?:([零壹贰叁肆伍陆柒捌玖])角)?(?:零?([零壹贰叁肆伍陆柒捌玖])分)?$/.exec(fraction);
      if (!match || (!match[1] && !match[2])) {
        throw new TypeError("人民币大写金额格式无效");
      }
      if (match[1]) jiao = digitValues.get(match[1]);
      if (match[2]) fen = digitValues.get(match[2]);
    }

    const cents = BigInt(jiao * 10 + fen);
    if (cents === 0n) return integerPart.toString();
    const fractionText = cents.toString().padStart(2, "0").replace(/0+$/, "");
    return `${integerPart}.${fractionText}`;
  }

  function convertAutomatically(value) {
    const input = String(value).trim();
    if (!input) throw new TypeError("请输入人民币金额");

    if (/^[0-9]/.test(input)) {
      return { input, output: convertAmount(input), direction: "数字转大写" };
    }

    if (/^(?:人民币)?[零壹贰叁肆伍陆柒捌玖拾佰仟万亿元圆角分整正\s]+$/.test(input)) {
      return { input, output: uppercaseToAmount(input), direction: "大写转数字" };
    }

    throw new TypeError("请输入数字金额或人民币中文大写金额");
  }

  return { convertAmount, uppercaseToAmount, convertAutomatically };
});
