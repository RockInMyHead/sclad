/**
 * Интеграция с [Paperclip](https://github.com/paperclipai/paperclip): HTTP API того же процесса.
 * Рекомендуется Paperclip с PAPERCLIP_DEPLOYMENT_MODE=local_trusted (или токен в PAPERCLIP_API_TOKEN).
 * На сервере Smartspace допускается PAPERCLIP_API_KEY как синоним токена (не путать с JWT агента в Paperclip).
 */

import {
  paperclipBaseUrl,
  getPaperclipHeaders,
  clearPaperclipSessionCache,
  shouldUseAutoLogin,
  refreshPaperclipBoardSession,
  hasPaperclipBoardAuthConfigured,
} from './paperclipSession.js';
import { getWarehouseState } from './warehouse.js';

export { refreshPaperclipBoardSession };

export function isPaperclipConfigured() {
  return Boolean(paperclipBaseUrl());
}

export function getPaperclipUiUrl() {
  const explicit = (process.env.PAPERCLIP_UI_URL || '').trim().replace(/\/$/, '');
  if (explicit) return explicit;
  const base = paperclipBaseUrl();
  if (!base) return '';
  try {
    const u = new URL(base);
    if (u.port === '3001' || u.port === '8080') u.port = '3100';
    else if (!u.port || u.port === '') u.port = '3100';
    return u.origin;
  } catch {
    return '';
  }
}

function formatPaperclipHttpError(status, json, text) {
  let msg = json?.error || json?.message || text || String(status);
  const low = String(msg).toLowerCase();
  if (status === 403 && (low.includes('board') || low.includes('access'))) {
    msg +=
      '. Нужна сессия оператора доски (не JWT агента из heartbeat): PAPERCLIP_API_TOKEN — Bearer из Network → любой /api после входа в UI Paperclip; или PAPERCLIP_SESSION_COOKIE; или PAPERCLIP_LOGIN_EMAIL + PAPERCLIP_LOGIN_PASSWORD. Совпадайте хост: задайте PAPERCLIP_PUBLIC_ORIGIN (или PAPERCLIP_UI_URL) тем же origin, что в браузере (127.0.0.1 ≠ localhost). См. server/.env.example.';
  }
  return `Paperclip ${status}: ${msg}`;
}

async function pcFetch(path, options = {}) {
  const { retryAuth = true } = options;
  const base = paperclipBaseUrl();
  if (!base) throw new Error('PAPERCLIP_API_URL не задан');
  const url = `${base}${path.startsWith('/') ? path : `/${path}`}`;

  if (shouldUseAutoLogin()) {
    const h = getPaperclipHeaders();
    if (!h.Authorization && !h.Cookie) {
      await refreshPaperclipBoardSession();
    }
  }

  const runOnce = async () => {
    const res = await fetch(url, { headers: getPaperclipHeaders() });
    const text = await res.text();
    let json;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = { _raw: text };
    }
    if (!res.ok) {
      const err = new Error(formatPaperclipHttpError(res.status, json, text));
      err.status = res.status;
      throw err;
    }
    return json;
  };

  try {
    return await runOnce();
  } catch (e) {
    if (
      retryAuth &&
      shouldUseAutoLogin() &&
      (e.status === 401 || e.status === 403)
    ) {
      clearPaperclipSessionCache();
      await refreshPaperclipBoardSession(true);
      return await pcFetch(path, { retryAuth: false });
    }
    throw e;
  }
}

/** Стабильная точка на полу склада по id агента */
export function stableWarehousePos(agentId) {
  const s = String(agentId);
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (Math.imul(31, h) + s.charCodeAt(i)) | 0;
  const x = ((h % 2600) / 100 - 13) * 0.9;
  const zf = ((((h >> 9) % 2600) / 100 - 13) * 0.9);
  return [x, zf];
}

function mapPaperclipRole(role) {
  const r = String(role || '').toLowerCase();
  if (r.includes('ceo')) return 'ceo';
  if (r.includes('cto') || r.includes('manager') || r.includes('lead')) return 'manager';
  if (r.includes('fork') || r.includes('lift') || r.includes('driver')) return 'forklift';
  if (r.includes('load')) return 'loader';
  if (r.includes('pack')) return 'packer';
  if (r.includes('pick') || r.includes('warehouse')) return 'picker';
  if (r.includes('design')) return 'packer';
  if (r.includes('engineer') || r.includes('dev')) return 'picker';
  return 'picker';
}

