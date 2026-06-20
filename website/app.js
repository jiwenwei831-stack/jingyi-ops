const state = {
  dashboard: null,
  filter: "全部",
  loading: false
};

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const number = value => new Intl.NumberFormat("zh-CN").format(value || 0);
const money = value => `¥${number(Math.round(value || 0))}`;
const isDemo = () => state.dashboard?.meta?.mode === "demo";
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  "\"": "&quot;",
  "'": "&#39;"
})[character]);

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
  setText("#sourceStatus", isDemo() ? "未接入真实数据" : meta.sourceLabel);
  setText("#lastUpdated", `最后更新 ${formatUpdateTime(meta.updatedAt)}`);

  const warning = $("#dataWarning");
  if (warning) warning.hidden = !isDemo();

  if (isDemo()) {
    setText("#opportunityScore", "--");
    setText("#opportunityDelta", "等待接入");
    setText("#bestOpportunity", "真实数据未连接");
    setText("#bestOpportunityNote", "请先完成抖音/抖店授权与部署，避免用演示数据做决策。");
    setText("#metricPlays", "待接入");
    setText("#metricPlayGrowth", "抖音授权后显示");
    setText("#metricFollowers", "待接入");
    setText("#metricFollowerGrowth", "账号授权后显示");
    setText("#metricGmv", "待接入");
    setText("#metricGmvGrowth", "抖店授权后显示");
    setText("#commerceDate", "等待抖店数据");
    setText("#commerceGmv", "待接入");
    setText("#commerceOrders", "待接入");
    setText("#commerceAov", "客单价待接入");
    setText("#commerceShipped", "待接入");
    setText("#commercePending", "待发货待接入");
    setText("#commerceRefund", "待接入");
    setText("#commerceRefundRate", "退款率待接入");
    setText("#commerceWithdrawable", "待接入");
    setText("#commerceExposure", "待接入");
    return;
  }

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
  if (isDemo()) {
    setText("#featureCategory", "未接入");
    setText("#featureSignal", "等待真实趋势源");
    setText("#featureTitle", "趋势雷达需要抖音/小红书真实数据");
    setText("#featureDescription", "当前只保留版面和流程。接入官方接口或每日自动导出后，这里会显示真实热门视频、作者、链接、播放、收藏和推荐理由。");
    setText("#featurePlays", "待接入");
    setText("#featureSaveGrowth", "待接入");
    setText("#featureFit", "待计算");
    setText("#featureHeat", "热度待接入");
    return;
  }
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
  if (isDemo()) {
    const demoTrends = [
      {
        rank: "01",
        category: "通勤",
        title: "通勤穿搭",
        source: "需要抖音/小红书通勤热门内容",
        note: "接入后筛选办公室、商务午餐、会议、日常出门等场景，重点看西装、衬衫、直筒裤和低饱和套装。"
      },
      {
        rank: "02",
        category: "时尚",
        title: "时尚趋势",
        source: "需要平台热门穿搭趋势与关键词",
        note: "接入后追踪当季流行廓形、颜色、材质、爆款单品和高互动标题，帮助景奕保持时尚敏感度。"
      },
      {
        rank: "03",
        category: "高级",
        title: "高级感穿搭",
        source: "需要高收藏审美内容与评论关键词",
        note: "接入后聚焦静奢、克制、无Logo、材质质感、比例和场合礼仪，服务景奕的高端KOL定位。"
      },
      {
        rank: "04",
        category: "女装穿搭",
        title: "女装穿搭",
        source: "需要女装穿搭综合热门池",
        note: "接入后汇总连衣裙、半裙、上衣、裤装、外套、套装等综合女装内容，作为每日选题母池。"
      },
      {
        rank: "05",
        category: "显瘦穿搭",
        title: "显瘦穿搭",
        source: "需要抖音/小红书真实热门视频",
        note: "接入后显示梨形、苹果型、小个子、腰线比例等高收藏选题，并按播放、收藏、评论热词排序。"
      },
      {
        rank: "06",
        category: "下午茶穿搭",
        title: "下午茶穿搭",
        source: "需要小红书笔记与抖音场景视频",
        note: "接入后筛选精致但不夸张的轻法式、针织、半裙、低饱和套装，适合景奕做生活方式内容。"
      },
      {
        rank: "07",
        category: "晚宴穿搭",
        title: "晚宴穿搭",
        source: "需要品牌活动、晚宴、VIC场景数据",
        note: "接入后聚焦明星同框、品牌晚宴、贵妇人生、珠宝克制和礼服剪裁，服务景奕高端KOL人设。"
      }
    ];
    const data = state.filter === "全部" ? demoTrends : demoTrends.filter(item => item.category === state.filter);
    $("#trendList").innerHTML = data.map(item => `
      <article class="trend-item trend-empty">
        <div class="topline"><b>${item.rank}</b><span>${item.category} · 等待接入</span></div>
        <h4>${item.title}</h4><p><strong>${item.source}</strong><br>${item.note}</p>
      </article>`).join("");
    return;
  }
  const all = state.dashboard.trends;
  const data = state.filter === "全部" ? all : all.filter(item => item.category === state.filter);
  $("#trendList").innerHTML = data.map(item => {
    const title = escapeHtml(item.title);
    const titleHtml = item.url
      ? `<a href="${escapeHtml(item.url)}" target="_blank" rel="noreferrer">${title}</a>`
      : title;
    const creator = item.creator ? ` · ${escapeHtml(item.creator)}` : "";
    return `
      <article class="trend-item">
        <div class="topline"><b>${String(item.rank).padStart(2, "0")}</b><span>${escapeHtml(item.platform)} · ${escapeHtml(item.category)} · ${escapeHtml(item.plays)}${creator}</span></div>
        <h4>${titleHtml}</h4><p>${escapeHtml(item.description)}</p>
      </article>`;
  }).join("") || `<article class="trend-item"><h4>今日该分类暂无高置信趋势</h4><p>稍后自动更新。</p></article>`;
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
  if (isDemo()) {
    $("#modelRows").innerHTML = `
      <div class="model-row"><b>晚宴/明星同框</b><i><em style="width:0%"></em></i><strong>待接入</strong></div>
      <div class="model-row"><b>通勤/显瘦改造</b><i><em style="width:0%"></em></i><strong>待接入</strong></div>
      <div class="model-row"><b>直播引流切片</b><i><em style="width:0%"></em></i><strong>待接入</strong></div>
    `;
    setText("#sevenDayPlays", "待接入");
    return;
  }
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
    if (!quiet) toast(isDemo() ? "当前仍是演示流程，真实数据未接入" : "动态数据已载入");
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
    const result = await api("/api/sync", { method: "POST", body: "{}" });
    state.dashboard = result.data;
    renderAll();
    const ok = Object.values(result.results || {}).some(item => item.ok);
    toast(ok ? "已同步抖音 / 小红书真实数据" : "还缺平台授权或数据接口地址");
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
