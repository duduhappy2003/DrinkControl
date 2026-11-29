# 部署指南（VPS 方案 — Plan B）

> **当前主部署路径已切换为 Cloudflare Workers，见 [`DEPLOY-CLOUDFLARE.md`](./DEPLOY-CLOUDFLARE.md)。**
> 本文档保留 VPS + 1Panel/OpenResty 方案作为备选。

> 目标：把 DrinkControl 部署到 RackNerd VPS，由已有的 **1Panel + OpenResty** 接管 HTTPS 和反向代理。

---

## 部署架构

```
公网请求 (443)
       │
       ▼
┌──────────────────────────┐
│  OpenResty (1Panel 管理)  │  ← HTTPS 证书 + 反向代理
│  跑在 VPS 宿主机上         │
└──┬────────────┬──────────┘
   │            │
   │ /api/*     │ 其它
   ▼            ▼
┌─────────┐  ┌─────────┐
│ server  │  │  web    │  ← 两个 Docker 容器
│ :8787   │  │  :8080  │     只绑到 127.0.0.1，公网访问不到
└────┬────┘  └─────────┘
     │
     ▼
 ./data/app.db  ← SQLite 数据文件（宿主机 volume）
```

**关键点：**
- HTTPS 证书由 1Panel 面板申请与续期（不再需要 Caddy）
- 容器只绑定 loopback（`127.0.0.1`），公网**只**能通过 OpenResty 访问
- 数据库文件持久化在 `deploy/data/app.db`

---

## GitHub 仓库

```
git@github.com:duduhappy2003/DrinkControl.git
```

---

## 一、本地：把代码推到 GitHub

```bash
cd D:/CSL/drinkcontrol

# 首次
git init
git branch -M main
git remote add origin git@github.com:duduhappy2003/DrinkControl.git

git add .
git commit -m "chore: initial commit (M0-M2)"
git push -u origin main
```

之后每次改代码：

```bash
git add .
git commit -m "..."
git push
```

---

## 二、域名 DNS

登录你的域名注册商控制台，加一条 A 记录指向你的 VPS 公网 IP：

| 主机记录 | 记录类型 | 值 | TTL |
|---|---|---|---|
| `drink`（举例）| A | `<你的 VPS 公网 IP>` | 默认 |

生效后本机验证：

```bash
nslookup drink.example.com
```

看到 IP 是你 VPS 的即可。

---

## 三、VPS：拉代码并启动容器

SSH 到你的 VPS：

```bash
# 1. 拉代码
cd /opt
sudo git clone git@github.com:duduhappy2003/DrinkControl.git drinkcontrol
sudo chown -R $USER:$USER drinkcontrol
cd drinkcontrol/deploy

# 2. 生成 env 文件
cp .env.example .env
nano .env       # 或 vim
# 修改：
#   DOMAIN=drink.example.com
#   CORS_ORIGINS=https://drink.example.com
#   INVITE_CODES=你自己的邀请码
# 如果 8787 或 8080 已被占用，改 SERVER_HOST_PORT / WEB_HOST_PORT 为其他未占用端口

# 3. 构建 + 启动（首次约 3-5 分钟）
docker compose up -d --build

# 4. 看日志确认启动正常
docker compose logs -f
# Ctrl+C 退出日志查看，容器仍在后台
```

### 验证容器已经跑起来

在 VPS 上：

```bash
curl http://127.0.0.1:8787/api/health
# 期望：{"ok":true,"server_time":...}

curl -I http://127.0.0.1:8080/
# 期望：HTTP/1.1 200 OK
```

如果这两条都通了，说明容器部分已经就绪。**接下来就是让 1Panel/OpenResty 把公网请求转到这两个端口**。

---

## 四、在 1Panel 里配置反向代理网站

1. **进入 1Panel** → 左侧「网站」→ 「创建网站」
2. 选择 **「反向代理」** 类型
3. 填写：
   - **主域名**：`drink.example.com`（和你在 `.env` 里填的 `DOMAIN` 一致）
   - **代理地址**：`http://127.0.0.1:8080`（web 容器）
   - **代理主机**：可留空，默认即可
4. 创建成功后进入这个网站的**配置页面**
5. 找到 **「反向代理」** 或 **「伪静态 / 规则」**（不同版本 1Panel 命名略有不同）标签，添加一条**独立**的反代规则给 `/api/*`：

在 OpenResty 配置里，网站的 `server` 块内需要加一段：

```nginx
location /api/ {
    proxy_pass http://127.0.0.1:8787;
    proxy_http_version 1.1;
    proxy_set_header Host $host;
    proxy_set_header X-Real-IP $remote_addr;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;

    # 保持 cookie 正常工作
    proxy_pass_request_headers on;

    # 允许较长的响应等待（同步可能上传较多数据）
    proxy_read_timeout 60s;
    proxy_send_timeout 60s;
}
```

**在 1Panel 里的操作方式（任选一种）：**

- **方式 A：面板 UI**
  1Panel 「网站」→ 你刚建的网站 → 「配置」→ 「反向代理」标签 → 「创建反向代理」，在里面加一条：
  - 名称：`api`
  - 代理路径：`/api/`
  - 代理地址：`http://127.0.0.1:8787`
  - 保存 → 页面会提示「重载配置」，点它

