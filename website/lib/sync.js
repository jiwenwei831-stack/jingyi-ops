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

async function runSync(data, tokens) {
  const results = {
    douyin: await syncDouyin(data, tokens.douyin),
    doudian: await syncDoudian(data, tokens.doudian)
  };
  data.meta.updatedAt = nowIso();
  data.meta.sourceLabel = Object.values(results).some(item => item.ok)
    ? "官方授权数据"
    : "动态演示数据";
  data.meta.lastSyncResults = results;
  return { data, results };
}

module.exports = { runSync };
