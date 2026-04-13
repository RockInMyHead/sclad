#!/usr/bin/env bash
# Аккуратный деплой на VPS: фронт dist + код server, без затирания .env и БД.
# Требуется: ssh-доступ, на сервере путь как у DEPLOY_PATH, systemd-юнит (по умолчанию smartspace-api).
#
# Продакшен в этом проекте: root@159.194.211.2, путь /var/www/smartspace-builder, юнит smartspace-api.
# На Mac для этого хоста обычно нужен ключ ~/.ssh/id_ed25519_vps (не дефолтный id_ed25519).
#
# Пример:
#   export DEPLOY_HOST=159.194.211.2
#   export DEPLOY_USER=root
#   export DEPLOY_PATH=/var/www/smartspace-builder
#   export DEPLOY_SSH_KEY=~/.ssh/id_ed25519_vps   # опционально; если файл есть — подставится сам
#   ./scripts/deploy-vps.sh
#
# Перед первым запуском на сервере один раз: npm ci --omit=dev в server/ (скрипт делает это каждый раз).

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

: "${DEPLOY_HOST:?Задайте DEPLOY_HOST (IP или домен)}"
DEPLOY_USER="${DEPLOY_USER:-root}"
DEPLOY_PATH="${DEPLOY_PATH:-/var/www/smartspace-builder}"
SMARTSPACE_SERVICE="${SMARTSPACE_SERVICE:-smartspace-api}"
REMOTE="${DEPLOY_USER}@${DEPLOY_HOST}"

# Ключ: явный DEPLOY_SSH_KEY или типичный для VPS из истории деплоев
DEPLOY_SSH_KEY="${DEPLOY_SSH_KEY:-}"
if [[ -z "$DEPLOY_SSH_KEY" && -f "${HOME}/.ssh/id_ed25519_vps" ]]; then
  DEPLOY_SSH_KEY="${HOME}/.ssh/id_ed25519_vps"
fi
RSYNC_RSH="ssh"
SSH_CMD=(ssh)
if [[ -n "$DEPLOY_SSH_KEY" ]]; then
  RSYNC_RSH="ssh -i ${DEPLOY_SSH_KEY}"
  SSH_CMD=(ssh -i "$DEPLOY_SSH_KEY")
  echo "==> SSH: ключ ${DEPLOY_SSH_KEY}"
fi

echo "==> Сборка фронта (локально)…"
npm ci
npm run build

echo "==> dist → $REMOTE:$DEPLOY_PATH/dist/"
rsync -avz --delete \
  -e "$RSYNC_RSH" \
  ./dist/ "${REMOTE}:${DEPLOY_PATH}/dist/"

echo "==> server (без node_modules, data, .env) → $REMOTE:$DEPLOY_PATH/server/"
rsync -avz \
  -e "$RSYNC_RSH" \
  --exclude node_modules \
  --exclude data \
  --exclude .env \
  --exclude '.env.*' \
  ./server/ "${REMOTE}:${DEPLOY_PATH}/server/"

echo "==> На сервере: зависимости и перезапуск (native better-sqlite3 под Linux)…"
"${SSH_CMD[@]}" "$REMOTE" bash -s <<EOF
set -euo pipefail
cd "${DEPLOY_PATH}/server"
npm ci --omit=dev
sudo systemctl restart "${SMARTSPACE_SERVICE}"
sudo systemctl is-active --quiet "${SMARTSPACE_SERVICE}" && echo "OK: ${SMARTSPACE_SERVICE} active" || { echo "FAIL: service not active"; sudo systemctl status "${SMARTSPACE_SERVICE}" --no-pager -l; exit 1; }
EOF

echo "==> Готово: https://${DEPLOY_HOST}/ (самоподписанный сертификат — браузер может предупредить) или ваш домен за nginx."
