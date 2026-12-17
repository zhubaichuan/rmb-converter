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

function formatLocalDate(date) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

for (const dateEntry of document.querySelectorAll(".date-entry")) {
  const textInput = dateEntry.querySelector("[data-date-input]");
  const datePicker = dateEntry.querySelector("[data-date-picker]");
  const pickerButton = dateEntry.querySelector(".date-picker-button");

  datePicker.value = formatLocalDate(new Date());
  textInput.value = CalendarCalculator.normalizeDate(datePicker.value.replaceAll("-", "/"));

  function normalizeTextInput() {
    if (!textInput.value.trim()) return;
    try {
      textInput.value = CalendarCalculator.normalizeDate(textInput.value);
      datePicker.value = textInput.value.replaceAll("/", "-");
    } catch {
      textInput.setCustomValidity("请输入有效日期，例如 2026年12月17日");
      return;
    }
    textInput.setCustomValidity("");
  }

  textInput.addEventListener("blur", normalizeTextInput);
  textInput.addEventListener("change", normalizeTextInput);
  textInput.addEventListener("input", () => textInput.setCustomValidity(""));

  datePicker.addEventListener("change", () => {
    textInput.value = datePicker.value.replaceAll("-", "/");
  });

  pickerButton.addEventListener("click", () => {
    if (typeof datePicker.showPicker === "function") {
      datePicker.showPicker();
    } else {
      datePicker.focus();
      datePicker.click();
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
