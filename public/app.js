const form = document.querySelector("#converter-form");
const amountInput = document.querySelector("#amount");
const resultValue = document.querySelector("#result-value");
const errorMessage = document.querySelector("#error-message");
const copyButton = document.querySelector("#copy-button");
const clearButton = document.querySelector("#clear-button");

function convert() {
  errorMessage.textContent = "";
  try {
    resultValue.textContent = RmbConverter.convertAmount(amountInput.value);
    resultValue.classList.remove("placeholder");
    copyButton.disabled = false;
    return true;
  } catch (error) {
    errorMessage.textContent = error.message;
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

document.querySelectorAll("[data-amount]").forEach((button) => {
  button.addEventListener("click", () => {
    amountInput.value = button.dataset.amount;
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
