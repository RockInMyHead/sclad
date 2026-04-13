/**
 * Автовход в Paperclip (Better Auth): POST sign-in/email → Set-Cookie или токен в JSON.
 * Приоритет заголовков: PAPERCLIP_API_TOKEN / PAPERCLIP_SESSION_COOKIE из .env, затем кэш после логина.
 */

export function paperclipBaseUrl() {
  return (process.env.PAPERCLIP_API_URL || '').trim().replace(/\/$/, '');
}

/**
 * Origin для заголовков Origin/Referer (и sign-in). Задайте PAPERCLIP_PUBLIC_ORIGIN или PAPERCLIP_UI_URL,
 * если PAPERCLIP_API_URL — другой хост/схема (127.0.0.1 vs localhost, IP vs имя) — иначе Paperclip может отвечать 403 Board access.
 */
export function paperclipRequestOrigin() {
  const explicit = (process.env.PAPERCLIP_PUBLIC_ORIGIN || process.env.PAPERCLIP_UI_URL || '').trim();
  if (explicit) {
    try {
      const u = new URL(explicit.startsWith('http') ? explicit : `https://${explicit}`);
      return u.origin;
    } catch {
      /* fall through */
    }
  }
  const base = paperclipBaseUrl();
  if (!base) return '';
  try {
    return new URL(base.startsWith('http') ? base : `http://${base}`).origin;
  } catch {
    return '';
  }
}

/**
 * Если запросы идут на 127.0.0.1, а в браузере Paperclip открыт по IP/домену — подставляем Host от public origin.
 * Иначе Paperclip (assertBoard / PAPERCLIP_PUBLIC_URL) может отвечать 403 Board access.
 */
function paperclipHostHeaderIfNeeded() {
  const origin = paperclipRequestOrigin();
  const base = paperclipBaseUrl();
  if (!origin || !base) return undefined;
  try {
    const pubHost = new URL(origin).host;
    const apiHost = new URL(base.startsWith('http') ? base : `http://${base}`).host;
    if (pubHost !== apiHost) return pubHost;
  } catch {
    /* ignore */
  }
  return undefined;
}

let cachedCookie = '';
let cachedBearer = '';

export function clearPaperclipSessionCache() {
  cachedCookie = '';
  cachedBearer = '';
}

/** true, если заданы email/password и нет ручного токена/cookie */
export function shouldUseAutoLogin() {
  if ((process.env.PAPERCLIP_API_TOKEN || process.env.PAPERCLIP_API_KEY || '').trim()) return false;
  if ((process.env.PAPERCLIP_SESSION_COOKIE || '').trim()) return false;
  const email = (process.env.PAPERCLIP_LOGIN_EMAIL || '').trim();
  const password = (process.env.PAPERCLIP_LOGIN_PASSWORD || '').trim();
  return Boolean(email && password);
}

/** Есть ли на сервере хоть один способ войти в Paperclip как оператор доски */
export function hasPaperclipBoardAuthConfigured() {
  if ((process.env.PAPERCLIP_API_TOKEN || process.env.PAPERCLIP_API_KEY || '').trim()) return true;
  if ((process.env.PAPERCLIP_SESSION_COOKIE || '').trim()) return true;
  return shouldUseAutoLogin();
}

function cookieHeaderFromSetCookie(res) {
  const h = res.headers;
  let list = [];
  if (typeof h.getSetCookie === 'function') {
    list = h.getSetCookie();
  } else {
    const raw = h.get('set-cookie');
    if (raw) {
      list = raw.split(/,(?=\s*[A-Za-z0-9_.-]+=)/).map((s) => s.trim());
    }
  }
  if (!list.length) return '';
  return list
    .map((c) => c.split(';')[0].trim())
    .filter(Boolean)
    .join('; ');
}

function extractBearerFromSignInJson(json) {
  if (!json || typeof json !== 'object') return '';
  const candidates = [
    json.token,
    json.accessToken,
    json.access_token,
    json.session?.token,
    json.data?.session?.token,
    json.session?.jwt,
  ];
  for (const v of candidates) {
    if (typeof v === 'string' && v.length > 20) return v.trim();
  }
  return '';
}

/**
 * @param {boolean} [force] — сбросить кэш и заново войти
 * @returns {Promise<boolean>}
 */
export async function refreshPaperclipBoardSession(force = false) {
  if (!shouldUseAutoLogin()) return false;
  if (force) clearPaperclipSessionCache();
  else if (cachedCookie || cachedBearer) return true;

  const base = paperclipBaseUrl();
  if (!base) throw new Error('PAPERCLIP_API_URL не задан');

  const email = (process.env.PAPERCLIP_LOGIN_EMAIL || '').trim();
  const password = (process.env.PAPERCLIP_LOGIN_PASSWORD || '').trim();
  const pathOverride = (process.env.PAPERCLIP_AUTH_SIGNIN_PATH || '').trim();
  const paths = pathOverride
    ? [pathOverride]
    : ['/api/auth/sign-in/email', '/sign-in/email'];

  const origin = paperclipRequestOrigin() || new URL(base.startsWith('http') ? base : `http://${base}`).origin;

  let lastErr = '';
  for (const p of paths) {
    const path = p.startsWith('/') ? p : `/${p}`;
    const url = `${base}${path}`;
    const signHeaders = {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Origin: origin,
      Referer: `${origin}/`,
    };
    const hostH = paperclipHostHeaderIfNeeded();
    if (hostH) signHeaders.Host = hostH;
    const res = await fetch(url, {
      method: 'POST',
      headers: signHeaders,
      body: JSON.stringify({ email, password, rememberMe: true }),
    });

    const text = await res.text();
    let json;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = null;
    }

    if (res.status === 404) {
      lastErr = `404 ${path}`;
      continue;
    }

    if (!res.ok) {
      const msg = json?.message || json?.error || text || res.statusText;
      throw new Error(`Paperclip sign-in ${res.status} (${path}): ${msg}`);
    }

    const fromCookie = cookieHeaderFromSetCookie(res);
    if (fromCookie) {
      cachedCookie = fromCookie;
      return true;
    }

    const bearer = extractBearerFromSignInJson(json);
    if (bearer) {
      cachedBearer = bearer;
      return true;
    }

    throw new Error(
      `Paperclip sign-in: нет Set-Cookie и токена в ответе (${path}). Ответ: ${text.slice(0, 400)}`,
    );
  }

  throw new Error(
    lastErr
      ? `Paperclip sign-in: не найден endpoint (${paths.join(', ')}). Задайте PAPERCLIP_AUTH_SIGNIN_PATH.`
      : 'Paperclip sign-in: не удалось выполнить запрос',
  );
}

export function getPaperclipHeaders() {
  const h = { Accept: 'application/json' };
  const origin = paperclipRequestOrigin();
  if (origin) {
    h.Origin = origin;
    h.Referer = `${origin}/`;
  }
  const hostH = paperclipHostHeaderIfNeeded();
  if (hostH) h.Host = hostH;
  const t = (process.env.PAPERCLIP_API_TOKEN || process.env.PAPERCLIP_API_KEY || '').trim();
  if (t) {
    h.Authorization = `Bearer ${t}`;
    return h;
  }
  const staticCookie = (process.env.PAPERCLIP_SESSION_COOKIE || '').trim();
  if (staticCookie) {
    h.Cookie = staticCookie;
    return h;
  }
  if (cachedBearer) h.Authorization = `Bearer ${cachedBearer}`;
  else if (cachedCookie) h.Cookie = cachedCookie;
  return h;
}
