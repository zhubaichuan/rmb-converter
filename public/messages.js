const messageForm = document.querySelector("#message-form");
const messageList = document.querySelector("#message-list");
const messageError = document.querySelector("#message-error");
const messageText = document.querySelector("#message-text");
const characterCount = document.querySelector("#character-count");
const storageUsage = document.querySelector("#storage-usage");
const storageMeter = document.querySelector("#storage-meter-fill");
const emptyMessages = document.querySelector("#empty-messages");
const submitMessage = document.querySelector("#submit-message");
const refreshMessages = document.querySelector("#refresh-messages");

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function renderMessages(data) {
  messageList.replaceChildren();
  for (const message of data.messages) {
    const item = document.createElement("li");
    item.className = "message-item";

    const heading = document.createElement("div");
    heading.className = "message-item-heading";
    const name = document.createElement("strong");
    name.textContent = message.name;
    const date = document.createElement("time");
    date.dateTime = message.createdAt;
    date.textContent = new Date(message.createdAt).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    heading.append(name, date);

    const text = document.createElement("p");
    text.textContent = message.text;
    item.append(heading, text);
    messageList.append(item);
  }

  emptyMessages.hidden = data.messages.length !== 0;
  const entryCount = data.messages.length;
  const usedPercent = Math.min(100, (data.storageBytes / data.maxStorageBytes) * 100);
  storageUsage.textContent =
    `${entryCount.toLocaleString("zh-CN")} / ${data.maxEntries.toLocaleString("zh-CN")} 条 · ` +
    `${formatBytes(data.storageBytes)} / ${formatBytes(data.maxStorageBytes)}`;
  storageMeter.style.width = `${usedPercent}%`;
  messageList.scrollTop = messageList.scrollHeight;
}

async function loadMessages() {
  refreshMessages.disabled = true;
  try {
    const response = await fetch("/api/messages", { headers: { Accept: "application/json" } });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "留言读取失败，请稍后重试");
    renderMessages(data);
  } catch (error) {
    storageUsage.textContent = error.message || "留言暂时无法读取";
  } finally {
    refreshMessages.disabled = false;
  }
}

messageText.addEventListener("input", () => {
  characterCount.textContent = `${messageText.value.length.toLocaleString("zh-CN")} / 2,000`;
});

messageForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  messageError.textContent = "";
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
    renderMessages(data);
    messageForm.reset();
    characterCount.textContent = "0 / 2,000";
  } catch (error) {
    messageError.textContent = error.message || "留言发布失败，请稍后重试";
  } finally {
    submitMessage.disabled = false;
  }
});

refreshMessages.addEventListener("click", loadMessages);
loadMessages();
