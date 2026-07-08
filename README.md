# Open-Factory: Умный склад

`Умный склад` — платформа для визуального управления складскими помещениями. Сервис объединяет 3D-карту склада, учет товаров и упаковок, QR-коды, роли сотрудников, маршруты, интеграцию с 1С и LLM-аудит состояния склада.

Проект используется как веб-приложение и как десктопная сборка для Windows/macOS. Веб-версия работает через production-сервер, desktop-версия поднимает локальный сервер и хранит локальную SQLite-базу на компьютере пользователя.

## Что умеет система

- Интерактивная 3D-карта склада на Three.js: помещения, этажи, стеллажи, зоны, палеты, коробки, товары, рулоны металла и инфраструктурные объекты.
- Изоляция компаний: директор и сотрудники видят только свой склад, администратор управляет всеми компаниями.
- Роли и права доступа: администратор, директор, сотрудник; отдельные права на просмотр, редактирование и управление сотрудниками.
- Настраиваемые функции для каждой компании: стеллажи, зоны, палеты, коробки, товары, бублики, QR-сканер, маршруты, ИИ-чат, ИИ-оценка, OpenClaw-агент, 1С.
- QR-коды для товаров, коробок, палет, стеллажей и зон. QR открывает мобильную карточку объекта с действиями и маршрутом.
- Поиск по названию, ID из 1С, описанию и QR-идентификатору.
- Размещение товаров на палетах, в коробках, на стеллажах без палет и на полу в зоне хранения.
- Настройка размеров объектов, нагрузки стеллажей и отдельных полок, состояния повреждения коробок/палет.
- Конструктор печатных QR-этикеток с выбором размера бумаги и динамических полей объекта.
- Локальная печать через Open-Factory Print Bridge или встроенный desktop print bridge для USB/Type-C принтеров.
- Админ-панель: компании, склады, пользователи, логи, ошибки, uptime, бэкапы, просмотр складов компаний.
- Desktop-активация по ключам, которые создаются в админ-панели.
- LLM-анализ склада: индекс склада, инфографика и предложения по улучшению.
- OpenClaw/Telegram-агент и memory vault для автономной работы с данными.

Подробное описание функционала: [docs/FUNCTIONALITY.md](docs/FUNCTIONALITY.md).

## Стек

- Frontend: React 18, TypeScript, Vite, Tailwind CSS, Radix UI, Zustand.
- 3D: Three.js, React Three Fiber, Drei.
- Backend: Node.js, Express, SQLite через `better-sqlite3`.
- Auth: JWT, bcrypt.
- AI: JustRouter/OpenAI-compatible API, OpenClaw memory.
- Desktop: Electron + electron-builder.
- Тесты: Vitest для frontend/store, `node:test` для backend.

## Структура проекта

```text
.
├── src/                 # React-приложение
├── server/              # Express API, SQLite, тесты и ops-скрипты
├── desktop/             # Десктопное приложение "Умный склад"
├── print-bridge/        # Локальный мост для печати QR-этикеток
├── tools/               # QR agent, OpenClaw memory tools
├── docs/                # Документация проекта
├── public/              # Статические ассеты, без бинарных installers в Git
├── scripts/             # Сборка и деплой
└── dist/                # Production-сборка, не коммитится
```

## Быстрый старт

Требования:

- Node.js 22+
- npm
- macOS/Linux/Windows для разработки frontend/backend
- Для desktop-сборок: зависимости Electron Builder под нужную платформу

Установка:

```bash
npm install
npm install --prefix server
```

Локальный запуск frontend и API вместе:

```bash
npm run dev:full
```

Отдельно:

```bash
npm run dev       # frontend, Vite
npm run dev:api   # backend, Express
```

По умолчанию:

- frontend: `http://localhost:5173`
- API: `http://localhost:3001`

## Переменные окружения

Создайте файл `server/.env` на основе `server/.env.example`.

Минимально:

```env
PORT=3001
JWT_SECRET=replace_with_long_random_secret
PUBLIC_APP_URL=http://localhost:5173
```

Для LLM:

```env
JUSTROUTER_API_KEY=jr-...
JUSTROUTER_MODEL=deepseek/deepseek-v4-flash
```

или OpenAI-compatible:

```env
OPENAI_API_KEY=sk-...
OPENAI_MODEL=gpt-4o-mini
```

Для писем:

```env
SMTP_HOST=smtp.example.com
SMTP_PORT=465
SMTP_SECURE=true
SMTP_USER=user@example.com
SMTP_PASS=app-password
MAIL_FROM=user@example.com
```

Для Telegram/OpenClaw:

```env
TELEGRAM_BOT_TOKEN=
TELEGRAM_COMPANY_ID=1
TELEGRAM_AGENT_ID=openclaw
TELEGRAM_ALLOWED_CHAT_IDS=
```

## База данных

Backend использует SQLite. По умолчанию данные лежат в `server/data/`.

Важно:

