# Деплой «Умный склад»

## Продакшен-сервер

Текущий сервер: `open-factory.ru` → `159.194.215.13` (VPS, Nginx → systemd `smartspace-api`).

## Скрипт деплоя

```bash
cd smartspace-builder
export DEPLOY_HOST=159.194.215.13
export DEPLOY_PATH=/var/www/smartspace-builder
bash scripts/deploy-vps.sh
```

Скрипт:
1. Собирает фронтенд (`npm install && npm run build`)
2. Копирует `dist/` и `server/` (без `.env`, `node_modules`, `data`) на VPS через rsync
3. На сервере: `npm ci --omit=dev` + перезапуск `smartspace-api`

## Переменные окружения (server/.env)

| Переменная | Назначение |
|---|---|
| `JWT_SECRET` | Секрет для JWT-токенов |
| `PUBLIC_APP_URL` | Публичный URL сайта |
| `OPENAI_API_KEY` | OpenAI/MiniMax ключ для чата и агентов |
| `OPENAI_MODEL` | Модель по умолчанию (gpt-4o-mini / abab6.5s-chat) |
| `SMTP_*`, `MAIL_FROM` | Для отправки писем |
| `AI_PROXY_HOST/PORT/USER/PASS` | Прокси для AI API (опционально) |

## Docker

```bash
docker compose up -d --build
```

Сервер на порту 3001. Данные SQLite в volume `warehouse_db`.

## Локально

```bash
npm install && npm run build
cd server && NODE_ENV=production node src/index.js
```

Сервер слушает `0.0.0.0:$PORT` (по умолчанию 3001).
