# 技术架构文档

> 版本：v0.1（初稿）
> 更新日期：2026-07-25

---

## 1. 设计原则

针对本项目的约束（作者小白、单人 VPS 2C2G 境外、无内购、需长期低成本维护），架构的第一优先级是**可维护性**，第二是**部署简单**，第三是**性能**。

具体体现为：
- **单一语言（JavaScript/TypeScript）**：前后端都用一种语言，学习曲线只有一条
- **一台机器一把梭**：不依赖任何第三方 SaaS（除了域名和证书），所有服务在一台 VPS 上
- **文件即数据库**：SQLite 一个文件就是整个数据库，备份 = scp 文件
- **配置即代码**：所有部署配置写进代码仓库，重装机器 = git clone + docker compose up
- **本地优先**：前端能独立运行（离线也能用），服务器只是同步中转

## 2. 技术选型

### 2.1 前端

| 项目 | 选型 | 版本 | 理由 |
|---|---|---|---|
| 构建工具 | Vite | 最新 | 启动快、配置少、Vue 官方推荐 |
| 框架 | Vue 3 (Composition API + `<script setup>`) | 3.x | 语法接近直觉、中文文档最全 |
| 语言 | TypeScript | 5.x | 有类型提示，AI 辅助编程效果更好，防低级错误 |
| 路由 | Vue Router | 4.x | 官方方案 |
| 状态管理 | Pinia | 2.x | 官方推荐，比 Vuex 简单 |
| 样式 | Tailwind CSS | 3.x | 原子化，不写 CSS 文件，改样式即改 class |
| 图标 | Lucide (via `lucide-vue-next`) | — | 现代、免费、图标齐 |
| 图表 | ECharts (via `vue-echarts`) | 5.x | 中文文档全、图表种类多 |
| 日期 | dayjs | — | 轻量，API 类似 moment.js |
| HTTP | 原生 fetch | — | 现代浏览器自带，不再引 axios |
| 本地存储 | IndexedDB (via `dexie`) | — | 比 localStorage 强大，适合结构化数据 |
| PWA | `vite-plugin-pwa` | — | 一个插件搞定 manifest + service worker |

### 2.2 后端

| 项目 | 选型 | 版本 | 理由 |
|---|---|---|---|
| 运行时 | Node.js | 20 LTS | 长期支持版本，稳定 |
| Web 框架 | Hono | 4.x | 轻量、性能好、TypeScript 原生 |
| ORM | Drizzle | 最新 | 类型安全、SQL 感强、迁移简单 |
| 数据库 | SQLite (via `better-sqlite3`) | — | 单文件、零运维、性能足够 |
| 鉴权 | 自写 session（cookie + DB 存 session id） | — | 依赖少、逻辑透明 |
| 密码哈希 | `@node-rs/argon2` | — | 现代密码学标准 |
| 数据校验 | Zod | — | 与 Drizzle 生态互通 |

### 2.3 部署与运维

| 项目 | 选型 | 理由 |
|---|---|---|
| 容器化 | Docker + Docker Compose | 环境隔离，重装不重配 |
| 反向代理 & HTTPS | **OpenResty（由 1Panel 面板管理）** | 用户 VPS 已有的技术栈；1Panel 一键申请/续期 Let's Encrypt 证书 |
| 进程管理 | Docker 自身重启策略 | 不需要 PM2 |
| 日志 | Docker logs + 定期归档脚本 | 简单够用 |
| 备份 | cron 定时把 SQLite 文件 rsync 到备份位置 | 简单可靠 |
| 监控 | 无（初期） | 用户量大了再引 Uptime Kuma 之类 |

## 3. 系统架构图

```
┌─────────────────────────────────────────────────────────────┐
│                        用户设备                              │
│  ┌────────────────┐  ┌────────────────┐  ┌────────────────┐│
│  │  桌面浏览器     │  │  手机浏览器     │  │  已安装的 PWA   ││
│  └────────┬───────┘  └────────┬───────┘  └────────┬───────┘│
└───────────┼──────────────────┼──────────────────┼──────────┘
            │                  │                  │
            └──────────────────┼──────────────────┘
                               │ HTTPS
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                  RackNerd VPS (2C2G)                        │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐│
│  │  OpenResty (由 1Panel 管理)                             ││
│  │  · HTTPS 证书（Let's Encrypt，1Panel 一键申请/续期）    ││
│  │  · 反向代理                                              ││
│  └──┬────────────────────────────────┬────────────────────┘│
│     │ /api/* → 127.0.0.1:8787         │ 其它 → 127.0.0.1:8080│
│     ▼                                 ▼                       │
│  ┌────────────────────┐         ┌───────────────────────┐  │
│  │  server (Docker)   │         │  web (Docker)          │  │
│  │  Node + Hono       │         │  nginx + Vue 打包产物   │  │
│  └─────────┬──────────┘         └───────────────────────┘  │
│            │                                                 │
│            ▼                                                 │
│  ┌────────────────────┐                                     │
│  │  SQLite 文件        │                                     │
│  │  ./data/app.db      │                                     │
│  └────────────────────┘                                     │
└─────────────────────────────────────────────────────────────┘
```

## 4. 目录结构

