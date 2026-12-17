function connectCalendarForm(formId, errorId, resultId, calculate, emptyMessage) {
  const form = document.querySelector(`#${formId}`);
  const error = document.querySelector(`#${errorId}`);
  const result = document.querySelector(`#${resultId}`);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    error.textContent = "";
    try {
      result.textContent = calculate(new FormData(form));
      result.classList.add("has-result");
    } catch (calculationError) {
      result.textContent = emptyMessage;
      result.classList.remove("has-result");
      error.textContent = calculationError.message;
    }
  });
}

connectCalendarForm(
  "range-form",
  "range-error",
  "range-result",
  (form) => {
    const days = CalendarCalculator.calculateDuration(form.get("start"), form.get("end"));
    return `工期共 ${days} 个日历日`;
  },
  "工期结果将显示在这里",
);

connectCalendarForm(
  "forward-form",
  "forward-error",
  "forward-result",
  (form) => `竣工日期：${CalendarCalculator.calculateEndDate(form.get("start"), Number(form.get("days")))}`,
  "竣工日期将显示在这里",
);

connectCalendarForm(
  "backward-form",
  "backward-error",
  "backward-result",
  (form) => `开工日期：${CalendarCalculator.calculateStartDate(form.get("end"), Number(form.get("days")))}`,
  "开工日期将显示在这里",
);
