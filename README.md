# 女装热榜 iOS App

一个原生 SwiftUI MVP，每天查看女装 Top 10，并在本地时间早上 8:00 提醒用户。

## 景奕 AI 运营中台 Web 版本

`website/` 中包含无需构建工具的响应式 PWA 网站。它按照《景奕自动化流程SOP》实现趋势雷达、10套穿搭、视频人工审批、账号增长与店铺经营日报原型。进入该目录运行静态服务器即可：

```bash
cd website
node server.js
```

随后访问 `http://localhost:8080`。页面数据通过 `/api/dashboard` 动态读取，视频审批与穿搭收藏会写回 `website/data/dashboard.json`。

当前后端使用动态演示数据。真实上线时，应在服务端增加抖音开放平台、小红书开放平台和抖店授权适配器，通过环境变量保存密钥，不能把凭据写入前端。发布动作必须保留人工最终确认。

### 平台授权准备

复制 `.env.example` 中的变量到部署平台的安全环境变量。不要提交真实密钥到代码仓库。访问 `/connections.html` 查看抖音、抖店和小红书的配置、回调地址及连接状态。后端会以 AES-256-GCM 加密保存授权令牌，并在每天 07:30 尝试同步官方数据。

正式域名规划为 `https://ops.grzoe.com`：

```text
抖音回调：https://ops.grzoe.com/api/auth/douyin/callback
抖店回调：https://ops.grzoe.com/api/auth/doudian/callback
小红书回调：https://ops.grzoe.com/api/auth/xiaohongshu/callback
隐私政策：https://ops.grzoe.com/privacy.html
用户协议：https://ops.grzoe.com/terms.html
```

小红书真实数据接入需要使用官方开放能力、专业号/商业化后台、蒲公英/聚光/千帆或合规第三方数据服务提供的接口与授权。不要在生产环境使用绕过登录、模拟用户行为或违反平台条款的抓取方式。

项目包含 `Dockerfile` 与 `render.yaml`，可部署到支持长期运行和持久磁盘的容器服务。生产环境必须为 `website/data/` 配置持久存储，否则服务重启后授权令牌和审批状态可能丢失。

## 已实现

- Top 10 榜单列表与下拉刷新
- 点击条目打开对应抖音页面
- 每天早上 8:00 本地通知
- 远程 JSON 数据源
- 接口不可用时自动展示 10 个热门主题入口

## 运行

1. 使用 Xcode 15 或更高版本打开 `WomenswearTop10.xcodeproj`
2. 在项目的 Signing & Capabilities 中选择你的 Apple Developer Team
3. 选择 iPhone 模拟器或真机，点击 Run
4. 首次启动时允许通知

当前工程部署目标为 iOS 17。

## 接入真实榜单

编辑 `WomenswearTop10/Services/FeedService.swift` 中的 `endpoint`。接口需返回：

```json
{
  "updatedAt": "2026-06-19T08:00:00Z",
  "sourceNote": "最近 24 小时女装热门内容",
  "items": [
    {
      "id": "video-1",
      "rank": 1,
      "title": "视频标题",
      "creator": "作者账号",
      "summary": "内容简介",
      "recommendation": "推荐理由",
      "url": "https://www.douyin.com/video/...",
      "coverURL": null,
      "heatText": "128.6万赞"
    }
  ]
}
```

抖音没有面向普通开发者稳定开放的“女装实时 Top 10”公共接口。正式发布时，应使用获得授权的数据服务或自有后端整理公开数据，并遵守平台条款；不要把抓取逻辑放在 iOS 客户端中。
