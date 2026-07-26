# DrinkControl 复刻版

一款克制型酒精记录 Web 应用，对标 iOS 版 DrinkControl，界面现代化、免费无内购。

- 定位：不评判、不施压、不提醒，只忠实记录并呈现数据
- 平台：H5 + PWA（可添加到主屏幕）
- 状态：早期开发中

详细文档见 [`docs/`](./docs)：
- [`PRD.md`](./docs/PRD.md) — 产品需求
- [`ARCHITECTURE.md`](./docs/ARCHITECTURE.md) — 技术架构
- [`DATA_MODEL.md`](./docs/DATA_MODEL.md) — 数据模型

## 目录结构

```
drinkcontrol/
├── docs/          # 设计文档
├── web/           # 前端（Vue 3 + Vite + Tailwind）
├── server/        # 后端（Node + Hono + SQLite）
└── deploy/        # 部署配置                    — 后续添加
```

## 开发环境准备

在你的电脑上装好：

1. **Node.js 20 LTS** — https://nodejs.org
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
cp .env.example .env                                    # 首次
npm run dev
```

启动成功会看到：

```
✔ server listening on http://localhost:8787
```

后端默认监听 `8787`（**避开了 Windows 系统保留的 2923-3422 段**）。数据库文件 `server/data/app.db` 会自动创建。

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

默认邀请码是 `welcome123`（在 `server/.env` 里改）。

- 不同邀请码用 `,` 分隔：`INVITE_CODES=alpha,beta,gamma`
- 完全开放：`INVITE_CODES=*`
- 关闭注册：留空

## 项目进度

- [x] M0：需求与架构定稿
- [x] M1a：前端可本地运行
- [x] M1b：后端 + 登录 + 云同步
- [ ] M2：部署上线
- [ ] M3：PWA 化
- [ ] M4：功能补齐
- [ ] M5：UI 精修

## License

MIT
