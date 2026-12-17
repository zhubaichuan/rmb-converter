const messageForm = document.querySelector("#message-form");
const messageError = document.querySelector("#message-error");
const messageText = document.querySelector("#message-text");
const characterCount = document.querySelector("#character-count");
const submitMessage = document.querySelector("#submit-message");
const submissionStatus = document.querySelector("#submission-status");

messageText.addEventListener("input", () => {
  characterCount.textContent = `${messageText.value.length.toLocaleString("zh-CN")} / 2,000`;
});

messageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  messageError.textContent = "";
  submissionStatus.textContent = "";
  submitMessage.disabled = true;
  try {
    const response = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({
        name: document.querySelector("#message-name").value,
        text: messageText.value,
      }),
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "留言发布失败，请稍后重试");
    messageForm.reset();
    characterCount.textContent = "0 / 2,000";
    submissionStatus.textContent = "留言已收到，感谢你的反馈。";
  } catch (error) {
    messageError.textContent = error.message || "留言发布失败，请稍后重试";
  } finally {
    submitMessage.disabled = false;
  }
});
