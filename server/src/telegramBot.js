import fetch from 'node-fetch';
import { getWarehouseState, getEmployeeActions } from './warehouse.js';
import { buildWarehouseContext, getDefaultChatModel, getOpenAiApiKey, openaiChat } from './ai.js';
import { addAgentChatMessage } from './autonomousAgents.js';
import { recallOpenClawMemory } from './openclawMemory.js';

const TELEGRAM_API = 'https://api.telegram.org';
const AGENT_DISPLAY_NAME = 'агент OpenFactory';
const TELEGRAM_RETRY_DELAYS_MS = [700, 1600, 3500];
const activeBotStops = new Map();
let activeDb = null;

export function ensureTelegramBotSchema(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS openclaw_telegram_bots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      token TEXT NOT NULL,
      company_id INTEGER NOT NULL REFERENCES companies(id),
      agent_id TEXT NOT NULL DEFAULT 'openclaw',
      allowed_chat_ids TEXT NOT NULL DEFAULT '',
      enabled INTEGER NOT NULL DEFAULT 1,
      username TEXT DEFAULT '',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);
}

export function serializeTelegramBot(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    companyId: row.company_id,
    agentId: row.agent_id,
    allowedChatIds: row.allowed_chat_ids || '',
    enabled: row.enabled === 1,
    username: row.username || '',
    tokenMasked: maskTelegramToken(row.token),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function maskTelegramToken(token) {
  const value = String(token || '');
  const [id, secret = ''] = value.split(':');
  if (!id || !secret) return value ? '***' : '';
  return `${id}:${secret.slice(0, 4)}***${secret.slice(-4)}`;
}

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim();
  if (!token) return null;

  const allowedChatIds = String(process.env.TELEGRAM_ALLOWED_CHAT_IDS || '')
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

  return {
    token,
    allowedChatIds: new Set(allowedChatIds),
    companyId: Math.max(1, Number(process.env.TELEGRAM_COMPANY_ID || 1) || 1),
    agentId: process.env.TELEGRAM_AGENT_ID?.trim() || 'openclaw',
  };
}

function parseAllowedChatIds(raw) {
  return new Set(
    String(raw || '')
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean),
  );
}

