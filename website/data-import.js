const $ = selector => document.querySelector(selector);

const headerMap = new Map([
  ["rank", "rank"], ["排名", "rank"],
  ["category", "category"], ["分类", "category"], ["方向", "category"],
  ["platform", "platform"], ["平台", "platform"], ["来源", "platform"],
  ["title", "title"], ["标题", "title"], ["内容", "title"], ["视频标题", "title"], ["笔记标题", "title"],
  ["description", "description"], ["描述", "description"], ["简介", "description"], ["summary", "description"], ["推荐理由", "description"],
  ["plays", "plays"], ["播放量", "plays"], ["播放", "plays"], ["热度", "plays"], ["收藏量", "plays"], ["互动量", "plays"],
  ["url", "url"], ["链接", "url"], ["link", "url"], ["视频链接", "url"], ["笔记链接", "url"],
  ["creator", "creator"], ["作者", "creator"], ["账号", "creator"], ["达人", "creator"], ["博主", "creator"]
]);

function setResult(message) {
  $("#importResult").textContent = message;
}

function toast(message) {
  const element = $("#toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => element.classList.remove("show"), 2800);
}

function parseCsvLine(line) {
  const cells = [];
  let value = "";
  let quoted = false;
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    const next = line[index + 1];
    if (character === "\"" && quoted && next === "\"") {
      value += "\"";
      index += 1;
    } else if (character === "\"") {
      quoted = !quoted;
    } else if (character === "," && !quoted) {
      cells.push(value.trim());
      value = "";
    } else {
      value += character;
    }
  }
  cells.push(value.trim());
  return cells;
}

function normalizeHeader(cell) {
  return headerMap.get(String(cell || "").trim()) || String(cell || "").trim();
}

function parseCsv(text) {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map(line => line.trim())
    .filter(Boolean);

  if (!lines.length) throw new Error("CSV 内容为空");
  const first = parseCsvLine(lines[0]);
  const knownHeaders = first.filter(cell => headerMap.has(cell) || headerMap.has(cell.toLowerCase())).length;
  const fallbackHeaders = ["category", "platform", "title", "description", "plays", "url", "creator"];
  const headers = knownHeaders >= 2
    ? first.map(cell => normalizeHeader(cell) || cell.toLowerCase())
    : fallbackHeaders;
  const dataLines = knownHeaders >= 2 ? lines.slice(1) : lines;

  const rows = dataLines.map((line, index) => {
    const cells = parseCsvLine(line);
    const row = {};
    headers.forEach((header, cellIndex) => {
      row[header] = cells[cellIndex] || "";
    });
    row.rank = row.rank || index + 1;
    return row;
  }).filter(row => row.title || row.标题 || row.content || row.内容);

  if (!rows.length) throw new Error("没有识别到有效标题行");
  return rows;
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `请求失败 (${response.status})`);
  return body;
}

$("#fillTemplate").addEventListener("click", () => {
  $("#trendCsv").value = [
    "分类,平台,标题,描述,播放量,链接,作者",
    "显瘦穿搭,抖音,把真实标题粘在这里,把真实视频推荐理由或内容概述粘在这里,真实播放量,真实链接,真实作者",
    "下午茶穿搭,小红书,把真实标题粘在这里,把真实笔记内容概述粘在这里,真实收藏/互动量,真实链接,真实博主",
    "晚宴穿搭,抖音,把真实标题粘在这里,把真实晚宴/品牌活动视频概述粘在这里,真实播放量,真实链接,真实作者"
  ].join("\n");
  setResult("模板已填入。请把示例文字替换成你从后台导出的真实数据。");
});

$("#importTrends").addEventListener("click", async () => {
  const button = $("#importTrends");
  button.disabled = true;
  try {
    const trends = parseCsv($("#trendCsv").value);
    const dashboard = await api("/api/import/trends", {
      method: "POST",
      body: JSON.stringify({ trends })
    });
    setResult(`导入成功：${dashboard.trends.length} 条真实趋势数据。\n首页已切换为「${dashboard.meta.sourceLabel}」。\n现在可以返回运营中台查看今日趋势雷达。`);
    toast("真实数据已导入");
  } catch (error) {
    setResult(`导入失败：${error.message}`);
    toast("导入失败，请检查 CSV");
  } finally {
    button.disabled = false;
  }
});
