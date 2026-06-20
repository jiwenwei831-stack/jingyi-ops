function nowIso() {
  return new Date().toISOString();
}

const allowedCategories = new Set(["通勤", "时尚", "高级", "女装穿搭", "显瘦穿搭", "下午茶穿搭", "晚宴穿搭"]);

function text(value, fallback = "") {
  return String(value ?? fallback).replace(/\s+/g, " ").trim();
}

function numberText(value) {
  if (typeof value === "number") {
    if (value >= 10000) return `${(value / 10000).toFixed(value >= 100000 ? 0 : 1)}万`;
    return String(value);
  }
  return text(value, "已同步");
}

function pick(item, keys, fallback = "") {
  for (const key of keys) {
    if (item && item[key] !== undefined && item[key] !== null && text(item[key])) return item[key];
  }
  return fallback;
}

function score(item) {
  const plays = Number(pick(item, ["plays", "play_count", "view_count", "播放量"], 0)) || 0;
  const likes = Number(pick(item, ["likes", "digg_count", "like_count", "点赞"], 0)) || 0;
  const saves = Number(pick(item, ["saves", "collect_count", "收藏"], 0)) || 0;
  const comments = Number(pick(item, ["comments", "comment_count", "评论"], 0)) || 0;
  return plays + likes * 8 + saves * 12 + comments * 20;
}

function normalizeItems(raw, platform) {
  const list = Array.isArray(raw)
    ? raw
    : raw?.data?.list || raw?.data?.items || raw?.items || raw?.list || raw?.videos || raw?.notes || [];

  return list
    .map((item, index) => {
      const category = text(pick(item, ["category", "分类", "tag"], "女装穿搭"));
      const title = text(pick(item, ["title", "标题", "desc", "description", "内容"], ""));
      if (!title) return null;
      return {
        id: `${platform}-${Date.now()}-${index + 1}`,
        rank: index + 1,
        category: allowedCategories.has(category) ? category : "女装穿搭",
        platform: platform === "douyin" ? "抖音" : "小红书",
        title: title.slice(0, 90),
        description: text(pick(item, ["description", "描述", "summary", "desc"], "来自官方/授权数据源的实时内容。")).slice(0, 180),
        plays: numberText(pick(item, ["plays", "play_count", "view_count", "heat", "播放量", "热度"], "已同步")),
        url: text(pick(item, ["url", "link", "share_url", "链接"], "")).slice(0, 500),
        creator: text(pick(item, ["creator", "author", "nickname", "user_name", "作者", "账号"], "")).slice(0, 60),
        _score: score(item)
      };
    })
    .filter(Boolean)
    .sort((a, b) => b._score - a._score)
    .map((item, index) => {
      const { _score, ...clean } = item;
      clean.rank = index + 1;
      return clean;
    });
}

async function fetchJson(url, token, providerName) {
  const headers = { "Accept": "application/json" };
  const accessToken = token?.access_token || token?.accessToken;
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
  const response = await fetch(url, { headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(`${providerName}数据接口失败：${body.message || body.error || response.status}`);
  }
  return body;
}

function applyTrends(data, providerName, trends) {
  if (!trends.length) return false;
  const other = (data.trends || []).filter(item => item.platform !== (providerName === "douyin" ? "抖音" : "小红书"));
  const merged = [...trends, ...other]
    .slice(0, 30)
    .map((item, index) => ({ ...item, rank: index + 1 }));
  data.trends = merged;
  const first = merged[0];
  data.featureTrend = {
    category: first.category,
    signal: `${first.platform}实时同步`,
    title: first.title,
    description: first.description,
    plays: first.plays,
    saveGrowth: "待平台返回",
    fit: "高",
    heat: 95
  };
  data.meta.mode = "live";
  data.meta.sourceLabel = "抖音 / 小红书授权数据";
  return true;
}

async function syncDouyin(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  if (!process.env.DOUYIN_DATA_URL) {
    data.meta.douyinLastSync = nowIso();
    return { ok: false, reason: "missing_DOUYIN_DATA_URL", hint: "已授权，但还没有配置抖音数据接口地址" };
  }
  const raw = await fetchJson(process.env.DOUYIN_DATA_URL, token, "抖音");
  const trends = normalizeItems(raw, "douyin");
  applyTrends(data, "douyin", trends);
  data.meta.douyinLastSync = nowIso();
  return { ok: true, mode: "live_api", count: trends.length };
}

async function syncDoudian(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  // 正式接口映射放在这里：订单、售后、履约和商品只读数据。
  data.meta.doudianLastSync = nowIso();
  return { ok: true, mode: "authorized_adapter_ready" };
}

async function syncXiaohongshu(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  if (!process.env.XIAOHONGSHU_DATA_URL) {
    data.meta.xiaohongshuLastSync = nowIso();
    return { ok: false, reason: "missing_XIAOHONGSHU_DATA_URL", hint: "已授权，但还没有配置小红书数据接口地址" };
  }
  const raw = await fetchJson(process.env.XIAOHONGSHU_DATA_URL, token, "小红书");
  const trends = normalizeItems(raw, "xiaohongshu");
  applyTrends(data, "xiaohongshu", trends);
  data.meta.xiaohongshuLastSync = nowIso();
  return { ok: true, mode: "live_api", count: trends.length };
}

async function runSync(data, tokens) {
  const results = {
    douyin: await syncDouyin(data, tokens.douyin),
    doudian: await syncDoudian(data, tokens.doudian),
    xiaohongshu: await syncXiaohongshu(data, tokens.xiaohongshu)
  };
  data.meta.updatedAt = nowIso();
  data.meta.sourceLabel = Object.values(results).some(item => item.ok)
    ? "官方授权数据"
    : "动态演示数据";
  data.meta.lastSyncResults = results;
  return { data, results };
}

module.exports = { runSync };
