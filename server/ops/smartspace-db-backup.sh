#!/usr/bin/env bash
set -euo pipefail

APP_DIR="/var/www/smartspace-builder/server"
DB_PATH="${APP_DIR}/data/warehouse.db"
BACKUP_DIR="/var/backups/smartspace-builder"
STAMP="$(date -u +'%Y%m%dT%H%M%SZ')"
TMP_PATH="${BACKUP_DIR}/warehouse-${STAMP}.db"
LOCK_PATH="/run/smartspace-db-backup.lock"

mkdir -p "$BACKUP_DIR"
chmod 700 "$BACKUP_DIR"

if [ ! -f "$DB_PATH" ]; then
  echo "Database not found: $DB_PATH" >&2
  exit 1
fi

exec 9>"$LOCK_PATH"
flock -n 9

cd "$APP_DIR"
node -e "const Database=require('better-sqlite3'); const db=new Database(process.argv[1], { readonly: true }); db.backup(process.argv[2]).then(()=>db.close()).catch((err)=>{ console.error(err); process.exit(1); });" "$DB_PATH" "$TMP_PATH"
gzip -f "$TMP_PATH"
chmod 600 "${TMP_PATH}.gz"
find "$BACKUP_DIR" -type f -name 'warehouse-*.db.gz' -mtime +14 -delete
ls -lh "${TMP_PATH}.gz"
