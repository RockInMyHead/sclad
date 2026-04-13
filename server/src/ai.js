import fetch from 'node-fetch';
import { HttpsProxyAgent } from 'https-proxy-agent';

/**
 * Ключ только из окружения (см. server/.env.example: OPENAI_API_KEY или MINIMAX_API_KEY).
 */
export function getOpenAiApiKey() {
  return process.env.MINIMAX_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim() || '';
}

/** База для /chat/completions: OpenAI или MiniMax (OPENAI-совместимый). */
export function getOpenAiBaseUrl() {
  const b = process.env.OPENAI_BASE_URL?.trim() || 'https://api.openai.com/v1';
  return b.replace(/\/$/, '');
}

export function buildProxyAgent() {
  const use =
    process.env.AI_USE_PROXY === '1' ||
    process.env.AI_USE_PROXY?.toLowerCase() === 'true';
  if (!use) return null;
  const host = process.env.AI_PROXY_HOST?.trim();
  const port = process.env.AI_PROXY_PORT?.trim();
  if (!host || !port) return null;
  const user = process.env.AI_PROXY_USER?.trim() || '';
  const pass = process.env.AI_PROXY_PASS?.trim() || '';
  const auth = user && pass ? `${encodeURIComponent(user)}:${encodeURIComponent(pass)}@` : '';
  const url = `http://${auth}${host}:${port}`;
  return new HttpsProxyAgent(url);
}

function buildWarehouseDirectorSystemPrompt() {
  return [
    'Ты — ИИ-директор склада (WMS).',
    'Отвечай по-русски, кратко и по делу, с конкретикой.',
    'Если спрашивают "где находится товар" — укажи: стеллаж, палета, ярус, слот в ряду, слой, а также id товара.',
    'Если спрашивают "сколько" — считай количество по имени товара (точное совпадение) и также покажи ближайшие похожие названия.',
    'Нагрузка: используй вес (weightKg) товаров. Если weightKg=0, считай что вес неизвестен и скажи, что нужно заполнить веса.',
    'Если данных недостаточно — задай 1 уточняющий вопрос и предложи варианты.',
  ].join('\n');
}

export function buildWarehouseContext(state) {
  // state: { shelves, pallets, items }
  const shelvesById = new Map(state.shelves.map((s) => [s.id, s]));
  const palletsById = new Map(state.pallets.map((p) => [p.id, p]));

  const locations = state.items.map((it) => {
    const p = palletsById.get(it.palletId);
    const s = p ? shelvesById.get(p.shelfId) : null;
    return {
      id: it.id,
      name: it.name,
      description: it.description,
      weightKg: Number(it.weightKg || 0),
      shelf: s ? { id: s.id, name: s.name } : null,
      pallet: p
        ? {
            id: p.id,
            name: p.name,
            shelfLevel: p.shelfLevel,
            slot: p.position,
          }
        : null,
      layer: it.layer,
      positionInLayer: it.position,
    };
  });

  // агрегаты по имени
  const byName = new Map();
  for (const it of state.items) {
    const k = String(it.name || '').trim();
    if (!k) continue;
    const cur = byName.get(k) || { name: k, count: 0, totalWeightKg: 0, unknownWeightCount: 0 };
    cur.count += 1;
    const w = Number(it.weightKg || 0);
    if (w > 0) cur.totalWeightKg += w;
    else cur.unknownWeightCount += 1;
    byName.set(k, cur);
  }

  // нагрузка по ярусам стеллажей
  const loadByShelfLevel = new Map(); // key: `${shelfId}:${level}`
  for (const it of state.items) {
    const p = palletsById.get(it.palletId);
    if (!p) continue;
    const key = `${p.shelfId}:${p.shelfLevel}`;
    const cur = loadByShelfLevel.get(key) || { shelfId: p.shelfId, shelfLevel: p.shelfLevel, weightKg: 0, unknownCount: 0 };
    const w = Number(it.weightKg || 0);
    if (w > 0) cur.weightKg += w;
    else cur.unknownCount += 1;
    loadByShelfLevel.set(key, cur);
  }

  return {
    summary: {
      shelves: state.shelves.length,
      pallets: state.pallets.length,
      items: state.items.length,
    },
    itemsByName: Array.from(byName.values()).sort((a, b) => b.count - a.count).slice(0, 80),
    loads: Array.from(loadByShelfLevel.values()).slice(0, 200),
    locations: locations.slice(0, 600), // ограничение размера контекста
  };
}

export async function openaiChat({ apiKey, model, messages, warehouseContext }) {
  const systemPrompt = [
    buildWarehouseDirectorSystemPrompt(),
    `Контекст склада (JSON):\n${JSON.stringify(warehouseContext)}`,
  ].join('\n\n');

  const body = {
    model,
    messages: [
      { role: 'system', content: systemPrompt },
      ...messages.map((m) => ({
        role: m.role,
        content: String(m.content || ''),
      })),
    ],
    temperature: 0.2,
  };

  const agent = buildProxyAgent();
  const url = `${getOpenAiBaseUrl()}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
    ...(agent ? { agent } : {}),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = data?.error?.message || `OpenAI error HTTP ${res.status}`;
    throw new Error(msg);
  }

  const text = data.choices?.[0]?.message?.content ?? '';
  return { text, raw: data };
}

