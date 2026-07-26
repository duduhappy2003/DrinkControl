# 数据模型文档

> 版本：v0.1（初稿）
> 更新日期：2026-07-25

---

## 1. 概述

本文档定义后端 SQLite 与前端 IndexedDB 共享的数据模型。两侧结构一致，同步时按 `id` 主键 + `updated_at` 时间戳合并。

所有表都包含三个通用字段：
- `id`：字符串，前端生成的 UUID v7（时间有序，方便同步）
- `updated_at`：Unix 毫秒时间戳，用于同步冲突解决
- `deleted_at`：软删除时间戳，非空即视为已删除（用于同步时也能删除对端）

## 2. 表结构

### 2.1 `users` — 用户

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | UUID v7 |
| email | TEXT | UNIQUE, NOT NULL | 登录邮箱 |
| password_hash | TEXT | NOT NULL | Argon2id 哈希 |
| created_at | INTEGER | NOT NULL | 创建时间（ms） |
| updated_at | INTEGER | NOT NULL | 更新时间（ms） |

**仅存于后端**，前端 IndexedDB 不保存该表（前端只在内存里保留当前登录用户的信息）。

### 2.2 `sessions` — 会话

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | 密码学安全随机字符串 |
| user_id | TEXT | FK → users.id | |
| expires_at | INTEGER | NOT NULL | 过期时间（ms） |
| created_at | INTEGER | NOT NULL | |

**仅存于后端**。前端只在 cookie 中存 `id`。

### 2.3 `drinks` — 饮品库（内置 + 自定义）

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | UUID v7 |
| user_id | TEXT | 可空 | NULL 表示内置饮品；否则关联到某用户 |
| name | TEXT | NOT NULL | 饮品名称 |
| category | TEXT | NOT NULL | `beer` / `wine` / `spirit` / `cocktail` / `sake` / `other` |
| abv | REAL | NOT NULL | 酒精度（0.0–1.0，例如 5% 存 0.05） |
| default_volume_ml | INTEGER | NOT NULL | 默认容量 |
| kcal_per_100ml | REAL | NOT NULL | 热量密度 |
| default_price | REAL | 可空 | 参考单价（当前用户货币） |
| icon | TEXT | 可空 | emoji 或图片路径 |
| is_favorite | INTEGER | NOT NULL DEFAULT 0 | 0/1，是否标为常用 |
| sort_order | INTEGER | NOT NULL DEFAULT 0 | 排序权重 |
| created_at | INTEGER | NOT NULL | |
| updated_at | INTEGER | NOT NULL | |
| deleted_at | INTEGER | 可空 | 软删除 |

**索引**：`(user_id)`、`(category)`、`(is_favorite)`

**说明**：
- 内置饮品在应用初始化时 seed，`user_id = NULL`，用户可"复制到自己的库"再改
- 前端启动时把内置饮品同步一份到 IndexedDB（不联网也能看）

### 2.4 `entries` — 饮酒记录

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| id | TEXT | PK | UUID v7 |
| user_id | TEXT | 可空 | NULL 表示未登录用户（仅存于前端 IndexedDB） |
| drink_id | TEXT | FK → drinks.id | 引用的饮品 |
| drink_snapshot | TEXT (JSON) | NOT NULL | 记录时刻的饮品快照（防止改饮品影响历史） |
| volume_ml | INTEGER | NOT NULL | 本次实际容量 |
| price | REAL | 可空 | 本次实际花费 |
| consumed_at | INTEGER | NOT NULL | 饮用时间（ms） |
| note | TEXT | 可空 | 用户备注 |
| created_at | INTEGER | NOT NULL | |
| updated_at | INTEGER | NOT NULL | |
| deleted_at | INTEGER | 可空 | 软删除 |

**索引**：`(user_id, consumed_at DESC)`、`(user_id, deleted_at)`

**`drink_snapshot` 结构**：
```json
{
  "name": "青岛啤酒",
  "category": "beer",
  "abv": 0.045,
  "kcal_per_100ml": 42
}
```

**计算字段**（不存表，运行时算出）：
- `pure_alcohol_g` = `volume_ml × drink_snapshot.abv × 0.789`
- `standard_units` = `pure_alcohol_g / user.unit_definition_g`（10g 或 8g 或 14g）
- `kcal` = `volume_ml × drink_snapshot.kcal_per_100ml / 100`

### 2.5 `settings` — 用户设置

| 字段 | 类型 | 约束 | 说明 |
|---|---|---|---|
| user_id | TEXT | PK, FK → users.id | 一个用户一条 |
| unit_definition_g | REAL | NOT NULL DEFAULT 10 | 单位定义（10 / 8 / 14 克纯酒精） |
| daily_limit_units | REAL | 可空 | 每日上限，NULL 表示不设 |
| weekly_limit_units | REAL | 可空 | 每周上限，NULL 表示不设 |
| guideline | TEXT | 可空 | 遵循的指南（who / cn / uk / us / custom） |
| currency | TEXT | NOT NULL DEFAULT 'CNY' | 货币代码 |
| week_starts_on | INTEGER | NOT NULL DEFAULT 1 | 每周起始日：0=周日, 1=周一 |
| theme | TEXT | NOT NULL DEFAULT 'auto' | auto / light / dark |
| updated_at | INTEGER | NOT NULL | |