function mapPaperclipStatus(status) {
  const s = String(status || '').toLowerCase();
  if (s.includes('pause') || s.includes('pend')) return 'idle';
  if (s.includes('term')) return 'idle';
  if (s === 'idle') return 'idle';
  if (s.includes('run') || s.includes('active')) return 'working';
  return 'moving';
}

/** Приоритет для выбора одной задачи на агента: активный run важнее остального */
function issuePriority(issue) {
  const run = issue?.activeRun;
  const rs = String(run?.status || '').toLowerCase();
  if (rs === 'running') return 4;
  if (rs === 'queued' || rs === 'pending') return 3;
  const st = String(issue?.status || '').toLowerCase();
  if (st === 'in_progress' || st === 'doing') return 2;
  if (st === 'todo' || st === 'open') return 1;
  return 0;
}

/**
 * @param {string} agentId
 * @param {object[]} issues
 */
function pickIssueForAgent(agentId, issues) {
  const id = String(agentId);
  const rel = issues.filter(
    (i) => String(i.assigneeAgentId || '') === id || String(i.activeRun?.agentId || '') === id,
  );
  if (rel.length === 0) return null;
  rel.sort((a, b) => {
    const p = issuePriority(b) - issuePriority(a);
    if (p !== 0) return p;
    const tb = new Date(b.updatedAt || b.lastActivityAt || b.createdAt || 0).getTime();
    const ta = new Date(a.updatedAt || a.lastActivityAt || a.createdAt || 0).getTime();
    return tb - ta;
  });
  return rel[0];
}

/**
 * @param {string} companyId
 * @returns {Promise<object[]>}
 */
async function fetchCompanyIssues(companyId) {
  try {
    const j = await pcFetch(`/api/companies/${encodeURIComponent(companyId)}/issues?limit=80`);
    return Array.isArray(j) ? j : [];
  } catch {
    return [];
  }
}

/**
 * Последняя осмысленная строка из NDJSON-лога opencode (tool description / команда).
 * @param {object} logPayload — ответ GET /api/heartbeat-runs/:id/log
 * @returns {string|null}
 */
function extractFromInner(inner) {
  if (!inner || typeof inner !== 'object') return '';
  const typ = inner.type;
  const part = inner.part;
  if (typ === 'tool_use' && part) {
    const inp = part.state?.input ?? part.input;
    if (inp?.description) return String(inp.description);
    if (inp?.command) return String(inp.command);
  }
  if (typ === 'text' && part?.text) return String(part.text);
  if (typ === 'assistant' && inner.message?.content) {
    const c = inner.message.content;
    if (typeof c === 'string') return c;
  }
  const tu = inner.tool_use ?? inner.toolUse;
  if (tu) {
    const inp = tu.input ?? tu.state?.input;
    if (inp?.description) return String(inp.description);
    if (inp?.command) return String(inp.command);
  }
  if (inner.delta?.tool_calls?.[0]?.function?.name) {
    return String(inner.delta.tool_calls[0].function.name);
  }
  return '';
}

function extractThoughtFromHeartbeatLog(logPayload) {
  let raw = logPayload?.content;
  if (!raw && typeof logPayload === 'string') raw = logPayload;
  if (Array.isArray(logPayload?.lines)) raw = logPayload.lines.join('\n');
  if (!raw || typeof raw !== 'string') return null;
  let last = '';
  const lines = raw.split('\n').filter((l) => l.trim());
  for (const line of lines) {
    let row;
    try {
      row = JSON.parse(line);
    } catch {
      continue;
    }
    const chunkRaw = row.chunk;
    if (chunkRaw) {
      let inner;
      try {
        inner = typeof chunkRaw === 'string' ? JSON.parse(chunkRaw) : chunkRaw;
      } catch {
        continue;
      }
      const got = extractFromInner(inner);
      if (got) last = got;
    } else {
      const got = extractFromInner(row);
      if (got) last = got;
      if (row.message?.content && typeof row.message.content === 'string') {
        last = row.message.content;
      }
    }
  }
  if (!last) {
    const m = [...raw.matchAll(/"description"\s*:\s*"([^"]{4,220})"/g)];
    if (m.length) last = m[m.length - 1][1].replace(/\\n/g, ' ');
  }
  if (!last) {
    const mc = [...raw.matchAll(/"command"\s*:\s*"([^"]{2,220})"/g)];
    if (mc.length) last = mc[mc.length - 1][1].replace(/\\n/g, ' ');
  }
  if (!last) return null;
  const s = last.replace(/\s+/g, ' ').trim();
  if (s.length > 180) return `${s.slice(0, 177)}…`;
  return s;
}