- `server/data/` не коммитится.
- `.env` не коммитится.
- production DB нельзя перезаписывать при деплое.
- резервные копии на сервере настраиваются systemd timer-ом из `server/ops/`.

## Сборка

Frontend:

```bash
npm run build
```

Команда собирает TypeScript, Vite и копирует public-ассеты в `dist`.

Preview:

```bash
npm run preview
```

## Тесты

Все тесты:

```bash
npm test
```

Только frontend/store:

```bash
npm run test:watch
```

Только backend:

```bash
npm run test --prefix server
```

## Десктопное приложение

Десктопная версия находится в `desktop/` (Electron + electron-builder).

Как устроено:

- Electron запускает локальный Express-сервер на `http://127.0.0.1:3001`.
- Статика frontend берётся из bundled `dist/`.
- Данные desktop-версии хранятся в `~/.smartspace-builder/warehouse.db`.
- Лог запуска находится в `~/.smartspace-builder/desktop.log`.
- Ключ активации хранится в `~/.smartspace-builder/activation.key`.
- Серверный код упаковывается в `resources/server-node-modules`.
- Нативный `better-sqlite3` готовится отдельно под целевую платформу, чтобы Windows-сборка не падала из-за macOS/Linux binary.

Перед сборкой desktop нужно собрать frontend и установить desktop-зависимости:

```bash
npm run build
npm install --prefix desktop
```

macOS:

```bash
npm run build:mac --prefix desktop
```

Windows:

```bash
npm run build --prefix ..       # собрать frontend
npm install --prefix desktop
npm run build:win --prefix desktop
```

Команда `build:win` перед упаковкой запускает `desktop/scripts/prepare-server-deps.mjs win32 x64`. Скрипт создаёт изолированную папку `desktop/.build/server-node-modules`, устанавливает production-зависимости backend и скачивает native binary `better-sqlite3` под Electron Windows x64. Основной `server/node_modules` и production DB при этом не трогаются.

Также для Windows можно собрать portable-версию:

```bash
npm run build:win:portable --prefix desktop
```

Артефакты создаются в `desktop/release/`.

Важно:

- `desktop/release/` и `desktop/.build/` не коммитятся.
- Для NSIS-сборки Windows нужно держать свободными минимум 1.5-2 ГБ диска.
- Если desktop открывается белым экраном, нужно смотреть `~/.smartspace-builder/desktop.log`. Приложение теперь показывает диагностический экран, если локальный сервер не стартовал.
- Если Windows не видит принтер, проверьте, что принтер добавлен в системные принтеры Windows. Desktop-версия получает список через нативный Electron API `webContents.getPrintersAsync()`.
- Печать в desktop-версии идёт через Electron `webContents.print()` с макетом 60×30 мм, а не через `mspaint`.

## Open-Factory Print Bridge

`print-bridge/` — отдельное Electron-приложение для прямой печати QR-этикеток на локальном USB/Type-C принтере.

Сборка:

```bash
npm install --prefix print-bridge
npm run build:mac --prefix print-bridge
npm run build:win --prefix print-bridge
```

Print Bridge поднимает локальный HTTPS/HTTP агент и позволяет сайту отправлять QR-этикетки на системный принтер.

Варианты печати:

- Веб-сайт `https://open-factory.ru` печатает через установленный Open-Factory Print Bridge или через браузерный WebUSB, если браузер и принтер это поддерживают.
- Desktop-приложение печатает через встроенный локальный bridge на `http://127.0.0.1:37931`.
- Серверный endpoint `/api/qr/print` печатает через CUPS/lp на сервере, если серверный QR-принтер настроен в окружении.

Размер стандартной этикетки: `60 x 30 мм`.

## Печать через Web Serial API (портативные термопринетеры)

Некоторые портативные термопринетеры (особенно для QR-кодов) **не имеют OUT endpoint** в USB и не видны через WebUSB. Вместо этого они определяются как **USB-serial (CDC ACM)** через чипы CH340, CP210x или аналоги.

В этом случае печать работает через **Web Serial API** — браузерный доступ к COM-портам.

### Поддерживаемые браузеры

- ✅ Chrome / Edge (десктоп) — Web Serial API поддерживается
- ❌ Firefox, Safari — не поддерживают Web Serial API

### Схема работы

1. Пользователь подключает принтер по USB (Type-C или USB-A)
2. Принтер определяется в системе как COM-порт (например, `COM3`, `COM5`)
3. Веб-приложение через Web Serial API подключается к этому порту
4. TSPL команды отправляются последовательно (UART 115200 / 9600 бод)
5. Принтер печатает этикетку 60×30 мм

### Код

```typescript
// src/lib/browserSerialPrinter.ts
```

Модуль `browserSerialPrinter` предоставляет:

