const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { providers, buildAuthorizeUrl, exchangeCode, connectionStatus, readToken, removeToken, publicBaseUrl } = require("./lib/platforms");
const { runSync } = require("./lib/sync");

const root = __dirname;
const dataPath = path.join(root, "data", "dashboard.json");
const port = Number(process.env.PORT || 8080);
const host = process.env.HOST || "127.0.0.1";

const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8"
};

function readDashboard() {
  return JSON.parse(fs.readFileSync(dataPath, "utf8"));
}

function writeDashboard(data) {
  const temporary = `${dataPath}.${crypto.randomUUID()}.tmp`;
  fs.writeFileSync(temporary, `${JSON.stringify(data, null, 2)}\n`);
  fs.renameSync(temporary, dataPath);
}

function json(response, status, body) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  });
  response.end(JSON.stringify(body));
}

async function requestBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 100_000) throw new Error("请求内容过大");
    chunks.push(chunk);
  }
  return chunks.length ? JSON.parse(Buffer.concat(chunks).toString("utf8")) : {};
}

function updateDemoMetrics(data) {
  const factor = 0.985 + Math.random() * 0.03;
  data.summary.totalPlays = Math.round(data.summary.totalPlays * factor);
  data.summary.newFollowers = Math.max(0, Math.round(data.summary.newFollowers * factor));
  data.summary.gmv = Math.round(data.summary.gmv * factor);
  data.commerce.gmv = data.summary.gmv;
  data.meta.updatedAt = new Date().toISOString();
  return data;
}

const oauthStates = new Map();
const providerNames = Object.keys(providers);

function providerFromPath(pathname, suffix) {
  const parts = pathname.split("/").filter(Boolean);
  const provider = parts[2];
  return parts[0] === "api" && parts[1] === "auth" && parts[3] === suffix && providerNames.includes(provider)
    ? provider
    : null;
}

function connectionProviderFromPath(pathname) {
  const parts = pathname.split("/").filter(Boolean);
  const provider = parts[2];
  return parts[0] === "api" && parts[1] === "connections" && providerNames.includes(provider)
    ? provider
    : null;
}

function redirect(response, location) {
  response.writeHead(302, { Location: location, "Cache-Control": "no-store" });
  response.end();
}

async function syncAll() {
  const data = readDashboard();
  const result = await runSync(data, {
    douyin: readToken("douyin"),
    doudian: readToken("doudian"),
    xiaohongshu: readToken("xiaohongshu")
  });
  writeDashboard(result.data);
  return result;
}

function scheduleDailySync() {
  let lastDate = "";
  setInterval(async () => {
    const now = new Date();
    const localDate = now.toLocaleDateString("en-CA");
    if (now.getHours() === 7 && now.getMinutes() >= 30 && lastDate !== localDate) {
      lastDate = localDate;
      try {
        const result = await syncAll();
        console.log("每日平台同步完成", result.results);
      } catch (error) {
        console.error("每日平台同步失败", error);
      }
    }
  }, 30_000);
}

