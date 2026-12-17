const loginPanel = document.querySelector("#login-panel");
const dashboardPanel = document.querySelector("#dashboard-panel");
const loginForm = document.querySelector("#login-form");
const loginError = document.querySelector("#login-error");
const dashboardError = document.querySelector("#dashboard-error");
const loginButton = document.querySelector("#login-button");
const logoutButton = document.querySelector("#logout-button");
const adminMessageList = document.querySelector("#admin-message-list");
const messageCount = document.querySelector("#message-count");
const emptyAdminMessages = document.querySelector("#empty-admin-messages");

async function requestJson(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Accept: "application/json",
      ...(options.body ? { "Content-Type": "application/json" } : {}),
      ...options.headers,
    },
  });
  const data = await response.json();
  if (!response.ok) {
    const error = new Error(data.error || "请求失败，请稍后重试");
    error.status = response.status;
    throw error;
  }
  return data;
}

function showLogin(message = "") {
  loginPanel.hidden = false;
  dashboardPanel.hidden = true;
  loginError.textContent = message;
}

function renderMessages(messages) {
  adminMessageList.replaceChildren();
  messageCount.textContent = `共 ${messages.length.toLocaleString("zh-CN")} 条`;
  emptyAdminMessages.hidden = messages.length !== 0;

  for (const message of messages) {
    const item = document.createElement("li");
    item.className = "admin-message";

    const heading = document.createElement("div");
    heading.className = "admin-message-heading";
    const identity = document.createElement("div");
    identity.className = "admin-message-identity";
    const name = document.createElement("strong");
    name.textContent = message.name;
    const ip = document.createElement("span");
    ip.textContent = `IP：${message.sourceIp || "旧记录未保存"}`;
    identity.append(name, ip);

    const createdAt = document.createElement("time");
    createdAt.dateTime = message.createdAt;
    createdAt.textContent = new Date(message.createdAt).toLocaleString("zh-CN", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
    heading.append(identity, createdAt);

    const text = document.createElement("p");
    text.className = "admin-message-text";
    text.textContent = message.text;

    const actions = document.createElement("div");
    actions.className = "admin-message-actions";
    const removeButton = document.createElement("button");
    removeButton.className = "delete-message-button";
    removeButton.type = "button";
    removeButton.textContent = "删除留言";
    removeButton.addEventListener("click", async () => {
      if (!window.confirm("确定删除这条留言吗？此操作无法撤销。")) return;
      removeButton.disabled = true;
      dashboardError.textContent = "";
      try {
        await requestJson(`/api/admin/messages/${encodeURIComponent(message.id)}`, { method: "DELETE" });
        await loadMessages();
      } catch (error) {
        dashboardError.textContent = error.message;
        removeButton.disabled = false;
        if (error.status === 401) showLogin(error.message);
      }
    });
    actions.append(removeButton);

    item.append(heading, text, actions);
    adminMessageList.append(item);
  }
}

async function loadMessages() {
  dashboardError.textContent = "";
  try {
    const data = await requestJson("/api/admin/messages");
    loginPanel.hidden = true;
    dashboardPanel.hidden = false;
    renderMessages(data.messages);
  } catch (error) {
    if (error.status === 401) {
      showLogin();
      return;
    }
    showLogin(error.message);
  }
}

loginForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  loginError.textContent = "";
  loginButton.disabled = true;
  try {
    await requestJson("/api/admin/login", {
      method: "POST",
      body: JSON.stringify({ password: loginForm.elements.password.value }),
    });
    loginForm.reset();
    await loadMessages();
  } catch (error) {
    loginError.textContent = error.message;
  } finally {
    loginButton.disabled = false;
  }
});

logoutButton.addEventListener("click", async () => {
  dashboardError.textContent = "";
  try {
    await requestJson("/api/admin/logout", { method: "POST" });
    showLogin("已退出登录");
  } catch (error) {
    dashboardError.textContent = error.message;
  }
});

loadMessages();
