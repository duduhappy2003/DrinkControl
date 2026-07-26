#!/usr/bin/env bash
# 每日备份脚本 —— 用 cron 定时执行
# 建议每日凌晨跑一次；旧备份自动清理（保留 30 天）
#
# 安装：
#   1. 把 backup.sh 放到 /opt/drinkcontrol/deploy/ （或你的部署目录）下
#   2. chmod +x backup.sh
#   3. crontab -e，加入一行（每天 3:17 跑）：
#      17 3 * * * /opt/drinkcontrol/deploy/backup.sh >> /var/log/drinkcontrol-backup.log 2>&1

set -euo pipefail

# 项目根目录（该脚本所在目录的上级）
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

DB_FILE="$SCRIPT_DIR/data/app.db"
BACKUP_DIR="${BACKUP_DIR:-$HOME/drinkcontrol-backups}"
RETENTION_DAYS="${RETENTION_DAYS:-30}"

mkdir -p "$BACKUP_DIR"

if [ ! -f "$DB_FILE" ]; then
  echo "[$(date -Iseconds)] db file not found: $DB_FILE"
  exit 1
fi

STAMP=$(date +%Y%m%d_%H%M%S)
TARGET="$BACKUP_DIR/app_${STAMP}.db"

# 用 sqlite3 的 .backup 命令做一致性拷贝（比直接 cp 安全 —— 不会撕裂 WAL）
# 如果宿主机没装 sqlite3，就退回 cp（server 容器里 SQLite 走的是 WAL，日常读写并发下 cp 也基本安全）
if command -v sqlite3 >/dev/null 2>&1; then
  sqlite3 "$DB_FILE" ".backup '$TARGET'"
else
  cp "$DB_FILE" "$TARGET"
fi

gzip -f "$TARGET"
echo "[$(date -Iseconds)] backed up: ${TARGET}.gz"

# 清理过期备份
find "$BACKUP_DIR" -name 'app_*.db.gz' -type f -mtime "+${RETENTION_DAYS}" -delete
echo "[$(date -Iseconds)] cleanup done (retention: ${RETENTION_DAYS} days)"