function companyOpenClawEnabled(db, companyId) {
  try {
    const raw = db.prepare('SELECT features FROM companies WHERE id = ?').get(companyId)?.features;
    if (!raw) return true;
    const features = JSON.parse(raw);
    return features.openclawAgent !== false;
  } catch {
    return true;
  }
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function getTelegramRetryDelay(error, attemptIndex) {
  const message = error instanceof Error ? error.message : String(error || '');
  const retryAfter = message.match(/retry after (\d+)/i)?.[1];
  if (retryAfter) return Math.max(1000, Number(retryAfter) * 1000);
  if (/ECONNRESET|EAI_AGAIN|ETIMEDOUT|network|socket|timeout|HTTP 5\d\d/i.test(message)) {
    return TELEGRAM_RETRY_DELAYS_MS[attemptIndex] ?? 0;
  }
  return 0;
}

async function telegramRequest(token, method, body) {
  let lastError = null;
  for (let attempt = 0; attempt <= TELEGRAM_RETRY_DELAYS_MS.length; attempt += 1) {
    try {
      const res = await fetch(`${TELEGRAM_API}/bot${token}/${method}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.ok === false) {
        throw new Error(data?.description || `Telegram HTTP ${res.status}`);
      }
      return data.result;
    } catch (e) {
      lastError = e;
      const delay = getTelegramRetryDelay(e, attempt);
      if (!delay || attempt >= TELEGRAM_RETRY_DELAYS_MS.length) break;
      console.warn(`Telegram ${method} retry ${attempt + 1}:`, safeTelegramError(e));
      await wait(delay);
    }
  }
  throw lastError;
}

function safeTelegramError(error) {
  const raw = error instanceof Error ? error.message : String(error || 'Unknown Telegram error');
  return raw.replace(/bot\d+:[A-Za-z0-9_-]+/g, 'bot***');
}

function sanitizeTelegramText(raw) {
  return String(raw || '')
    .replace(/\*\*([^*\n][\s\S]*?[^*\n])\*\*/g, '$1')
    .replace(/__([^_\n][\s\S]*?[^_\n])__/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/[ \t]+\n/g, '\n')
    .trim();
}

async function sendTelegramMessage(token, chatId, text) {
  return telegramRequest(token, 'sendMessage', {
    chat_id: chatId,
    text: sanitizeTelegramText(text).slice(0, 3900),
  });
}

function isAllowedChat(config, chatId) {
  return config.allowedChatIds.size === 0 || config.allowedChatIds.has(String(chatId));
}

function buildTelegramWarehouseContext(db, companyId) {
  const state = getWarehouseState(db, companyId) || { shelves: [], pallets: [], boxes: [], items: [] };
  const ctx = buildWarehouseContext(state);
  const employeeActions = getEmployeeActions(db, companyId, { limit: 30 });

  return {
    ...ctx,
    damaged: {
      pallets: state.pallets.filter((p) => p.condition === 'damaged').map((p) => ({
        id: p.id,
        name: p.name,
        shelfId: p.shelfId,
        shelfLevel: p.shelfLevel,
        position: p.position,
      })),
      boxes: state.boxes.filter((b) => b.condition === 'damaged').map((b) => ({
        id: b.id,
        name: b.name,
        shelfId: b.shelfId,
        shelfLevel: b.shelfLevel,
        position: b.position,
      })),
    },
    employeeActions: employeeActions.map((a) => ({
      user: a.user_login,
      action: a.action_type,
      target: a.target_type,
      name: a.target_name,
      time: a.created_at,
      details: a.details,
    })),
  };
}

function buildAccountHelpText() {
  return [
    'Агент OpenFactory на связи.',
    '',
    'Доступы для входа:',
    '1. Директор склада: director / director',
    '2. Сотрудник: employee / employee',
    '3. Админ-панель: admin / admin!',
    '',
    'Как добавить пользователя:',
    '1. Откройте сайт: http://159.194.215.13/',
    '2. Войдите как директор или админ.',
    '3. Откройте панель управления / админ-панель.',
    '4. Добавьте сотрудника: логин, пароль, компанию и права.',
    '',
    'Команды:',
    '/accounts - доступы и добавление пользователей',
    '/model - текущая модель агента OpenFactory',
    '/status - краткий статус склада без MiniMax',
    '',
    'Обычный текст отправляется в MiniMax. Если у MiniMax лимит, команды выше всё равно работают.',
  ].join('\n');
}

function buildLocalStatusText(db, companyId) {
  const state = getWarehouseState(db, companyId) || { shelves: [], pallets: [], boxes: [], items: [] };
  const damagedPallets = state.pallets.filter((p) => p.condition === 'damaged');
  const damagedBoxes = state.boxes.filter((b) => b.condition === 'damaged');
  return [
    'Статус склада:',
    `Стеллажей: ${state.shelves.length}`,
    `Палет: ${state.pallets.length}`,
    `Коробок: ${state.boxes.length}`,
    `Товаров: ${state.items.length}`,
    `Повреждённых палет: ${damagedPallets.length}`,
    `Сломанных коробок: ${damagedBoxes.length}`,
  ].join('\n');
}

async function handleTelegramMessage(db, config, message) {
  const chatId = message?.chat?.id;
  const text = String(message?.text || '').trim();
  if (!chatId || !text) return;

  if (!isAllowedChat(config, chatId)) {
    await sendTelegramMessage(config.token, chatId, 'Этот Telegram-чат не разрешён для агента OpenFactory.');
    return;
  }
  if (!companyOpenClawEnabled(db, config.companyId)) {
    await sendTelegramMessage(config.token, chatId, 'Агент OpenClaw отключён для этого склада.');
    return;
  }

  if (text === '/start') {
    await sendTelegramMessage(config.token, chatId, buildAccountHelpText());
    return;
  }

  if (text === '/help' || text === '/accounts' || /логин|доступ|аккаунт|пользовател/i.test(text)) {
    await sendTelegramMessage(config.token, chatId, buildAccountHelpText());
    return;
  }

  if (text === '/status') {
    await sendTelegramMessage(config.token, chatId, buildLocalStatusText(db, config.companyId));
    return;
  }

  if (text === '/model') {
    await sendTelegramMessage(config.token, chatId, `Агент OpenFactory использует модель: ${getDefaultChatModel()}`);
    return;
  }

  if (text === '/ping') {
    await sendTelegramMessage(config.token, chatId, 'pong: агент OpenFactory получает сообщения');
    return;
  }

  const apiKey = getOpenAiApiKey();
  if (!apiKey) {
    await sendTelegramMessage(config.token, chatId, 'MiniMax не настроен: нет MINIMAX_API_KEY в server/.env.');
    return;
  }

  addAgentChatMessage(db, config.agentId, 'user', `[Telegram ${chatId}] ${text}`);
  const memoryContext = recallOpenClawMemory(text, { maxChars: 3600 });

  try {
    const out = await openaiChat({
      apiKey,
      model: getDefaultChatModel(),
      messages: [
        {
          role: 'user',
          content: `Ты — ${AGENT_DISPLAY_NAME}, Telegram-ассистент склада. Никогда не называй себя OpenClaw. Не выводи <think>, reasoning, размышления или внутренний ход мыслей. Не используй Markdown-разметку: без **жирного**, заголовков # и backticks. Отвечай кратко и по делу.\n\n${memoryContext ? `Долговременная память OpenClaw:\n${memoryContext}\n\n` : ''}Вопрос пользователя: ${text}`,
        },
      ],
      warehouseContext: buildTelegramWarehouseContext(db, config.companyId),
    });

    const reply = out.text || 'Нет ответа от MiniMax.';
    addAgentChatMessage(db, config.agentId, 'assistant', `[Telegram ${chatId}] ${reply}`);
    await sendTelegramMessage(config.token, chatId, reply);
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : 'Ошибка MiniMax';
    await sendTelegramMessage(
      config.token,
      chatId,
      /usage limit exceeded|rate limit|quota/i.test(msg)
        ? `MiniMax временно недоступен: достигнут лимит провайдера. Попробуйте позже.\n\n${buildAccountHelpText()}`
        : `Ошибка агента OpenFactory: ${msg}`,
    );
  }
}

