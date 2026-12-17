const http = require("node:http");
const fsPromises = require("node:fs/promises");
const path = require("node:path");
const { createGuestbookStore } = require("./guestbook-store");
const { createIpBlacklist } = require("./ip-blacklist");

const publicDirectory = path.join(__dirname, "public");
const guestbook = createGuestbookStore(path.join(__dirname, "data", "messages.json"));
const ipBlacklist = createIpBlacklist({
  cachePath: path.join(__dirname, "data", "spamhaus-drop.json"),
});
const maxRequestBytes = 16 * 1024;
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};

function sendJson(response, statusCode, data) {
  response.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  response.end(JSON.stringify(data));
}

function readJsonBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let totalBytes = 0;
    let tooLarge = false;

    request.on("data", (chunk) => {
      totalBytes += chunk.length;
      if (totalBytes > maxRequestBytes) {
        tooLarge = true;
        chunks.length = 0;
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      if (tooLarge) {
        reject(Object.assign(new RangeError("请求内容过大"), { statusCode: 413 }));
        return;
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(new TypeError("请求内容必须是有效的 JSON"));
      }
    });
    request.on("error", reject);
  });
}

async function handleGuestbookRequest(request, response) {
  if (request.method !== "POST") {
    response.writeHead(405, { Allow: "POST" });
    response.end("Method Not Allowed");
    return;
  }

  if (!request.headers["content-type"]?.toLowerCase().startsWith("application/json")) {
    sendJson(response, 415, { error: "请使用 application/json 格式提交留言" });
    return;
  }

  if (await ipBlacklist.isBlocked(request.socket.remoteAddress || "")) {
    sendJson(response, 403, { error: "当前网络暂不支持提交留言" });
    return;
  }

  const body = await readJsonBody(request);
  const result = await guestbook.add({
    name: body.name,
    text: body.text,
    sourceIp: request.socket.remoteAddress,
  });
  sendJson(response, 201, {
    success: true,
    message: "留言已收到",
    removedCount: result.removedCount,
  });
}

const server = http.createServer(async (request, response) => {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(request.url, "http://localhost").pathname);
  } catch {
    response.writeHead(400);
    response.end("Bad Request");
    return;
  }

  if (pathname === "/api/messages") {
    try {
      await handleGuestbookRequest(request, response);
    } catch (error) {
      if (error instanceof TypeError || error instanceof RangeError) {
        sendJson(response, error.statusCode || 400, { error: error.message });
        return;
      }
      console.error("留言服务发生错误:", error);
      sendJson(response, 500, { error: "留言暂时无法处理，请稍后重试" });
    }
    return;
  }

  if (request.method !== "GET" && request.method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" });
    response.end("Method Not Allowed");
    return;
  }

  const requestedFile = pathname === "/" ? "index.html" : pathname.slice(1);
  const filePath = path.resolve(publicDirectory, requestedFile);
  if (!filePath.startsWith(`${publicDirectory}${path.sep}`)) {
    response.writeHead(404);
    response.end("Not Found");
    return;
  }

  fsPromises.readFile(filePath).then((content) => {
    response.writeHead(200, {
      "Content-Type": contentTypes[path.extname(filePath)] || "application/octet-stream",
      "X-Content-Type-Options": "nosniff",
    });
    response.end(request.method === "HEAD" ? undefined : content);
  }).catch((error) => {
    response.writeHead(error.code === "ENOENT" ? 404 : 500);
    response.end(error.code === "ENOENT" ? "Not Found" : "Internal Server Error");
  });
});

const port = Number(process.env.PORT) || 3000;
server.listen(port, () => {
  console.log(`人民币大小写转换网页已启动：http://localhost:${port}`);
  ipBlacklist.initialize();
});
