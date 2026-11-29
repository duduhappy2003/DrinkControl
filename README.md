# DrinkControl 复刻版

一款克制型酒精记录 Web 应用，对标 iOS 版 DrinkControl，界面现代化、免费无内购。

- 定位：不评判、不施压、不提醒，只忠实记录并呈现数据
- 平台：H5 + PWA（可添加到主屏幕）
- 部署：Cloudflare Workers + D1（免费套餐），Git 推送自动部署
- 状态：早期开发中

详细文档见 [`docs/`](./docs)：
- [`PRD.md`](./docs/PRD.md) — 产品需求
- [`ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — 技术架构
- [`DATA_MODEL.md`](./docs/DATA_MODEL.md) — 数据模型
- [`DEPLOY-CLOUDFLARE.md`](./docs/DEPLOY-CLOUDFLARE.md) — 部署指南（主路径）

## 目录结构

```
drinkcontrol/
├── docs/          # 设计文档
├── web/           # 前端（Vue 3 + Vite + Tailwind）
├── server/        # 后端（Hono，跑在 Cloudflare Workers 上，数据库 D1）
└── deploy/        # VPS Docker 部署配置（Plan B，已弃用主路径）
```

## 开发环境准备

在你的电脑上装好：

1. **Node.js 22 LTS** — https://nodejs.org（wrangler 4 要求 ≥ 22.12）
2. **Git** — 大概率已装

装完在终端里跑一下确认：

```bash
node -v   # 应显示 v20.x.x 或更高
npm -v
git --version
```

## 启动开发环境

需要**同时**启动后端和前端（两个终端）。

### 后端（终端 1）

```bash
cd server
npm install --registry=https://registry.npmmirror.com   # 首次
cp .dev.vars.example .dev.vars                          # 首次，配置邀请码
npm run db:migrate:local                                # 首次，初始化本地 D1
npm run dev                                             # wrangler dev → http://127.0.0.1:8787
```

wrangler dev 在本地模拟 Cloudflare Workers 运行时 + D1 数据库（数据存于
`server/.wrangler/state/`，仅本机）。API 与线上行为一致。

### 前端（终端 2）

```bash
cd web
npm install --registry=https://registry.npmmirror.com   # 首次
npm run dev
```

浏览器打开 http://localhost:5173/ 就能看到应用。

前端 Vite dev server 已经配置了 `/api` 代理，会转发到本地 8787，不会有 CORS 问题。

**未登录也能用**：数据只存在你当前浏览器里；清缓存会丢，请在"设置 → 数据"里定期导出备份。

**登录后**：数据自动与服务器同步，可以在其它设备通过登录看到相同的记录。

### 邀请码

本地开发邀请码在 `server/.dev.vars` 里改（默认 `welcome123`）；线上在 Cloudflare 控制台
Worker → Settings → Variables and Secrets 里配置 `INVITE_CODES`。

- 不同邀请码用 `,` 分隔：`INVITE_CODES=alpha,beta,gamma`
- 完全开放：`INVITE_CODES=*`
- 关闭注册：留空

## 项目进度

- [x] M0：需求与架构定稿
- [x] M1a：前端可本地运行
- [x] M1b：后端 + 登录 + 云同步
- [x] M2：部署方案落地（Cloudflare Workers + D1，Git 自动部署）
- [ ] M2.5：完成首次线上部署（GitHub 推送 + Cloudflare 连接，见部署指南）
- [x] M3：PWA 化（manifest + Service Worker + 图标，静默更新，API 不缓存）
- [ ] M4：功能补齐
- [ ] M5：UI 精修

## License

MIT
