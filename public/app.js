const form = document.querySelector("#converter-form");
const amountInput = document.querySelector("#amount");
const resultValue = document.querySelector("#result-value");
const errorMessage = document.querySelector("#error-message");
const copyButton = document.querySelector("#copy-button");
const clearButton = document.querySelector("#clear-button");
const resultLabel = document.querySelector("#result-label");
const conversionHistory = document.querySelector("#conversion-history");
const emptyHistory = document.querySelector("#empty-history");
const clearHistoryButton = document.querySelector("#clear-history");
const historyStorageKey = "rmb-converter-history";
const maxHistoryEntries = 5;

function readHistory() {
  try {
    const history = JSON.parse(localStorage.getItem(historyStorageKey) || "[]");
    if (!Array.isArray(history)) return [];
    return history.filter((entry) =>
      entry &&
      typeof entry.input === "string" &&
      typeof entry.output === "string" &&
      typeof entry.direction === "string" &&
      typeof entry.createdAt === "string"
    ).slice(0, maxHistoryEntries);
  } catch {
    return [];
  }
}

let history = readHistory();

function renderHistory() {
  conversionHistory.replaceChildren();
  emptyHistory.hidden = history.length > 0;
  for (const entry of history) {
    const item = document.createElement("li");
    item.className = "history-item";
    const values = document.createElement("button");
    values.className = "history-values";
    values.type = "button";
    values.setAttribute("aria-label", `重新显示转换：${entry.input} 转换为 ${entry.output}`);
    const source = document.createElement("span");
    source.textContent = entry.input;
    const arrow = document.createElement("span");
    arrow.className = "history-arrow";
    arrow.textContent = "→";
    const output = document.createElement("span");
    output.textContent = entry.output;
    values.append(source, arrow, output);
    values.addEventListener("click", () => {
      amountInput.value = entry.input;
      clearButton.hidden = false;
      displayConversion(entry);
    });

    const timestamp = document.createElement("time");
    timestamp.dateTime = entry.createdAt;
    timestamp.textContent = new Date(entry.createdAt).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    item.append(values, timestamp);
    conversionHistory.append(item);
  }
}

function displayConversion(conversion) {
  resultValue.textContent = conversion.output;
  resultValue.classList.remove("placeholder");
  resultLabel.textContent = conversion.direction === "数字转大写" ? "人民币大写" : "数字金额";
  copyButton.disabled = false;
}

function saveHistory(conversion) {
  history = [
    { ...conversion, createdAt: new Date().toISOString() },
    ...history.filter((entry) => entry.input !== conversion.input || entry.output !== conversion.output),
  ].slice(0, maxHistoryEntries);
  try {
    localStorage.setItem(historyStorageKey, JSON.stringify(history));
    errorMessage.textContent = "";
  } catch {
    errorMessage.textContent = "转换成功，但浏览器未能保存历史记录";
  }
  renderHistory();
}

function convert() {
  errorMessage.textContent = "";
  try {
    const conversion = RmbConverter.convertAutomatically(amountInput.value);
    displayConversion(conversion);
    saveHistory(conversion);
    return true;
  } catch (error) {
    errorMessage.textContent = error.message;
    resultValue.textContent = "转换结果将显示在这里";
    resultValue.classList.add("placeholder");
    copyButton.disabled = true;
    return false;
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  convert();
});

amountInput.addEventListener("input", () => {
  errorMessage.textContent = "";
  clearButton.hidden = amountInput.value.length === 0;
});

clearButton.addEventListener("click", () => {
  amountInput.value = "";
  amountInput.focus();
  clearButton.hidden = true;
  errorMessage.textContent = "";
  resultValue.textContent = "转换结果将显示在这里";
  resultValue.classList.add("placeholder");
  copyButton.disabled = true;
});

document.querySelectorAll("[data-example]").forEach((button) => {
  button.addEventListener("click", () => {
    amountInput.value = button.dataset.example;
    clearButton.hidden = false;
    convert();
  });
});

copyButton.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(resultValue.textContent);
    copyButton.innerHTML = '<span aria-hidden="true">✓</span> 已复制';
    window.setTimeout(() => {
      copyButton.innerHTML = '<span aria-hidden="true">▢</span> 复制';
    }, 1400);
  } catch {
    errorMessage.textContent = "复制失败，请手动选择并复制结果";
  }
});

clearHistoryButton.addEventListener("click", () => {
  history = [];
  try {
    localStorage.removeItem(historyStorageKey);
    errorMessage.textContent = "";
  } catch {
    errorMessage.textContent = "无法清除浏览器中的历史记录";
  }
  renderHistory();
});

renderHistory();