- **方式 B：直接编辑配置文件**（更可控）
  1Panel 「网站」→ 网站配置 → 找到 **「配置文件」** 按钮，直接编辑 nginx conf，把上面那段 `location /api/` 加到 `server { ... }` 里，保存后 1Panel 会自动 reload。

### 申请 HTTPS 证书

1Panel 里进入网站配置 → 「HTTPS」标签 → 「申请证书」→ 选 Let's Encrypt → 一键申请。

**申请前提**：域名 DNS 已经指向本机，且 80 端口能被外网访问（Let's Encrypt 用 HTTP-01 challenge）。

申请成功后勾选「强制 HTTPS」，把 HTTP 自动跳转到 HTTPS。

---

## 五、验证清单

浏览器打开 `https://drink.example.com`：

- [ ] 页面正常渲染，浏览器地址栏有小锁
- [ ] F12 → Network，`/api/health` 返回 `{"ok":true, ...}`
- [ ] 未登录能记录一杯酒
- [ ] 注册（用 `.env` 里的邀请码）→ 登录成功 → 换隐私窗口登同一账号能看到数据
- [ ] `docker compose logs server` 无异常

---

## 六、日常运维

### 更新代码

本地：

```bash
git add . && git commit -m "..." && git push
```

VPS：

```bash
cd /opt/drinkcontrol
git pull
cd deploy
docker compose up -d --build
```

`--build` 会重新构建变更的镜像，未变动的走缓存，通常 30 秒内。

### 查看日志

```bash
cd /opt/drinkcontrol/deploy
docker compose logs -f            # 全部
docker compose logs -f server     # 只看后端
docker compose logs -f --tail=100 # 最近 100 行
```

### 备份

`deploy/backup.sh` 是现成的备份脚本。

```bash
chmod +x /opt/drinkcontrol/deploy/backup.sh

# 装 sqlite3 CLI（备份用它做一致性拷贝）
sudo apt-get install -y sqlite3

# 加 cron：每天 3:17 备份
crontab -e
# 加一行：
17 3 * * * /opt/drinkcontrol/deploy/backup.sh >> /var/log/drinkcontrol-backup.log 2>&1
```

备份默认到 `$HOME/drinkcontrol-backups/`，保留 30 天，改 `backup.sh` 顶部变量即可。

**建议再套一层异地备份**：把 `~/drinkcontrol-backups/` 用 `rclone` 定期传到对象存储（阿里云 OSS / Backblaze B2）。这一步不做，VPS 硬盘挂了数据就没了。

### 重启

```bash
docker compose restart          # 全部
docker compose restart server   # 只重启后端
```

### 停止 / 卸载

```bash
docker compose down             # 停止并删除容器（./data 保留）
docker compose down -v          # 数据一起删（危险）
```

---

## 七、常见问题

**Q: `curl http://127.0.0.1:8787/api/health` 在 VPS 上返回连不上？**

- 看容器是否起来：`docker compose ps`
- 看后端日志：`docker compose logs server`
- 端口映射是否生效：`ss -tnlp | grep -E ':8787|:8080'`

**Q: 浏览器打开域名，前端 UI 出现但 `/api/*` 都是 404？**

OpenResty 里没配 `location /api/`，或者 location 顺序错了（`/api/` 必须在 `location /` 之前，否则被通配吃掉）。检查 1Panel 里的反代规则。

**Q: 登录成功但刷新页面又变成未登录？**

Cookie 没写入。检查：
- OpenResty 反代配置里 `proxy_pass_request_headers on;` 已经加了
- 后端 `.env` 里 `CORS_ORIGINS` 是你的实际域名，前缀带 `https://`
- 浏览器 F12 → Application → Cookies，看是否有 `drinkcontrol_sid`

**Q: Let's Encrypt 证书申请失败？**

1Panel 面板里会显示具体错误。常见：
- 域名 DNS 还没生效 → `nslookup <domain>` 从外部机器测
- 80 端口不通 → 通常是防火墙。RackNerd 一般默认开放，但你自己或 1Panel 可能开了 firewalld/ufw
- 用了 Cloudflare 小云朵（CDN） → 暂时关掉，或改用 DNS-01 challenge（进阶）

**Q: 想改邀请码？**

```bash
cd /opt/drinkcontrol/deploy
nano .env       # 改 INVITE_CODES
docker compose up -d   # 会重启相关容器
```

**Q: 数据库文件在哪，怎么直接看？**

宿主机路径：`/opt/drinkcontrol/deploy/data/app.db`

```bash
sudo apt-get install -y sqlite3
sqlite3 /opt/drinkcontrol/deploy/data/app.db
sqlite> .tables
sqlite> select id, email from users;
sqlite> .quit
```

**Q: VPS 磁盘不够？**

```bash
docker system df
docker system prune -a    # 清理未使用的镜像和构建缓存（volume 数据不受影响）
```

---

## 八、后续演进

- **PWA**（M3 阶段）：纯前端改动，改完 `git push` + VPS `git pull && docker compose up -d --build` 即可升级
- **邮件找回密码**：需要接 SMTP，届时再说
- **多台机器 / 高可用**：SQLite → Postgres，Caddy/OpenResty 前置负载均衡。用户上万了再考虑
