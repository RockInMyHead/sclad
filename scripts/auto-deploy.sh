#!/usr/bin/env bash
# Автодеплой для текущего продакшен-сервера.
# Просто запускает существующий deploy-vps.sh с готовыми значениями по умолчанию.

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

export DEPLOY_HOST="${DEPLOY_HOST:-159.194.215.13}"
export DEPLOY_USER="${DEPLOY_USER:-root}"
export DEPLOY_PATH="${DEPLOY_PATH:-/var/www/smartspace-builder}"
export SMARTSPACE_SERVICE="${SMARTSPACE_SERVICE:-smartspace-api}"

if [[ -z "${DEPLOY_SSH_KEY:-}" && -f "${HOME}/.ssh/id_ed25519_vps" ]]; then
  export DEPLOY_SSH_KEY="${HOME}/.ssh/id_ed25519_vps"
fi

exec bash ./scripts/deploy-vps.sh
