(function (root, factory) {
  const calculator = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = calculator;
  }
  if (root) {
    root.CalendarCalculator = calculator;
  }
})(typeof globalThis === "object" ? globalThis : this, function () {
  const millisecondsPerDay = 24 * 60 * 60 * 1000;

  function normalizeDate(value) {
    if (typeof value !== "string") throw new TypeError("请选择有效日期");
    const input = value.trim();
    const match =
      /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(input) ||
      /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(input) ||
      /^(\d{4})\.(\d{1,2})\.(\d{1,2})$/.exec(input) ||
      /^(\d{4})年\s*(\d{1,2})月\s*(\d{1,2})日?$/.exec(input) ||
      /^(\d{4})(\d{2})(\d{2})$/.exec(input);
    if (!match) throw new TypeError("请选择有效日期");

    const [, yearText, monthText, dayText] = match;
    const year = Number(yearText);
    const month = Number(monthText);
    const day = Number(dayText);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);

    if (
      year < 1 ||
      date.getUTCFullYear() !== year ||
      date.getUTCMonth() !== month - 1 ||
      date.getUTCDate() !== day
    ) {
      throw new TypeError("请选择有效日期");
    }

    return `${String(year).padStart(4, "0")}/${String(month).padStart(2, "0")}/${String(day).padStart(2, "0")}`;
  }

  function parseDate(value) {
    const [year, month, day] = normalizeDate(value).split("/").map(Number);
    const date = new Date(0);
    date.setUTCHours(0, 0, 0, 0);
    date.setUTCFullYear(year, month - 1, day);
    return date;
  }

  function formatDate(date) {
    const year = date.getUTCFullYear();
    if (!Number.isInteger(year) || year < 1 || year > 9999) {
      throw new RangeError("计算结果超出可支持的日期范围");
    }
    return `${String(year).padStart(4, "0")}/${String(date.getUTCMonth() + 1).padStart(2, "0")}/${String(date.getUTCDate()).padStart(2, "0")}`;
  }

  function validateDays(days) {
    if (!Number.isSafeInteger(days) || days < 1) {
      throw new TypeError("日历天数必须是大于或等于 1 的整数");
    }
  }

  function calculateDuration(startDate, endDate) {
    const start = parseDate(startDate);
    const end = parseDate(endDate);
    const duration = (end.getTime() - start.getTime()) / millisecondsPerDay + 1;
    if (duration < 1) throw new RangeError("结束日期不能早于开始日期");
    return duration;
  }

  function calculateEndDate(startDate, days) {
    validateDays(days);
    const start = parseDate(startDate);
    start.setTime(start.getTime() + (days - 1) * millisecondsPerDay);
    return formatDate(start);
  }

  function calculateStartDate(completionDate, days) {
    validateDays(days);
    const completion = parseDate(completionDate);
    completion.setTime(completion.getTime() - (days - 1) * millisecondsPerDay);
    return formatDate(completion);
  }

  return { calculateDuration, calculateEndDate, calculateStartDate, normalizeDate };
});
