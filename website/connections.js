const grid = document.querySelector("#connectionGrid");
const readiness = document.querySelector("#readiness");
const syncNow = document.querySelector("#syncNow");
const syncResult = document.querySelector("#syncResult");

async function request(path, options) {
  const response = await fetch(path, options);
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || "请求失败");
  return body;
}

function renderCard(name, item) {
  const descriptions = {
    douyin: "用于读取获批范围内的账号、作品、播放和互动数据。",
    doudian: "用于读取获批范围内的订单、售后、商品与履约数据。",
    xiaohongshu: "用于接入专业号、蒲公英/聚光/千帆或合规第三方服务提供的笔记、互动、收藏与趋势数据。"
  };
  const description = descriptions[name] || "用于读取获批范围内的平台数据。";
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
    const providers = Object.entries(data).filter(([name, item]) => item && item.callbackUrl && name !== "publicBaseUrl" && name !== "productionReady");
    readiness.textContent = data.productionReady
      ? `生产域名已就绪：${data.publicBaseUrl}`
      : `当前仍是本地开发地址：${data.publicBaseUrl}。正式平台授权需要公网 HTTPS 域名。`;
    grid.innerHTML = providers.map(([name, item]) => renderCard(name, item)).join("");
  } catch (error) {
    readiness.textContent = `无法读取连接状态：${error.message}`;
  }
}

grid.addEventListener("click", async event => {
  const button = event.target.closest("[data-disconnect]");
  if (!button) return;
  const labels = { douyin: "抖音", doudian: "抖店", xiaohongshu: "小红书" };
  if (!confirm(`确定解除${labels[button.dataset.disconnect] || button.dataset.disconnect}授权吗？`)) return;
  await request(`/api/connections/${button.dataset.disconnect}`, { method: "DELETE" });
  await load();
});

load();

syncNow?.addEventListener("click", async () => {
  syncNow.disabled = true;
  syncResult.textContent = "正在同步平台数据…";
  try {
    const data = await request("/api/sync", { method: "POST", headers: { "Content-Type": "application/json" }, body: "{}" });
    const summary = Object.entries(data.results || {}).map(([name, result]) => {
      const label = { douyin: "抖音", doudian: "抖店", xiaohongshu: "小红书" }[name] || name;
      if (result.ok) return `${label}：已同步 ${result.count ?? 0} 条`;
      return `${label}：${result.hint || result.reason || "未同步"}`;
    }).join("；");
    syncResult.textContent = summary || "暂无同步结果";
    await load();
  } catch (error) {
    syncResult.textContent = `同步失败：${error.message}`;
  } finally {
    syncNow.disabled = false;
  }
});
