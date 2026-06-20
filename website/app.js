const state = {
  dashboard: null,
  filter: "全部",
  loading: false
};

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const number = value => new Intl.NumberFormat("zh-CN").format(value || 0);
const money = value => `¥${number(Math.round(value || 0))}`;

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `请求失败 (${response.status})`);
  return body;
}

function formatUpdateTime(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "未知" : new Intl.DateTimeFormat("zh-CN", {
    month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
  }).format(date);
}

function setText(selector, value) {
  const element = $(selector);
  if (element) element.textContent = value;
}

function renderSummary() {
  const { meta, summary, commerce } = state.dashboard;
  setText("#sourceStatus", meta.sourceLabel);
  setText("#lastUpdated", `最后更新 ${formatUpdateTime(meta.updatedAt)}`);
  setText("#opportunityScore", summary.opportunityScore);
  setText("#opportunityDelta", `较昨日 +${summary.opportunityDelta}`);
  setText("#bestOpportunity", summary.bestOpportunity);
  setText("#bestOpportunityNote", summary.bestOpportunityNote);
  setText("#metricPlays", `${(summary.totalPlays / 10000).toFixed(1)}万`);
  setText("#metricPlayGrowth", `↑ ${summary.playGrowth}%`);
  setText("#metricFollowers", number(summary.newFollowers));
  setText("#metricFollowerGrowth", `↑ ${summary.followerGrowth}%`);
  setText("#metricGmv", money(summary.gmv));
  setText("#metricGmvGrowth", `↑ ${summary.gmvGrowth}%`);
  setText("#commerceDate", `昨日 · ${commerce.date.slice(5).replace("-", "月")}日`);
  setText("#commerceGmv", money(commerce.gmv));
  setText("#commerceOrders", number(commerce.orders));
  setText("#commerceAov", `客单价 ${money(commerce.averageOrderValue)}`);
  setText("#commerceShipped", number(commerce.shipped));
  setText("#commercePending", `待发货 ${number(commerce.pendingShipment)}`);
  setText("#commerceRefund", money(commerce.refundAmount));
  setText("#commerceRefundRate", `退款率 ${commerce.refundRate}%`);
  setText("#commerceWithdrawable", money(commerce.withdrawable));
  setText("#commerceExposure", `${(commerce.exposure / 10000).toFixed(1)}万`);
}

function renderFeature() {
  const item = state.dashboard.featureTrend;
  setText("#featureCategory", item.category);
  setText("#featureSignal", item.signal);
  setText("#featureTitle", item.title);
  setText("#featureDescription", item.description);
  setText("#featurePlays", item.plays);
  setText("#featureSaveGrowth", item.saveGrowth);
  setText("#featureFit", item.fit);
  setText("#featureHeat", `热度 ${item.heat}`);
}

function renderTrends() {
  const all = state.dashboard.trends;
  const data = state.filter === "全部" ? all : all.filter(item => item.category === state.filter);
  $("#trendList").innerHTML = data.map(item => `
    <article class="trend-item">
      <div class="topline"><b>${String(item.rank).padStart(2, "0")}</b><span>${item.platform} · ${item.category} · ${item.plays}</span></div>
      <h4>${item.title}</h4><p>${item.description}</p>
    </article>`).join("") || `<article class="trend-item"><h4>今日该分类暂无高置信趋势</h4><p>稍后自动更新。</p></article>`;
}

function renderOutfits() {
  $("#outfitGrid").innerHTML = state.dashboard.outfits.map((item, index) => `
    <article class="outfit-card">
      <button title="收藏方案" data-save-outfit="${item.id}">${item.saved ? "♥" : "♡"}</button>
      <div class="outfit-figure"></div>
      <div class="outfit-overlay"><span>${String(index + 1).padStart(2, "0")} · ${item.scene}</span><h3>${item.name}</h3><p>${item.pieces}</p></div>
    </article>`).join("");
}

function renderVideos() {
  $("#videoList").innerHTML = state.dashboard.videos.map((item, index) => `
    <article class="video-row">
      <span class="video-number">${String(index + 1).padStart(2, "0")}</span>
      <div class="video-thumb">${item.symbol}</div>
      <div class="video-copy"><h3>${item.title}</h3><p>${item.concept}</p><div class="video-meta"><span>#${item.category}</span><span>${item.duration}</span><span>AI脚本已完成</span></div></div>
      <button class="approve-button ${item.approved ? "approved" : ""}" data-approve="${item.id}">${item.approved ? "✓ 已批准" : "审核通过"}</button>
    </article>`).join("");
  updateApprovalSummary();
}