| Функция | Описание |
|---|---|
| `isBrowserSerialPrinterSupported()` | Проверка поддержки Web Serial API в браузере |
| `connectBrowserSerialPrinter()` | Запрос выбора порта у пользователя и открытие соединения |
| `reconnectKnownSerialPort()` | Автоподключение к ранее разрешённому порту |
| `disconnectBrowserSerialPrinter()` | Закрытие порта |
| `printSerialTestLabel()` | Печать тестовой TSPL-этикетки |
| `printSerialQrLabel(title, value)` | Печать QR-кода в TSPL |
| `printSerialRaw(command)` | Отправка произвольной TSPL-команды |

Автоматически перебирает скорости: **115200 → 57600 → 38400 → 19200 → 9600 бод**.

### Диагностическая страница

`/test-print.html` — простая страница для проверки WebUSB (если принтер его поддерживает).

`/diagnostic-print.html` — расширенная диагностика печати:

- **WebUSB** — информация об устройстве, поиск OUT endpoint
- **Web Serial** — подключение к COM-порту, отправка команд
- **TSPL Constructor** — построение TSPL-команды с настраиваемым текстом, QR-кодом и размером этикетки
- **Test All** — последовательная отправка команд в 5 форматах: TSPL, CPCL, ZPL, ESC/POS, Plain Text
- **Подстройка скорости** — автоматический перебор baud rate при подключении

### Fallback-цепочка печати (в приложении)

```
printQrSvgDirect()
  ├── 1. RAW TCP (прямая отправка TSPL на принтер по IP:9100)
  ├── 2. Print Bridge (локальный Electron-агент на HTTP/HTTPS)
  ├── 3. WebUSB (прямая USB-печать из браузера)     ← только если есть OUT endpoint
  └── 4. Web Serial (COM-порт, USB-serial CDC ACM)  ← для портативных принтеров без OUT endpoint
```

### Типичные проблемы

| Проблема | Решение |
|---|---|
| "Устройство не имеет OUT endpoint" | Используйте Web Serial API (вкладка "Serial" в диагностике) |
| "stream is locked" при последовательной отправке | Writer освобождается после каждой команды |
| Serial порт не открывается | Переподключите принтер, проверьте установку драйвера CH340/CP210x |
| Принтер не печатает TSPL | Проверьте настройку языка команд в принтере (обычно TSPL по умолчанию) |
| После первой печати вторая не проходит | В диагностике есть 3-секундная пауза между командами |

## Деплой

Основной production-домен: `open-factory.ru`.

Кратко:

```bash
export DEPLOY_HOST=159.194.215.13
export DEPLOY_PATH=/var/www/smartspace-builder
bash scripts/deploy-vps.sh
```

Скрипт:

1. Собирает frontend.
2. Копирует `dist/` и `server/` на VPS.
3. Исключает `.env`, `node_modules`, `server/data`.
4. Устанавливает production-зависимости backend.
5. Перезапускает systemd-сервис `smartspace-api`.

Подробнее: [DEPLOY.md](DEPLOY.md).

Production-проверки после деплоя:

```bash
curl -sS http://127.0.0.1:3001/api/health
systemctl status smartspace-api --no-pager -l
```

Перед ручным production-деплоем рекомендуется создать backup:

```bash
mkdir -p /var/backups/smartspace-builder
cp /var/www/smartspace-builder/server/data/warehouse.db \
  /var/backups/smartspace-builder/predeploy-$(date -u +%Y%m%dT%H%M%SZ).warehouse.db
gzip /var/backups/smartspace-builder/predeploy-*.warehouse.db
```

Production DB находится здесь:

```text
/var/www/smartspace-builder/server/data/warehouse.db
```

Desktop installer для сайта кладётся в:

```text
public/downloads/smartspace/windows/Умный склад-Setup-1.0.0-x64.exe
```

`public/downloads/` исключён из Git: установщики деплоятся на сервер как статические файлы, но не хранятся в репозитории.

## Docker

```bash
docker compose up -d --build
```

API слушает порт `3001`, SQLite хранится в volume `warehouse_db`.

## Что не хранится в Git

Репозиторий не содержит:

- production DB;
- `.env` и секреты;
- `node_modules`;
- `dist`;
- установщики `.dmg`, `.exe`, `.zip` из `public/downloads`;
- desktop-сборки из `desktop/release`;
- временную desktop-сборочную папку `desktop/.build`;
- локальные OpenClaw SQLite-файлы.

Установщики для сайта деплоятся отдельно в `public/downloads` на сервере или публикуются через release/download pipeline.

## Основные маршруты приложения

- `/` — публичная страница продукта.
- `/login` — вход.
- `/app` — 3D-склад.
- `/account` — личный кабинет.
- `/employees` — сотрудники компании.
- `/admin` — админ-панель платформы.
- `/admin/warehouses/:companyId` — просмотр склада компании администратором.
- `/public/item/:qrId` — мобильная QR-карточка объекта.
- `/legal/terms`, `/legal/privacy`, `/legal/cookies`, `/legal/personal-data` — юридические страницы.

## Лицензия

Проект является частной разработкой Open-Factory. Использование, распространение и публикация возможны только с разрешения владельца репозитория.
