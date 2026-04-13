# Деплой «Умный склад»

Один процесс Node отдаёт **API** (`/api/*`) и **статику** Vite из `dist` (если рядом со `server/src` есть каталог `../../dist` — в Docker он копируется в `/app/dist`).

## Переменные окружения (обязательно в проде)

| Переменная | Назначение |
|------------|------------|
| `JWT_SECRET` | Длинная случайная строка |
| `PUBLIC_APP_URL` | Публичный URL сайта (письма со ссылками сброса пароля) |
| `OPENAI_API_KEY` | По желанию, для чата ИИ |
| `SMTP_*`, `MAIL_FROM` | По желанию, для почты |

## Docker (VPS, любой хостинг с Docker)

```bash
cd smartspace-builder
docker compose up -d --build
```

Откройте `http://<сервер>:3001`. Данные SQLite в volume `warehouse_db`.

Свои секреты задайте через `.env` рядом с `docker-compose.yml` или экспорт переменных перед `docker compose`.

## Paperclip + MiniMax (SD—CORP)

Виртуальная компания на складе берёт **реальных агентов** из [Paperclip](https://github.com/paperclipai/paperclip), если в `server/.env` задан `PAPERCLIP_API_URL` (например `http://127.0.0.1:3100`). Без этой переменной остаётся **демо** из 8 NPC.

Поднять Paperclip и PostgreSQL (первая сборка из Git может занять много времени). В каталоге `smartspace-builder` создайте файл **`.env`** (рядом с compose) с секретами — **не коммитьте**:

```bash
MINIMAX_API_KEY=ваш_ключ_из_кабинета_MiniMax
BETTER_AUTH_SECRET=случайная_строка_не_короче_32_символов
# Опционально отдельный секрет для JWT агентов; если не задан — в compose подставится тот же, что BETTER_AUTH_SECRET.
# PAPERCLIP_AGENT_JWT_SECRET=...
```

**Почему CEO в heartbeat пишет «нет PAPERCLIP_API_KEY»:** в Paperclip переменная `PAPERCLIP_API_KEY` — это короткоживущий JWT, который **сервер** подписывает и передаёт в процесс агента. Подпись идёт через `PAPERCLIP_AGENT_JWT_SECRET`. Если эта переменная **не задана** в окружении Paperclip, JWT агента не создаётся, и в рантайме нет ключа для `GET /api/agents/me` и т.д. В `docker-compose.paperclip.yml` секрет теперь задаётся (по умолчанию совпадает с `BETTER_AUTH_SECRET`). После правки перезапустите контейнер Paperclip.

Запуск:

```bash
cd smartspace-builder
docker compose -f docker-compose.paperclip.yml up -d --build
```

В контейнер Paperclip по умолчанию передаются `OPENAI_BASE_URL=https://api.minimax.io/v1` и `OPENAI_API_KEY` из `MINIMAX_API_KEY` (OpenAI-совместимый режим MiniMax, см. [документацию](https://platform.minimax.io/docs/api-reference/text-openai-api)). В интерфейсе Paperclip при создании агента с адаптером Codex / OpenAI-совместимым укажите модель из списка MiniMax, например `MiniMax-M2.1-highspeed`.

Чтобы **чат ИИ на складе** (Smartspace) ходил в MiniMax, в `server/.env` задайте `MINIMAX_API_KEY`, `OPENAI_BASE_URL=https://api.minimax.io/v1` и `OPENAI_MODEL` с именем модели MiniMax.

Опционально **Ollama** (профиль `ollama`): `docker compose -f docker-compose.paperclip.yml --profile ollama up -d --build` и при необходимости `OLLAMA_HOST=http://ollama:11434` в `.env`.

### CEO не делегирует и «просит уточнений»

В Paperclip **нет автоматического найма**: второй сотрудник появляется только если вы **создадите агента** в интерфейсе Paperclip (роль, адаптер, модель). Пока в компании один CEO, ему **некому делегировать** — модель логично блокирует задачу или просит разъяснить объём («аудит склада» без критериев).

Что сделать на стороне board:

1. Создать ещё агентов (например «Менеджер склада», «CTO») и при необходимости проекты/подзадачи в Paperclip.
2. Либо переформулировать задачу для одного CEO: не «сделай аудит руками», а **«опиши план аудита и критерии; пока исполнителей нет — зафиксируй риски и следующие шаги»** (или явно разрешите ролью CEO выполнять рабочие шаги до появления команды — это настраивается в **системном промпте агента** в Paperclip, не в «Умном складе»).

«Умный склад» только **показывает** агентов и задачи из API; он не подменяет политику делегирования Paperclip.

## Fly.io

1. Установите [Fly CLI](https://fly.io/docs/hands-on/install-flyctl/).
2. В `fly.toml` замените `app = "smartspace-warehouse"` на **уникальное** имя приложения.
3. `fly launch` (или `fly apps create <имя>`) и `fly deploy`.
4. Секреты:  
   `fly secrets set JWT_SECRET=... PUBLIC_APP_URL=https://<имя>.fly.dev`
5. Чтобы БД не обнулялась при перезапуске: создайте volume и добавьте блок `[[mounts]]` в `fly.toml` (см. комментарии в файле).

## Railway / Render

- **Build**: Dockerfile из корня `smartspace-builder`.
- **Port**: `3001` (или задайте `PORT` и используйте его в настройках сервиса).
- Укажите те же секреты в панели провайдера.

## Локальная проверка без Docker

```bash
npm run build
cd server && NODE_ENV=production node src/index.js
```

Сервер слушает `0.0.0.0:$PORT` (по умолчанию 3001).