function serveStatic(request, response) {
  const rawPath = decodeURIComponent(new URL(request.url, `http://${request.headers.host}`).pathname);
  const requested = rawPath === "/" ? "/index.html" : rawPath;
  const safePath = path.normalize(requested).replace(/^(\.\.[/\\])+/, "");
  const filePath = path.join(root, safePath);
  if (!filePath.startsWith(root)) return json(response, 403, { error: "禁止访问" });

  fs.readFile(filePath, (error, content) => {
    if (error) {
      if (error.code === "ENOENT") return json(response, 404, { error: "未找到" });
      return json(response, 500, { error: "读取失败" });
    }
    response.writeHead(200, {
      "Content-Type": types[path.extname(filePath)] || "application/octet-stream",
      "Cache-Control": filePath.endsWith("index.html") ? "no-cache" : "public, max-age=300"
    });
    response.end(content);
  });
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url, `http://${request.headers.host}`);
  try {
    if (request.method === "GET" && url.pathname === "/api/health") {
      return json(response, 200, { ok: true, time: new Date().toISOString() });
    }
    if (request.method === "GET" && url.pathname === "/api/dashboard") {
      return json(response, 200, readDashboard());
    }
    if (request.method === "GET" && url.pathname === "/api/connections") {
      return json(response, 200, {
        ...connectionStatus(),
        publicBaseUrl: publicBaseUrl(),
        productionReady: publicBaseUrl().startsWith("https://")
      });
    }
    const authStartProvider = providerFromPath(url.pathname, "start");
    if (request.method === "GET" && authStartProvider) {
      const provider = authStartProvider;
      const state = crypto.randomBytes(24).toString("hex");
      oauthStates.set(state, { provider, expiresAt: Date.now() + 10 * 60_000 });
      return redirect(response, buildAuthorizeUrl(provider, state));
    }
    const authCallbackProvider = providerFromPath(url.pathname, "callback");
    if (request.method === "GET" && authCallbackProvider) {
      const provider = authCallbackProvider;
      const state = url.searchParams.get("state");
      const code = url.searchParams.get("code");
      const record = oauthStates.get(state);
      oauthStates.delete(state);
      if (!record || record.provider !== provider || record.expiresAt < Date.now()) {
        return redirect(response, "/connections.html?status=invalid_state");
      }
      if (!code) return redirect(response, `/connections.html?status=${provider}_denied`);
      await exchangeCode(provider, code);
      await syncAll();
      return redirect(response, `/connections.html?status=${provider}_connected`);
    }
    const connectionProvider = connectionProviderFromPath(url.pathname);
    if (request.method === "DELETE" && connectionProvider) {
      const provider = connectionProvider;
      removeToken(provider);
      return json(response, 200, { ok: true });
    }
    if (request.method === "POST" && url.pathname === "/api/sync") {
      return json(response, 200, await syncAll());
    }
    if (request.method === "POST" && url.pathname === "/api/refresh") {
      const data = updateDemoMetrics(readDashboard());
      writeDashboard(data);
      return json(response, 200, data);
    }
    if (request.method === "PATCH" && url.pathname.startsWith("/api/videos/")) {
      const id = url.pathname.split("/").pop();
      const body = await requestBody(request);
      if (typeof body.approved !== "boolean") return json(response, 400, { error: "approved 必须是布尔值" });
      const data = readDashboard();
      const video = data.videos.find(item => item.id === id);
      if (!video) return json(response, 404, { error: "视频方案不存在" });
      video.approved = body.approved;
      data.meta.updatedAt = new Date().toISOString();
      writeDashboard(data);
      return json(response, 200, video);
    }
    if (request.method === "PATCH" && url.pathname.startsWith("/api/outfits/")) {
      const id = url.pathname.split("/").pop();
      const body = await requestBody(request);
      if (typeof body.saved !== "boolean") return json(response, 400, { error: "saved 必须是布尔值" });
      const data = readDashboard();
      const outfit = data.outfits.find(item => item.id === id);
      if (!outfit) return json(response, 404, { error: "穿搭方案不存在" });
      outfit.saved = body.saved;
      data.meta.updatedAt = new Date().toISOString();
      writeDashboard(data);
      return json(response, 200, outfit);
    }
    if (request.method === "POST" && url.pathname === "/api/outfits/regenerate") {
      const data = readDashboard();
      data.outfits.push(data.outfits.shift());
      data.meta.updatedAt = new Date().toISOString();
      writeDashboard(data);
      return json(response, 200, data.outfits);
    }
    if (url.pathname.startsWith("/api/")) return json(response, 404, { error: "接口不存在" });
    return serveStatic(request, response);
  } catch (error) {
    console.error(error);
    return json(response, 500, { error: error.message || "服务器错误" });
  }
});

server.listen(port, host, () => {
  console.log(`景奕 AI 运营中台已启动：http://${host}:${port}`);
  scheduleDailySync();
});