export async function startTelegramBot(db) {
  activeDb = db;
  ensureTelegramBotSchema(db);
  await reloadTelegramBots(db);
  return () => stopAllTelegramBots();
}

export async function reloadTelegramBots(db = activeDb) {
  if (!db) return;
  ensureTelegramBotSchema(db);
  stopAllTelegramBots();

  const configs = [];
  const envConfig = getTelegramConfig();
  if (envConfig) configs.push({ ...envConfig, id: 'env', name: 'ENV Telegram bot' });

  const rows = db.prepare('SELECT * FROM openclaw_telegram_bots WHERE enabled = 1 ORDER BY id ASC').all();
  for (const row of rows) {
    configs.push({
      id: `db:${row.id}`,
      name: row.name,
      token: row.token,
      allowedChatIds: parseAllowedChatIds(row.allowed_chat_ids),
      companyId: Math.max(1, Number(row.company_id) || 1),
      agentId: row.agent_id || 'openclaw',
      dbId: row.id,
    });
  }

  if (configs.length === 0) {
    console.log('Telegram bots disabled: no active bot configs');
    return;
  }

  for (const config of configs) {
    void startTelegramBotConfig(db, config);
  }
}

function stopAllTelegramBots() {
  for (const stop of activeBotStops.values()) stop();
  activeBotStops.clear();
}

async function startTelegramBotConfig(db, config) {
  let offset = 0;
  let stopped = false;
  activeBotStops.set(config.id, () => {
    stopped = true;
  });

  try {
    await telegramRequest(config.token, 'deleteWebhook', { drop_pending_updates: false });
    const me = await telegramRequest(config.token, 'getMe', {});
    const username = me.username || me.first_name || 'bot';
    if (config.dbId) {
      db.prepare("UPDATE openclaw_telegram_bots SET username = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?").run(username, config.dbId);
    }
    console.log(`Telegram bot enabled: @${username}`);
  } catch (e) {
    console.error('Telegram bot init failed:', safeTelegramError(e));
  }

  const loop = async () => {
    while (!stopped) {
      try {
        const updates = await telegramRequest(config.token, 'getUpdates', {
          offset,
          timeout: 10,
          allowed_updates: ['message'],
        });

        for (const update of updates) {
          try {
            if (update.message) {
              await handleTelegramMessage(db, config, update.message);
            }
          } catch (e) {
            console.error('Telegram message handling failed:', safeTelegramError(e));
          } finally {
            offset = Math.max(offset, Number(update.update_id) + 1);
          }
        }
      } catch (e) {
        console.error('Telegram polling failed:', safeTelegramError(e));
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  };

  void loop();
}
