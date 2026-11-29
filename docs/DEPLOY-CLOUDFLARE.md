# Cloudflare Workers 部署指南（当前主路径）

> 目标：前端 + 后端 + 数据库全部跑在 Cloudflare 免费套餐上，Git 推送后自动部署，无需 VPS。

---

## 1. 架构

```
公网请求 (HTTPS 自动)
       │
       ▼
┌─────────────────────────────────────┐
│  Cloudflare Worker (drinkcontrol)   │
│  ├─ 静态资源 ← web/dist（免费不限量）│
│  ├─ /api/*   ← Hono 路由            │
│  └─ DB       ← D1（边缘 SQLite）    │
└─────────────────────────────────────┘
```

- 请求额度：10 万次/天（静态资源不计费）；D1：500 万行读 / 10 万行写 / 天
- HTTPS 由 Cloudflare 自动处理，无需证书操作
- 原方案 VPS 部署保留在 `deploy/` 与 `docs/DEPLOYMENT.md`，作为 Plan B

## 2. 代码层迁移说明（已完成）

| 原方案 | 现方案 |
|---|---|
| better-sqlite3 | Cloudflare D1（drizzle-orm/d1，表结构不变） |
| @node-rs/argon2 | Web Crypto PBKDF2-SHA256（5 万次迭代，参数随哈希存储可升级） |
| node:crypto randomBytes | crypto.getRandomValues |
| @hono/node-server | Workers fetch handler（`export default { fetch }`） |
| process.env | wrangler bindings（`wrangler.jsonc` vars + `.dev.vars` 本地） |

前端代码零改动。

## 3. 本地开发（与之前习惯一致）

```bash
# 后端（终端 1）：wrangler dev，本地模拟 Worker + D1
cd server
npm install
cp .dev.vars.example .dev.vars     # 首次，配置邀请码
npm run db:migrate:local           # 首次，初始化本地 D1
npm run dev                        # http://127.0.0.1:8787

# 前端（终端 2）：Vite dev server，/api 代理到 8787
cd web
npm install
npm run dev                        # http://localhost:5173
```

本地 D1 数据存于 `server/.wrangler/state/`（已 gitignore），与线上无关。

## 4. 首次部署（一次性操作）

### 4.1 推送到 GitHub

```bash
# 在 GitHub 上建一个空仓库（建议 Private），然后：
git remote add origin git@github.com:<你的用户名>/<仓库名>.git
git push -u origin main
```

### 4.2 创建 D1 数据库并应用迁移

```bash
cd server
npx wrangler login                 # 浏览器授权 Cloudflare 账号
npx wrangler d1 create drinkcontrol
```

把命令输出里的 `database_id` 填进 `server/wrangler.jsonc`（替换
`REPLACE_WITH_YOUR_D1_DATABASE_ID`），提交并推送。

```bash
npx wrangler d1 migrations apply DB --remote   # 建表（一次性）
```

### 4.3 GitHub 推送自动部署（已配置）

采用 **GitHub Actions**（`.github/workflows/deploy.yml`），每次 push 到 main 自动执行：
`npm ci + npm run build`（前端） → `npm ci + npx wrangler deploy`（Worker + 静态资源）。

**一次性配置**：在 GitHub 仓库 Settings → Secrets and variables → Actions 中配置两个密钥：

| Secret | 值 | 获取方式 |
|---|---|---|
| `CLOUDFLARE_ACCOUNT_ID` | 账号 ID | `npx wrangler whoami` |
| `CLOUDFLARE_API_TOKEN` | API Token | Cloudflare 控制台 → Profile → API Tokens → 用「Edit Cloudflare Workers」模板创建 |

> 若改用 Cloudflare 控制台的 Connect to Git 集成代替 Actions，构建配置为：
> Root directory = `server`，Build command = `cd ../web && npm ci && npm run build`，
> Deploy command = `npx wrangler deploy`。两种方式二选一，不要同时启用。

**版本要求**：CI 使用 Node 22（wrangler 4 要求 ≥ 22.12）。

### 4.4 配置邀请码（敏感变量）

Cloudflare 控制台 → 该 Worker → **Settings → Variables and Secrets** → 添加：

- `INVITE_CODES` = 你的邀请码（多个用逗号分隔；`*` 完全开放；留空关闭注册）

**不要把邀请码写进 `wrangler.jsonc` 提交到仓库。** 本地开发的邀请码放在 `server/.dev.vars`（已 gitignore）。

### 4.5 访问

部署成功后即可通过 `https://drinkcontrol.<你的子域>.workers.dev` 访问。

### 4.6 绑定自定义域名（可选）

Worker → Settings → Domains & Routes → Add Custom Domain。
要求：域名的 NS 已托管到 Cloudflare（免费计划即可）。

## 5. 日常更新

```bash
git add ... && git commit -m "..." && git push
# Cloudflare 自动构建部署，约 1 分钟后线上生效
```

## 6. 数据备份与恢复

```bash
npx wrangler d1 export drinkcontrol --remote --output=backup.sql   # 导出
npx wrangler d1 time-travel info drinkcontrol --remote             # 时间点恢复（D1 内置，保留 30 天）
```

## 7. 故障排查

- 看实时日志：控制台 Worker → Logs，或 `npx wrangler tail`
- 构建失败：控制台 Workers Builds 页面有完整构建日志
- 部署后邀请码不生效：检查 Worker Settings → Variables 是否配置了 `INVITE_CODES`