function renderModels() {
  const models = state.dashboard.analytics.models;
  $("#modelRows").innerHTML = models.map(model => `
    <div class="model-row"><b>${model.name}</b><i><em style="width:${model.score}%"></em></i><strong>${model.score}</strong></div>
  `).join("");
  setText("#sevenDayPlays", `${(state.dashboard.analytics.sevenDayPlays / 10000).toFixed(0)}万`);
}

function updateApprovalSummary() {
  const count = state.dashboard.videos.filter(item => item.approved).length;
  const pending = state.dashboard.videos.length - count;
  setText("#approvedCount", count);
  setText("#pendingCount", pending);
  setText("#metricPending", pending);
  $("#approvalProgress").style.width = `${count * 10}%`;
}

function renderAll() {
  renderSummary();
  renderFeature();
  renderTrends();
  renderOutfits();
  renderVideos();
  renderModels();
}

let toastTimer;
function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => element.classList.remove("show"), 2800);
}

async function loadDashboard({ quiet = false } = {}) {
  try {
    state.dashboard = await api("/api/dashboard");
    renderAll();
    if (!quiet) toast("动态数据已载入");
  } catch (error) {
    setText("#sourceStatus", "数据服务离线");
    toast(`无法读取数据：${error.message}`);
  }
}

$$(".filter").forEach(button => button.addEventListener("click", () => {
  $$(".filter").forEach(item => item.classList.remove("active"));
  button.classList.add("active");
  state.filter = button.dataset.filter;
  renderTrends();
}));

$("#videoList").addEventListener("click", async event => {
  const button = event.target.closest("[data-approve]");
  if (!button || state.loading) return;
  const video = state.dashboard.videos.find(item => item.id === button.dataset.approve);
  if (!video) return;
  state.loading = true;
  try {
    const updated = await api(`/api/videos/${video.id}`, {
      method: "PATCH",
      body: JSON.stringify({ approved: !video.approved })
    });
    Object.assign(video, updated);
    renderVideos();
    toast(video.approved ? "已保存到后端候选队列，仍需账号管理员最终确认" : "已从后端撤回批准");
  } catch (error) {
    toast(`保存失败：${error.message}`);
  } finally {
    state.loading = false;
  }
});

$("#outfitGrid").addEventListener("click", async event => {
  const button = event.target.closest("[data-save-outfit]");
  if (!button || state.loading) return;
  const outfit = state.dashboard.outfits.find(item => item.id === button.dataset.saveOutfit);
  if (!outfit) return;
  state.loading = true;
  try {
    const updated = await api(`/api/outfits/${outfit.id}`, {
      method: "PATCH",
      body: JSON.stringify({ saved: !outfit.saved })
    });
    Object.assign(outfit, updated);
    renderOutfits();
    toast(outfit.saved ? "穿搭收藏已保存到后端" : "已取消收藏");
  } catch (error) {
    toast(`保存失败：${error.message}`);
  } finally {
    state.loading = false;
  }
});

$("#refreshButton").addEventListener("click", async event => {
  if (state.loading) return;
  const button = event.currentTarget;
  state.loading = true;
  button.classList.add("loading");
  button.disabled = true;
  try {
    state.dashboard = await api("/api/refresh", { method: "POST", body: "{}" });
    renderAll();
    toast("后端已刷新今日动态数据");
  } catch (error) {
    toast(`刷新失败：${error.message}`);
  } finally {
    button.classList.remove("loading");
    button.disabled = false;
    state.loading = false;
  }
});

$("#regenerateOutfits").addEventListener("click", async () => {
  if (state.loading) return;
  state.loading = true;
  try {
    state.dashboard.outfits = await api("/api/outfits/regenerate", { method: "POST", body: "{}" });
    renderOutfits();
    toast("后端已重新排序10套穿搭");
  } catch (error) {
    toast(`生成失败：${error.message}`);
  } finally {
    state.loading = false;
  }
});

$("#menuButton").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
$$(".side-nav a").forEach(link => link.addEventListener("click", () => {
  $$(".side-nav a").forEach(item => item.classList.remove("active"));
  link.classList.add("active");
  $("#sidebar").classList.remove("open");
}));

const date = new Intl.DateTimeFormat("zh-CN", { month: "long", day: "numeric", weekday: "long" }).format(new Date());
setText("#todayLabel", `${date} · DAILY BRIEFING`);
loadDashboard({ quiet: true });