```
drinkcontrol/
├── docs/                    # 文档（当前所在位置）
│   ├── PRD.md
│   ├── ARCHITECTURE.md
│   └── DATA_MODEL.md
├── web/                     # 前端项目
│   ├── src/
│   │   ├── main.ts
│   │   ├── App.vue
│   │   ├── router/          # 路由配置
│   │   ├── views/           # 页面组件（对应 PRD 中 P-01..P-11）
│   │   ├── components/      # 通用组件
│   │   ├── stores/          # Pinia stores
│   │   ├── composables/     # Vue 组合式函数
│   │   ├── db/              # IndexedDB (Dexie) 定义
│   │   ├── api/             # 与后端交互
│   │   ├── utils/           # 工具函数（计算酒精单位等）
│   │   └── assets/          # 图片、字体等
│   ├── public/              # 静态资源、PWA icons
│   ├── index.html
│   ├── vite.config.ts
│   ├── tailwind.config.js
│   ├── tsconfig.json
│   └── package.json
├── server/                  # 后端项目
│   ├── src/
│   │   ├── index.ts         # 入口
│   │   ├── routes/          # API 路由
│   │   ├── db/              # Drizzle schema + 迁移
│   │   ├── middleware/      # 鉴权等中间件
│   │   └── utils/
│   ├── drizzle/             # 数据库迁移文件
│   ├── tsconfig.json
│   └── package.json
├── deploy/                  # 部署相关
│   ├── docker-compose.yml
│   ├── Dockerfile.server
│   ├── Dockerfile.web
│   ├── Caddyfile
│   └── backup.sh
├── .github/                 # GitHub Actions（可选）
│   └── workflows/
├── .gitignore
├── README.md
└── LICENSE
```

## 5. 数据流

### 5.1 未登录用户
- 所有读写只走前端 IndexedDB
- 完全离线可用
- 数据不出用户设备

### 5.2 已登录用户
- 前端仍用 IndexedDB 作为主存储（保证响应速度、离线可用）
- 每次写操作后异步 POST 到服务器（后台同步）
- 启动时从服务器拉最新数据，与本地 merge（以 `updated_at` 时间戳解决冲突，last-write-wins）
- 冲突策略先简单化，未来必要时再引入更复杂的 CRDT 或版本号方案

### 5.3 从未登录到登录的迁移
- 首次登录后，把本地 IndexedDB 中已有的数据一次性上传到服务器
- 之后转入同步模式

## 6. 关键决策的取舍说明

**为什么不用 Nuxt / Next 这种全栈框架？**
它们更适合内容型网站（SEO 场景）。本产品是 App 形态，纯客户端渲染更简单，也让前后端解耦、便于将来做小程序版。

**为什么不用 Supabase / Firebase？**
一是要绑定第三方服务，二是免费额度上限之后要付费，三是数据不在自己手里。用户上万才可能真需要它们，而那时项目已经跑通了。

**为什么用 SQLite 而不是 Postgres？**
2C2G 服务器上，SQLite 对本项目性能远超需求（记录写入频率低，读多写少）。Postgres 需要额外的进程、内存、运维。等有并发问题再迁，Drizzle 换 dialect 改动很小。

**为什么用 OpenResty 而不是 Caddy？**
用户 VPS 上已经装了 1Panel 面板，面板通过 OpenResty 统一管理所有网站。复用现有反代 = 少一个孤立组件、少一份配置心智、少一个占用 80/443 的进程。1Panel 也提供 Let's Encrypt 一键申请/续期的图形化操作，对小白友好度不输 Caddy。

**为什么不用 K8s / Kubernetes？**
一台 2C2G 机器上跑 K8s 是自杀行为。Docker Compose 完全够用。

## 7. 依赖第三方服务

**必需（免费）**：
- 域名 DNS（你的域名注册商）
- Let's Encrypt（Caddy 自动使用，免费）
- GitHub（代码托管）

**不使用**：
- 任何 BaaS（Supabase、Firebase）
- 任何 CDN（初期用户少，直连 VPS 够用）
- 任何监控/分析服务

## 8. 安全基线

- HTTPS 全站强制
- 密码用 Argon2id 哈希（不存明文）
- Session ID 用密码学安全随机数生成
- Cookie 加 `HttpOnly` + `Secure` + `SameSite=Lax`
- SQL 全走 Drizzle 参数化查询（无注入风险）
- 输入用 Zod 校验
- 用户上传（如果有）严格白名单文件类型
- 定期备份 SQLite 文件到 VPS 之外（可选：rclone 到你自己的对象存储）

## 9. 开发环境要求

小白视角需要在**本机**装什么：

1. **Node.js 20 LTS**（[nodejs.org](https://nodejs.org)）
2. **Git**（大概率已装）
3. **VS Code**（推荐，装 Vue、Tailwind CSS 官方插件）
4. 一个能连 VPS 的 SSH 客户端（Windows Terminal 自带的 ssh 就行）

不需要装 Docker、SQLite CLI、任何数据库软件——这些都在 VPS 上跑。

## 10. 后续演进方向（当前不做，仅记录）

- **小程序适配**：如果决定做，用 uni-app 重新打包前端（Vue 3 语法可复用大部分）
- **数据库升级**：用户量大时 SQLite → Postgres，Drizzle 只需改 dialect
- **CDN 加速**：Cloudflare 前置，加速海外访问
- **移动端原生壳**：Capacitor 打包成 iOS/Android App（PWA 直接壳化，工作量小）
