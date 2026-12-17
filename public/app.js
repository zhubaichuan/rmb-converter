const form = document.querySelector("#converter-form");
const amountInput = document.querySelector("#amount");
const resultValue = document.querySelector("#result-value");
const errorMessage = document.querySelector("#error-message");
const copyButton = document.querySelector("#copy-button");
const clearButton = document.querySelector("#clear-button");
const amountLabel = document.querySelector("#amount-label");
const inputHint = document.querySelector("#input-hint");
const resultLabel = document.querySelector("#result-label");
const convertButton = form.querySelector(".convert-button");
const numberExamples = document.querySelector("#number-examples");
const uppercaseExamples = document.querySelector("#uppercase-examples");
let mode = "to-uppercase";

function convert() {
  errorMessage.textContent = "";
  try {
    resultValue.textContent = mode === "to-uppercase"
      ? RmbConverter.convertAmount(amountInput.value)
      : RmbConverter.uppercaseToAmount(amountInput.value);
    resultValue.classList.remove("placeholder");
    copyButton.disabled = false;
    return true;
  } catch (error) {
    errorMessage.textContent = error.message;
    resultValue.textContent = "转换结果将显示在这里";
    resultValue.classList.add("placeholder");
    copyButton.disabled = true;
    return false;
  }
}

function setMode(nextMode) {
  mode = nextMode;
  const toUppercase = mode === "to-uppercase";
  amountInput.value = "";
  amountInput.inputMode = toUppercase ? "decimal" : "text";
  amountLabel.textContent = toUppercase ? "输入人民币金额" : "输入人民币大写金额";
  amountInput.placeholder = toUppercase ? "请输入金额，例如 1234.56" : "例如：壹仟贰佰叁拾肆元伍角陆分";
  inputHint.textContent = toUppercase ? "最多支持 16 位整数和 2 位小数" : "支持“元 / 圆、角、分、整 / 正”";
  resultLabel.textContent = toUppercase ? "人民币大写" : "数字金额";
  convertButton.innerHTML = toUppercase
    ? '转换为人民币大写 <span aria-hidden="true">→</span>'
    : '转换为数字金额 <span aria-hidden="true">→</span>';
  numberExamples.hidden = !toUppercase;
  uppercaseExamples.hidden = toUppercase;
  document.querySelectorAll("[data-mode]").forEach((button) => {
    const selected = button.dataset.mode === mode;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
  clearButton.hidden = true;
  errorMessage.textContent = "";
  resultValue.textContent = "转换结果将显示在这里";
  resultValue.classList.add("placeholder");
  copyButton.disabled = true;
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

document.querySelectorAll("[data-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    amountInput.value = button.dataset.amount;
    clearButton.hidden = false;
    convert();
  });
});

document.querySelectorAll("[data-uppercase]").forEach((button) => {
  button.addEventListener("click", () => {
    amountInput.value = button.dataset.uppercase;
    clearButton.hidden = false;
    convert();
  });
});

document.querySelectorAll("[data-mode]").forEach((button) => {
  button.addEventListener("click", () => setMode(button.dataset.mode));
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