未登录用户的设置存前端 IndexedDB 单例。

## 3. 内置饮品 Seed 数据（初稿）

以下为第一版初始饮品库，覆盖常见场景（正式实现时可再扩充）。**ABV / 热量为典型值，非精确**。

### 啤酒 (beer)
- 青岛啤酒（4.5%, 330ml, 42 kcal/100ml）
- 雪花啤酒（3.6%, 330ml, 38 kcal/100ml）
- 百威（5.0%, 330ml, 43 kcal/100ml）
- 精酿 IPA（6.5%, 330ml, 65 kcal/100ml）
- 精酿世涛（7.0%, 330ml, 70 kcal/100ml）
- 大瓶啤酒（4.5%, 500ml, 42 kcal/100ml）

### 葡萄酒 (wine)
- 干红葡萄酒（13%, 150ml, 85 kcal/100ml）
- 干白葡萄酒（12%, 150ml, 82 kcal/100ml）
- 起泡酒 / 香槟（12%, 150ml, 80 kcal/100ml）

### 烈酒 (spirit)
- 威士忌（40%, 30ml, 250 kcal/100ml）
- 白兰地（40%, 30ml, 250 kcal/100ml）
- 伏特加（40%, 30ml, 230 kcal/100ml）
- 金酒（40%, 30ml, 230 kcal/100ml）
- 朗姆酒（40%, 30ml, 230 kcal/100ml）
- 龙舌兰（40%, 30ml, 230 kcal/100ml）
- 白酒 42 度（42%, 15ml, 280 kcal/100ml）
- 白酒 52 度（52%, 15ml, 320 kcal/100ml）

### 鸡尾酒 (cocktail)
- Mojito（10%, 200ml, 120 kcal/100ml）
- Margarita（15%, 150ml, 200 kcal/100ml）
- Old Fashioned（35%, 60ml, 220 kcal/100ml）
- Negroni（24%, 90ml, 200 kcal/100ml）

### 清酒 (sake)
- 清酒（15%, 180ml, 100 kcal/100ml）
- 梅酒（12%, 60ml, 155 kcal/100ml）

## 4. 数据同步策略（登录用户）

### 4.1 拉取
- 客户端启动时 `GET /api/sync/pull?since=<local_max_updated_at>`
- 服务器返回自 `since` 以来所有变更的 `drinks` / `entries` / `settings`

### 4.2 推送
- 客户端每次写操作后 `POST /api/sync/push`，body 是变更数组
- 服务器按 `updated_at` 决定接受或拒绝（本地时间戳 ≤ 服务器已有时间戳则拒绝）

### 4.3 冲突处理
- **v0.1 策略**：Last-Write-Wins by `updated_at`
- 缺点：多设备并发写可能丢数据
- 缓解：本产品写频率低（用户不会一秒记两杯），实际影响很小
- 未来演进：如需强一致，改用版本号 + 手动合并

### 4.4 首次登录合并
- 上传所有本地 `user_id = NULL` 的记录，服务器批量绑定 `user_id`
- 服务器返回权威数据，前端全量覆盖本地

## 5. 数据示例

**一条完整的 entry**：
```json
{
  "id": "018f5c1a-...",
  "user_id": "018f5c00-...",
  "drink_id": "018f5c05-...",
  "drink_snapshot": {
    "name": "青岛啤酒",
    "category": "beer",
    "abv": 0.045,
    "kcal_per_100ml": 42
  },
  "volume_ml": 330,
  "price": 8.5,
  "consumed_at": 1721880000000,
  "note": "夏天第一瓶",
  "created_at": 1721880012000,
  "updated_at": 1721880012000,
  "deleted_at": null
}
```

**计算后的展示值**：
- 纯酒精：`330 × 0.045 × 0.789 ≈ 11.7 g`
- 标准单位（10g 制）：`≈ 1.17`
- 热量：`330 × 42 / 100 ≈ 138.6 kcal`
- 花费：`¥8.50`

## 6. 数据体量估算

假设一个重度用户每天 5 条记录，一年约 1800 条。1000 个这样的用户 = 180 万条 entries。

SQLite 中每条 entry 约 300 字节，180 万条 ≈ 550 MB，2C2G 服务器毫无压力。查询性能只要索引配好，10 万条以内秒开。

## 7. 待定事项

- 是否记录记录发生的**地点 / 场景**（酒吧 / 家 / 聚会）？PRD 中提到过"❓"，第一版先不加，观察需求
- 是否记录**心情**？同上，暂缓
- 是否支持**照片附件**？成本考虑（存储 + 备份），第一版不做
