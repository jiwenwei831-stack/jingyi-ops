const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const tokenPath = path.join(__dirname, "..", "data", "tokens.enc.json");

function configured(name) {
  return Boolean(process.env[`${name}_CLIENT_KEY`] && process.env[`${name}_CLIENT_SECRET`]);
}

const providers = {
  douyin: {
    label: "抖音账号",
    configured: () => configured("DOUYIN"),
    clientKey: () => process.env.DOUYIN_CLIENT_KEY,
    clientSecret: () => process.env.DOUYIN_CLIENT_SECRET,
    authorizeUrl: () => process.env.DOUYIN_AUTHORIZE_URL || "https://open.douyin.com/platform/oauth/connect/",
    tokenUrl: () => process.env.DOUYIN_TOKEN_URL || "https://open.douyin.com/oauth/access_token/",
    scopes: () => process.env.DOUYIN_SCOPES || "user_info,video.list,data.external.item"
  },
  doudian: {
    label: "抖店",
    configured: () => configured("DOUDIAN"),
    clientKey: () => process.env.DOUDIAN_CLIENT_KEY,
    clientSecret: () => process.env.DOUDIAN_CLIENT_SECRET,
    authorizeUrl: () => process.env.DOUDIAN_AUTHORIZE_URL || "",
    tokenUrl: () => process.env.DOUDIAN_TOKEN_URL || "",
    scopes: () => process.env.DOUDIAN_SCOPES || ""
  },
  xiaohongshu: {
    label: "小红书",
    configured: () => configured("XIAOHONGSHU"),
    clientKey: () => process.env.XIAOHONGSHU_CLIENT_KEY,
    clientSecret: () => process.env.XIAOHONGSHU_CLIENT_SECRET,
    authorizeUrl: () => process.env.XIAOHONGSHU_AUTHORIZE_URL || "",
    tokenUrl: () => process.env.XIAOHONGSHU_TOKEN_URL || "",
    scopes: () => process.env.XIAOHONGSHU_SCOPES || ""
  }
};

function encryptionKey() {
  const source = process.env.TOKEN_ENCRYPTION_KEY;
  if (!source) return null;
  return crypto.createHash("sha256").update(source).digest();
}

function encrypt(value) {
  const key = encryptionKey();
  if (!key) throw new Error("缺少 TOKEN_ENCRYPTION_KEY，不能安全保存令牌");
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(JSON.stringify(value), "utf8"), cipher.final()]);
  return {
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    data: encrypted.toString("base64")
  };
}

function decrypt(payload) {
  const key = encryptionKey();
  if (!key) return null;
  const decipher = crypto.createDecipheriv("aes-256-gcm", key, Buffer.from(payload.iv, "base64"));
  decipher.setAuthTag(Buffer.from(payload.tag, "base64"));
  const clear = Buffer.concat([decipher.update(Buffer.from(payload.data, "base64")), decipher.final()]);
  return JSON.parse(clear.toString("utf8"));
}

function readTokenStore() {
  if (!fs.existsSync(tokenPath)) return {};
  return JSON.parse(fs.readFileSync(tokenPath, "utf8"));
}

function writeToken(provider, token) {
  const store = readTokenStore();
  store[provider] = encrypt(token);
  fs.writeFileSync(tokenPath, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
}

function readToken(provider) {
  const payload = readTokenStore()[provider];
  return payload ? decrypt(payload) : null;
}

function removeToken(provider) {
  const store = readTokenStore();
  delete store[provider];
  fs.writeFileSync(tokenPath, `${JSON.stringify(store, null, 2)}\n`, { mode: 0o600 });
}

function publicBaseUrl() {
  return (process.env.PUBLIC_BASE_URL || "http://127.0.0.1:8080").replace(/\/$/, "");
}

function buildAuthorizeUrl(providerName, state) {
  const provider = providers[providerName];
  if (!provider || !provider.configured()) throw new Error(`${provider?.label || providerName}尚未配置应用密钥`);
  if (!provider.authorizeUrl()) throw new Error(`${provider.label}授权地址尚未配置`);
  const url = new URL(provider.authorizeUrl());
  url.searchParams.set("client_key", provider.clientKey());
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", provider.scopes());
  url.searchParams.set("redirect_uri", `${publicBaseUrl()}/api/auth/${providerName}/callback`);
  url.searchParams.set("state", state);
  return url.toString();
}

async function exchangeCode(providerName, code) {
  const provider = providers[providerName];
  if (!provider?.configured()) throw new Error("平台应用尚未配置");
  if (!provider.tokenUrl()) throw new Error(`${provider.label}令牌接口尚未配置`);
  const body = new URLSearchParams({
    client_key: provider.clientKey(),
    client_secret: provider.clientSecret(),
    code,
    grant_type: "authorization_code"
  });
  const response = await fetch(provider.tokenUrl(), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const result = await response.json();
  if (!response.ok || result.error_code || result.code > 0) {
    throw new Error(result.description || result.message || "换取授权令牌失败");
  }
  const token = result.data || result;
  writeToken(providerName, {
    ...token,
    received_at: new Date().toISOString()
  });
  return token;
}

function connectionStatus() {
  return Object.fromEntries(Object.entries(providers).map(([name, provider]) => {
    let connected = false;
    try { connected = Boolean(readToken(name)); } catch {}
    return [name, {
      label: provider.label,
      configured: provider.configured(),
      connected,
      callbackUrl: `${publicBaseUrl()}/api/auth/${name}/callback`
    }];
  }));
}

module.exports = {
  providers,
  publicBaseUrl,
  buildAuthorizeUrl,
  exchangeCode,
  connectionStatus,
  readToken,
  removeToken
};
