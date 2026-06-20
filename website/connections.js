const grid = document.querySelector("#connectionGrid");
const readiness = document.querySelector("#readiness");

async function request(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "请求失败");
  return body;
}

function renderCard(name, item) {
  const description = name === "douyin"
    ? "用于读取获批范围内的账号、作品和互动数据。"
    : "用于读取获批范围内的订单、售后、商品与履约数据。";
  let action = `<a href="/api/auth/${name}/start">连接${item.label}</a>`;
  if (!item.configured) action = `<button disabled>等待配置 App Key</button>`;
  if (item.connected) action = `<button data-disconnect="${name}">解除授权</button>`;
  return `<article class="connection-card">
    <h2>${item.label}</h2>
    <span class="status-pill ${item.connected ? "connected" : ""}">${item.connected ? "已连接" : item.configured ? "可授权" : "未配置"}</span>
    <p>${description}</p>
    <div class="callback">${item.callbackUrl}</div>
    <div class="connection-actions">${action}</div>
  </article>`;
}

async function load() {
  try {
    const data = await request("/api/connections");
    readiness.textContent = data.productionReady
      ? `生产域名已就绪：${data.publicBaseUrl}`
      : `当前仍是本地开发地址：${data.publicBaseUrl}。正式平台授权需要公网 HTTPS 域名。`;
    grid.innerHTML = renderCard("douyin", data.douyin) + renderCard("doudian", data.doudian);
  } catch (error) {
    readiness.textContent = `无法读取连接状态：${error.message}`;
  }
}

grid.addEventListener("click", async event => {
  const button = event.target.closest("[data-disconnect]");
  if (!button) return;
  if (!confirm(`确定解除${button.dataset.disconnect === "douyin" ? "抖音" : "抖店"}授权吗？`)) return;
  await request(`/api/connections/${button.dataset.disconnect}`, { method: "DELETE" });
  await load();
});

load();