/**
 * @param {string} runId
 * @returns {Promise<string|null>}
 */
async function fetchLiveThoughtForRun(runId) {
  if (!runId) return null;
  try {
    const log = await pcFetch(`/api/heartbeat-runs/${encodeURIComponent(runId)}/log?tail=100`);
    return extractThoughtFromHeartbeatLog(log);
  } catch {
    return null;
  }
}

function initials(name) {
  return String(name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('') || '?';
}

const ROLE_COLORS = {
  ceo: '#DC9F85',
  manager: '#eab308',
  forklift: '#f97316',
  picker: '#3b82f6',
  packer: '#22c55e',
  loader: '#a855f7',
};

/**
 * @returns {Promise<{ ok: boolean, version?: string, error?: string }>}
 */
export async function fetchPaperclipHealth() {
  try {
    const j = await pcFetch('/api/health');
    return { ok: j?.status === 'ok', version: j?.version };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
}

/**
 * @returns {Promise<{ companyId: string, companyName?: string } | null>}
 */
export async function resolvePaperclipCompanyId() {
  const fixed = (process.env.PAPERCLIP_COMPANY_ID || '').trim();
  if (fixed) return { companyId: fixed };

  const list = await pcFetch('/api/companies');
  const rows = Array.isArray(list) ? list : list?.companies || list?.items || [];
  const first = rows[0];
  const id = first?.id || first?.companyId;
  if (!id) return null;
  return { companyId: String(id), companyName: first?.name };
}

/**
 * @param {import('better-sqlite3').Database} db — SQLite склада (стеллажи, палеты, товары)
 * @returns {Promise<{ enabled: boolean, connected: boolean, companyId: string | null, companyName?: string, uiUrl: string, agents: object[], stats: object, error?: string }>}
 */
export async function buildPaperclipWarehouseSnapshot(db) {
  if (!isPaperclipConfigured()) {
    return {
      enabled: false,
      connected: false,
      companyId: null,
      uiUrl: '',
      agents: [],
      stats: { staff: 0, busy: 0, tasks: 0 },
    };
  }

  const uiUrl = getPaperclipUiUrl();
  if (!hasPaperclipBoardAuthConfigured()) {
    return {
      enabled: true,
      connected: false,
      companyId: null,
      uiUrl,
      agents: [],
      stats: { staff: 0, busy: 0, tasks: 0 },
      error:
        'Учётные данные Paperclip для сервера не заданы. В server/.env процесса API добавьте: PAPERCLIP_LOGIN_EMAIL + PAPERCLIP_LOGIN_PASSWORD (как в UI Paperclip), либо PAPERCLIP_API_TOKEN (Bearer из DevTools → Network после входа), либо PAPERCLIP_SESSION_COOKIE. Убедитесь, что заданы PAPERCLIP_PUBLIC_ORIGIN/PAPERCLIP_UI_URL с тем же хостом, что в браузере. Перезапустите сервис API (например systemctl restart smartspace-api).',
    };
  }
  try {
    const health = await fetchPaperclipHealth();
    if (!health.ok) {
      return {
        enabled: true,
        connected: false,
        companyId: null,
        uiUrl,
        agents: [],
        stats: { staff: 0, busy: 0, tasks: 0 },
        error: health.error || 'health failed',
      };
    }

    const co = await resolvePaperclipCompanyId();
    if (!co) {
      return {
        enabled: true,
        connected: true,
        companyId: null,
        uiUrl,
        agents: [],
        stats: { staff: 0, busy: 0, tasks: 0 },
        error: 'Нет компаний в Paperclip — создайте компанию в UI',
      };
    }

    const rawAgents = await pcFetch(`/api/companies/${encodeURIComponent(co.companyId)}/agents`);
    const list = Array.isArray(rawAgents)
      ? rawAgents
      : rawAgents?.agents ?? rawAgents?.data ?? rawAgents?.items ?? [];

    const issues = await fetchCompanyIssues(co.companyId);

    const agents = list.map((a) => {
      const id = String(a.id ?? a.agentId ?? '');
      const name = String(a.name ?? a.agentName ?? 'Агент');
      const role = mapPaperclipRole(a.role);
      let status = mapPaperclipStatus(a.status);
      const issue = pickIssueForAgent(id, issues);

      let currentTask = null;
      if (issue) {
        const ident = issue.identifier ? String(issue.identifier) : '';
        const ititle = issue.title ? String(issue.title) : 'Задача';
        const runSt = issue.activeRun?.status ? String(issue.activeRun.status) : '';
        const runLabel = runSt ? `run: ${runSt}` : `issue: ${issue.status || ''}`;
        currentTask = {
          id: `issue-${issue.id}`,
          title: ident ? `${ident} · ${ititle}` : ititle,
          description: `Paperclip · ${runLabel} · ${String(a.adapterType || '')}`.trim(),
          assigneeId: `pc-${id}`,
          status: runSt === 'running' ? 'in_progress' : 'pending',
          createdAt: new Date(issue.createdAt || Date.now()).getTime(),
        };
        const rs = runSt.toLowerCase();
        if (rs === 'running') status = 'working';
        else if (rs === 'queued' || rs === 'pending') status = 'moving';
        else if (!runSt && String(issue.status || '').toLowerCase() === 'todo') status = 'moving';
      } else if (a.title) {
        const title = String(a.title);
        currentTask = {
          id: `task-${id}`,
          title,
          description: `Paperclip · ${String(a.status || '')} · ${String(a.adapterType || '')}`.trim(),
          assigneeId: `pc-${id}`,
          status: 'in_progress',
          createdAt: Date.now(),
        };
      }

      const [px, pz] = stableWarehousePos(id);

      return {
        id: `pc-${id}`,
        paperclipAgentId: id,
        name,
        role,
        avatar: initials(name),
        status,
        currentTask,
        position: [px, pz],
        targetPosition: null,
        speed: 1.2 + (Math.abs(px + pz) % 7) / 10,
        color: ROLE_COLORS[role] || ROLE_COLORS.picker,
        external: true,
        liveThought: null,
      };
    });

    await Promise.all(
      agents.map(async (agent) => {
        const issue = pickIssueForAgent(agent.paperclipAgentId, issues);
        const run = issue?.activeRun;
        const runId = run?.id;
        if (runId && String(run?.status || '').toLowerCase() === 'running') {
          const t = await fetchLiveThoughtForRun(runId);
          if (t) agent.liveThought = t;
        }
      }),
    );

    const busy = agents.filter((x) => x.status !== 'idle').length;
    const tasks = agents.filter((x) => x.currentTask).length;

    const { shelves, pallets, items } = db ? getWarehouseState(db) : { shelves: [], pallets: [], items: [] };

    /**
     * Добавляем контекст базы данных склада для Paperclip.
     * Это позволяет агентам понимать структуру хранения (стеллажи, палеты, товары).
     */
    const warehouseContext = {
      shelves: shelves.map((s) => ({
        id: s.id,
        name: s.name,
        tiers: s.beamTiers,
        rackType: s.rackType,
      })),
      pallets: pallets.map((p) => ({
        id: p.id,
        name: p.name,
        shelfId: p.shelfId,
        level: p.shelfLevel,
      })),
      items: items.map((it) => ({
        id: it.id,
        name: it.name,
        palletId: it.palletId,
        weight: it.weightKg,
      })),
    };

    return {
      enabled: true,
      connected: true,
      companyId: co.companyId,
      companyName: co.companyName,
      uiUrl,
      agents,
      stats: { staff: agents.length, busy, tasks },
      warehouseContext,
    };
  } catch (e) {
    return {
      enabled: true,
      connected: false,
      companyId: null,
      uiUrl,
      agents: [],
      stats: { staff: 0, busy: 0, tasks: 0 },
      error: e instanceof Error ? e.message : String(e),
    };
  }
}
