# OpenClaw Memory Vault

Obsidian-compatible vault для OpenClaw 2.0 Memory Tree.

Серверная версия создаёт рабочий vault автоматически в:

```text
server/data/openclaw-memory/vault
```

Эта папка в `docs/` — шаблон структуры для локального Obsidian.

Разделы:

- `notes/` — ручные заметки.
- `sources/` — исходники памяти.
- `chunks/` — фрагменты памяти с wikilinks.
- `summaries/` — сводки по источникам и темам.

Локальный tool из `tools/openclaw-memory` можно запускать так:

```bash
npm run openclaw-memory:init
npm run openclaw-memory:ingest
npm run openclaw-memory -- status
```
