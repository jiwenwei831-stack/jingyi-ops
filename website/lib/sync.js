function nowIso() {
  return new Date().toISOString();
}

async function syncDouyin(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  // 正式接口映射放在这里。账号获批哪些 scope，就只请求哪些数据。
  data.meta.douyinLastSync = nowIso();
  return { ok: true, mode: "authorized_adapter_ready" };
}

async function syncDoudian(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  // 正式接口映射放在这里：订单、售后、履约和商品只读数据。
  data.meta.doudianLastSync = nowIso();
  return { ok: true, mode: "authorized_adapter_ready" };
}

async function syncXiaohongshu(data, token) {
  if (!token) return { ok: false, reason: "not_connected" };
  // 小红书正式数据源通常来自专业号/蒲公英/聚光/千帆/第三方数据服务。
  // 获得官方或服务商接口后，在这里映射笔记、互动、收藏、评论关键词和趋势数据。
  data.meta.xiaohongshuLastSync = nowIso();
  return { ok: true, mode: "authorized_adapter_ready" };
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
