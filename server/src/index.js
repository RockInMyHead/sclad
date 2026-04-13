import express from 'express';
import cors from 'cors';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Database from 'better-sqlite3';
import { mkdirSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { randomInt, randomBytes } from 'node:crypto';
import { initWarehouseSchema, getWarehouseState, saveWarehouseState, searchItems } from './warehouse.js';
import { buildWarehouseContext, openaiChat, getOpenAiApiKey } from './ai.js';
import { sendVerificationEmail, sendPasswordResetEmail, getSmtpConfig } from './verificationEmail.js';
import {
  isPaperclipConfigured,
  getPaperclipUiUrl,
  buildPaperclipWarehouseSnapshot,
  refreshPaperclipBoardSession,
} from './paperclipIntegration.js';

dotenv.config();

const __dirname = dirname(fileURLToPath(import.meta.url));
const JWT_SECRET = process.env.JWT_SECRET || 'dev-only-secret-change-me';
const PORT = Number(process.env.PORT) || 3001;
const DEFAULT_COMPANY = process.env.DEFAULT_COMPANY || 'Умный склад';

const dataDir = join(__dirname, '..', 'data');
mkdirSync(dataDir, { recursive: true });
const dbPath = join(dataDir, 'warehouse.db');
const db = new Database(dbPath);
initWarehouseSchema(db);

db.exec(`
  CREATE TABLE IF NOT EXISTS companies (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('director', 'employee')),
    company_id INTEGER REFERENCES companies(id),
    permissions TEXT NOT NULL DEFAULT '[]'
  );
`);

/**
 * Старые БД: role IN ('admin','employee'). Новый код — director/employee.
 * REPLACE TABLE, иначе UPDATE admin→director падает с SQLITE_CONSTRAINT_CHECK.
 */
function migrateLegacyUsersRoleCheck() {
  const row = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='users'").get();
  const sql = row?.sql || '';
  if (!sql.includes("'admin'") || sql.includes("'director'")) return;

  const users = db.prepare('SELECT * FROM users').all();
  let companyId = db.prepare('SELECT id FROM companies ORDER BY id LIMIT 1').get()?.id;
  if (!companyId) {
    const ins = db.prepare('INSERT INTO companies (name) VALUES (?)').run(DEFAULT_COMPANY);
    companyId = ins.lastInsertRowid;
  }

  db.exec(`CREATE TABLE users__new (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    login TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('director', 'employee')),
    company_id INTEGER REFERENCES companies(id),
    permissions TEXT NOT NULL DEFAULT '[]'
  );`);

  const insert = db.prepare(
    'INSERT INTO users__new (id, login, password_hash, role, company_id, permissions) VALUES (?, ?, ?, ?, ?, ?)',
  );

  const tx = db.transaction(() => {
    for (const u of users) {
      const newRole = u.role === 'admin' ? 'director' : 'employee';
      const defaultPerms =
        newRole === 'director'
          ? JSON.stringify(['manage_company', 'manage_users'])
          : JSON.stringify(['view_warehouse']);
      let perms = defaultPerms;
      if (typeof u.permissions === 'string' && u.permissions.trim()) {
        try {
          JSON.parse(u.permissions);
          perms = u.permissions;
        } catch {
          /* keep defaultPerms */
        }
      }
      const cid = u.company_id != null ? u.company_id : companyId;
      insert.run(u.id, u.login, u.password_hash, newRole, cid, perms);
    }
    db.exec('DROP TABLE users');
    db.exec('ALTER TABLE users__new RENAME TO users');
  });
  tx();

  const maxId = db.prepare('SELECT MAX(id) AS m FROM users').get()?.m ?? 0;
  db.prepare('INSERT OR REPLACE INTO sqlite_sequence(name, seq) VALUES (?, ?)').run('users', maxId);

  console.log('Migrated users: admin→director, обновлён CHECK ролей');
}

migrateLegacyUsersRoleCheck();

function ensureUserEmailColumns() {
  const cols = db.prepare("PRAGMA table_info('users')").all().map((c) => c.name);
  if (!cols.includes('email_verified')) {
    db.exec('ALTER TABLE users ADD COLUMN email_verified INTEGER NOT NULL DEFAULT 1');
  }
  if (!cols.includes('verification_code_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN verification_code_hash TEXT');
  }
  if (!cols.includes('verification_expires_at')) {
    db.exec('ALTER TABLE users ADD COLUMN verification_expires_at INTEGER');
  }
}

ensureUserEmailColumns();

function ensurePasswordResetsTable() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token TEXT NOT NULL UNIQUE,
      expires_at INTEGER NOT NULL
    );
  `);
  db.exec(`CREATE INDEX IF NOT EXISTS idx_password_resets_token ON password_resets(token)`);
}

ensurePasswordResetsTable();

function seedIfEmpty() {
  const row = db.prepare('SELECT COUNT(*) AS c FROM users').get();
  if (row.c > 0) return;
  const company = db.prepare('INSERT INTO companies (name) VALUES (?)').run(DEFAULT_COMPANY);
  const companyId = company.lastInsertRowid;
  const directorHash = bcrypt.hashSync('director', 10);
  const employeeHash = bcrypt.hashSync('employee', 10);
  db.prepare(
    'INSERT INTO users (login, password_hash, role, company_id, permissions) VALUES (?, ?, ?, ?, ?)',
  ).run('director', directorHash, 'director', companyId, JSON.stringify(['manage_company', 'manage_users']));
  db.prepare(
    'INSERT INTO users (login, password_hash, role, company_id, permissions) VALUES (?, ?, ?, ?, ?)',
  ).run('employee', employeeHash, 'employee', companyId, JSON.stringify(['view_warehouse']));
  console.log('Seeded users: director/director, employee/employee (компания: %s)', DEFAULT_COMPANY);
}

seedIfEmpty();

/** Учётная запись для входа директора (в т.ч. /admin). Задаётся через ADMIN_LOGIN / ADMIN_PASSWORD в .env */
function ensureAdminPanelUser() {
  const login = String(process.env.ADMIN_LOGIN ?? '135797531AaA!').trim();
  const password = String(process.env.ADMIN_PASSWORD ?? 'adm!n');
  if (!login || !password) return;
  let companyId = db.prepare('SELECT id FROM companies ORDER BY id LIMIT 1').get()?.id;
  if (!companyId) {
    const ins = db.prepare('INSERT INTO companies (name) VALUES (?)').run(DEFAULT_COMPANY);
    companyId = ins.lastInsertRowid;
  }
  const hash = bcrypt.hashSync(password, 10);
  const perms = JSON.stringify(['manage_company', 'manage_users']);
  const row = db.prepare('SELECT id FROM users WHERE login = ?').get(login);
  if (row) {
    db.prepare(
      'UPDATE users SET password_hash = ?, role = ?, company_id = ?, permissions = ?, email_verified = 1 WHERE login = ?',
    ).run(hash, 'director', companyId, perms, login);
  } else {
    db.prepare(
      'INSERT INTO users (login, password_hash, role, company_id, permissions, email_verified) VALUES (?, ?, ?, ?, ?, 1)',
    ).run(login, hash, 'director', companyId, perms);
  }
}

ensureAdminPanelUser();

const existingUserCols = db.prepare("PRAGMA table_info('users')").all().map((r) => r.name);
if (!existingUserCols.includes('company_id')) {
  db.exec('ALTER TABLE users ADD COLUMN company_id INTEGER REFERENCES companies(id)');
}
if (!existingUserCols.includes('permissions')) {
  db.exec("ALTER TABLE users ADD COLUMN permissions TEXT NOT NULL DEFAULT '[]'");
}
try {
  db.prepare("UPDATE users SET role = 'director' WHERE role = 'admin'").run();
} catch (e) {
  if (e?.code !== 'SQLITE_CONSTRAINT_CHECK') throw e;
}

const companyCountRow = db.prepare('SELECT COUNT(*) AS c FROM companies').get();
if (companyCountRow.c === 0) {
  const company = db.prepare('INSERT INTO companies (name) VALUES (?)').run(DEFAULT_COMPANY);
  db.prepare('UPDATE users SET company_id = ? WHERE company_id IS NULL').run(company.lastInsertRowid);
}

const app = express();
app.use(cors());
app.use(express.json());

function serializeUser(userRow) {
  if (!userRow) return null;
  let permissions = [];
  try {
    permissions = JSON.parse(userRow.permissions || '[]');
  } catch {
    permissions = [];
  }
  return {
    id: userRow.id,
    login: userRow.login,
    role: userRow.role,
    companyId: userRow.company_id ?? null,
    companyName: userRow.company_name || null,
    permissions: Array.isArray(permissions) ? permissions : [],
  };
}

function isEmail(s) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(s).trim());
}

function issueAuthToken(user) {
  return jwt.sign({ sub: user.id, login: user.login, role: user.role }, JWT_SECRET, { expiresIn: '7d' });
}

/** Лимит повторной отправки кода: 5 писем за 15 минут на email */
const resendBuckets = new Map();
function getResendState(login) {
  const key = String(login).toLowerCase().trim();
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const max = 5;
  let s = resendBuckets.get(key);
  if (!s || s.resetAt <= now) {
    s = { count: 0, resetAt: now + windowMs };
    resendBuckets.set(key, s);
  }
  if (s.count >= max) return { ok: false };
  return { ok: true, key, s };
}

function commitResend(key, s) {
  s.count += 1;
  resendBuckets.set(key, s);
}

/** Лимит запросов «забыли пароль»: 5 за 15 минут на адрес */
const forgotPasswordBuckets = new Map();
function getForgotPasswordRate(login) {
  const key = String(login).toLowerCase().trim();
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const max = 5;
  let s = forgotPasswordBuckets.get(key);
  if (!s || s.resetAt <= now) {
    s = { count: 0, resetAt: now + windowMs };
    forgotPasswordBuckets.set(key, s);
  }
  if (s.count >= max) return { ok: false };
  return { ok: true, key, s };
}

function commitForgotPassword(key, s) {
  s.count += 1;
  forgotPasswordBuckets.set(key, s);
}

function directorOnly(req, res, next) {
  if (req.user.role !== 'director') {
    return res.status(403).json({ error: 'Нужны права директора' });
  }
  next();
}

app.post('/api/auth/login', (req, res) => {
  const { login, password } = req.body || {};
  if (!login || !password) {
    return res.status(400).json({ error: 'Нужны логин и пароль' });
  }
  const user = db
    .prepare(
      `SELECT u.*, c.name AS company_name FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       WHERE login = ?`,
    )
    .get(String(login).trim());
  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный логин или пароль' });
  }
  if (user.email_verified !== 1) {
    return res.status(403).json({
      error: 'Подтвердите email — введите 6-значный код из письма',
      code: 'EMAIL_NOT_VERIFIED',
    });
  }
  const token = issueAuthToken(user);
  res.json({
    token,
    user: serializeUser(user),
  });
});

app.post('/api/auth/verify-email', (req, res) => {
  try {
    const { login, code } = req.body || {};
    if (!login || code === undefined || code === null) {
      return res.status(400).json({ error: 'Нужны email и код' });
    }
    const trimmed = String(login).trim();
    const codeStr = String(code).replace(/\D/g, '').slice(0, 6);
    if (codeStr.length !== 6) {
      return res.status(400).json({ error: 'Код должен содержать 6 цифр' });
    }
    const user = db
      .prepare(
        `SELECT u.*, c.name AS company_name FROM users u
         LEFT JOIN companies c ON u.company_id = c.id
         WHERE u.login = ?`,
      )
      .get(trimmed);
    if (!user) {
      return res.status(400).json({ error: 'Пользователь не найден' });
    }
    if (user.email_verified === 1) {
      return res.status(400).json({ error: 'Email уже подтверждён. Войдите с паролем.' });
    }
    if (!user.verification_code_hash || user.verification_expires_at == null) {
      return res.status(400).json({ error: 'Запросите код повторно на странице входа' });
    }
    if (user.verification_expires_at < Date.now()) {
      return res.status(400).json({ error: 'Срок кода истёк. Запросите новый' });
    }
    if (!bcrypt.compareSync(codeStr, user.verification_code_hash)) {
      return res.status(400).json({ error: 'Неверный код' });
    }
    db.prepare(
      'UPDATE users SET email_verified = 1, verification_code_hash = NULL, verification_expires_at = NULL WHERE id = ?',
    ).run(user.id);
    const fresh = db
      .prepare(
        `SELECT u.*, c.name AS company_name FROM users u
         LEFT JOIN companies c ON u.company_id = c.id
         WHERE u.id = ?`,
      )
      .get(user.id);
    const token = issueAuthToken(fresh);
    res.json({ token, user: serializeUser(fresh) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось подтвердить email' });
  }
});

app.post('/api/auth/resend-verification', async (req, res) => {
  try {
    const { login } = req.body || {};
    if (!login) {
      return res.status(400).json({ error: 'Укажите email' });
    }
    const trimmed = String(login).trim();
    if (!isEmail(trimmed)) {
      return res.status(400).json({ error: 'Некорректный email' });
    }
    const rate = getResendState(trimmed);
    if (!rate.ok) {
      return res.status(429).json({ error: 'Слишком много запросов. Подождите до 15 минут.' });
    }
    const user = db
      .prepare('SELECT id, email_verified, verification_code_hash, verification_expires_at FROM users WHERE login = ?')
      .get(trimmed);
    if (!user) {
      return res.status(404).json({ error: 'Пользователь не найден' });
    }
    if (user.email_verified === 1) {
      return res.status(400).json({ error: 'Email уже подтверждён' });
    }
    const prev = {
      verification_code_hash: user.verification_code_hash,
      verification_expires_at: user.verification_expires_at,
    };
    const plainCode = String(randomInt(100000, 1000000));
    const codeHash = bcrypt.hashSync(plainCode, 10);
    const expiresAt = Date.now() + 15 * 60 * 1000;
    db.prepare('UPDATE users SET verification_code_hash = ?, verification_expires_at = ? WHERE id = ?').run(
      codeHash,
      expiresAt,
      user.id,
    );
    try {
      const smtpCfg = getSmtpConfig();
      if (!smtpCfg) {
        db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(user.id);
        console.log(`[DEV] Автоматическая верификация при повторном запросе для ${trimmed} (SMTP не настроен)`);
        commitResend(rate.key, rate.s);
        return res.json({ ok: true, devAutoVerified: true });
      }
      await sendVerificationEmail({ to: trimmed, code: plainCode, login: trimmed });
    } catch (e) {
      console.error(e);
      db.prepare('UPDATE users SET verification_code_hash = ?, verification_expires_at = ? WHERE id = ?').run(
        prev.verification_code_hash,
        prev.verification_expires_at,
        user.id,
      );
      return res.status(502).json({ error: 'Не удалось отправить письмо. Проверьте настройки SMTP.' });
    }
    commitResend(rate.key, rate.s);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось отправить код' });
  }
});

app.post('/api/auth/forgot-password', async (req, res) => {
  try {
    const { login } = req.body || {};
    if (!login || !String(login).trim()) {
      return res.status(400).json({ error: 'Укажите email' });
    }
    const trimmed = String(login).trim();
    const rate = getForgotPasswordRate(trimmed);
    if (!rate.ok) {
      return res.status(429).json({ error: 'Слишком много запросов. Подождите до 15 минут.' });
    }
    const user = db.prepare('SELECT id, login FROM users WHERE login = ?').get(trimmed);
    if (!user) {
      commitForgotPassword(rate.key, rate.s);
      return res.json({ ok: true });
    }
    if (!isEmail(user.login)) {
      commitForgotPassword(rate.key, rate.s);
      return res.json({ ok: true });
    }
    const token = randomBytes(32).toString('hex');
    const expiresAt = Date.now() + 60 * 60 * 1000;
    const appUrl = (process.env.PUBLIC_APP_URL || 'http://localhost:5173').replace(/\/$/, '');
    const resetUrl = `${appUrl}/reset-password?token=${encodeURIComponent(token)}`;
    db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(user.id);
    db.prepare('INSERT INTO password_resets (user_id, token, expires_at) VALUES (?, ?, ?)').run(
      user.id,
      token,
      expiresAt,
    );
    try {
      const smtpCfg = getSmtpConfig();
      if (!smtpCfg) {
        console.log(`[DEV] Сброс пароля (SMTP не настроен). Ссылка: ${resetUrl}`);
        commitForgotPassword(rate.key, rate.s);
        return res.json({ ok: true });
      }
      await sendPasswordResetEmail({ to: user.login, login: user.login, resetUrl });
    } catch (e) {
      console.error(e);
      db.prepare('DELETE FROM password_resets WHERE token = ?').run(token);
      return res.status(502).json({ error: 'Не удалось отправить письмо. Проверьте SMTP.' });
    }
    commitForgotPassword(rate.key, rate.s);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка запроса' });
  }
});

app.post('/api/auth/reset-password', (req, res) => {
  try {
    const { token, newPassword } = req.body || {};
    if (!token || newPassword === undefined || newPassword === null) {
      return res.status(400).json({ error: 'Нужны токен и новый пароль' });
    }
    const pw = String(newPassword);
    if (pw.length < 6) {
      return res.status(400).json({ error: 'Пароль не короче 6 символов' });
    }
    const t = String(token).trim();
    const row = db.prepare('SELECT user_id, expires_at FROM password_resets WHERE token = ?').get(t);
    if (!row || row.expires_at < Date.now()) {
      return res.status(400).json({ error: 'Ссылка недействительна или истекла' });
    }
    const hash = bcrypt.hashSync(pw, 10);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, row.user_id);
    db.prepare('DELETE FROM password_resets WHERE user_id = ?').run(row.user_id);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось сменить пароль' });
  }
});

app.post('/api/register', async (req, res) => {
  try {
    const { login, password } = req.body || {};
    if (!login || !password) {
      return res.status(400).json({ error: 'Email и пароль обязательны' });
    }
    const trimmed = String(login).trim();
    if (!isEmail(trimmed)) {
      return res.status(400).json({ error: 'Укажите корректный email' });
    }
    const existing = db.prepare('SELECT id, email_verified FROM users WHERE login = ?').get(trimmed);
    if (existing) {
      if (existing.email_verified === 0) {
        return res.status(409).json({
          error:
            'Этот email уже зарегистрирован, но не подтверждён. Введите код из письма или запросите повторную отправку.',
          code: 'PENDING_VERIFICATION',
        });
      }
      return res.status(409).json({ error: 'Этот email уже занят' });
    }
    let company = db.prepare('SELECT id, name FROM companies ORDER BY id LIMIT 1').get();
    if (!company) {
      const created = db.prepare('INSERT INTO companies (name) VALUES (?)').run(DEFAULT_COMPANY);
      company = { id: created.lastInsertRowid, name: DEFAULT_COMPANY };
    }
    const hash = bcrypt.hashSync(String(password), 10);
    const plainCode = String(randomInt(100000, 1000000));
    const codeHash = bcrypt.hashSync(plainCode, 10);
    const expiresAt = Date.now() + 15 * 60 * 1000;
    const result = db
      .prepare(
        `INSERT INTO users (login, password_hash, role, company_id, permissions, email_verified, verification_code_hash, verification_expires_at)
         VALUES (?, ?, ?, ?, ?, 0, ?, ?)`,
      )
      .run(trimmed, hash, 'employee', company.id, JSON.stringify(['view_warehouse']), codeHash, expiresAt);
    const newId = result.lastInsertRowid;
    const smtpCfg = getSmtpConfig();
    if (!smtpCfg) {
      // Если SMTP не настроен, сразу помечаем пользователя как верифицированного
      db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(newId);
      console.log(`[DEV] Автоматическая верификация для ${trimmed} (SMTP не настроен)`);
      return res.json({ needsVerification: false, login: trimmed });
    }
    try {
      await sendVerificationEmail({ to: trimmed, code: plainCode, login: trimmed });
    } catch (e) {
      console.error(e);
      db.prepare('DELETE FROM users WHERE id = ?').run(newId);
      return res.status(502).json({ error: 'Не удалось отправить письмо. Проверьте SMTP или попробуйте позже.' });
    }
    res.json({
      needsVerification: true,
      login: trimmed,
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось зарегистрировать' });
  }
});

function authMiddleware(req, res, next) {
  const h = req.headers.authorization;
  if (!h?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Нет доступа' });
  }
  try {
    const payload = jwt.verify(h.slice(7), JWT_SECRET);
    req.user = payload;
    next();
  } catch {
    res.status(401).json({ error: 'Сессия недействительна' });
  }
}

/** Paperclip: отдельный сервис; Smartspace проксирует снимок для 3D и iframe URL. */
app.get('/api/integrations/paperclip/config', authMiddleware, (req, res) => {
  res.json({
    enabled: isPaperclipConfigured(),
    uiUrl: getPaperclipUiUrl(),
    companyIdHint: (process.env.PAPERCLIP_COMPANY_ID || '').trim() || null,
  });
});

app.get('/api/integrations/paperclip/live', authMiddleware, async (req, res) => {
  try {
    const snap = await buildPaperclipWarehouseSnapshot(db);
    res.json(snap);
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

/** Принудительно обновить сессию Paperclip (автологин по PAPERCLIP_LOGIN_*). Только директор. */
app.post('/api/integrations/paperclip/session/refresh', authMiddleware, directorOnly, async (req, res) => {
  try {
    await refreshPaperclipBoardSession(true);
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: e instanceof Error ? e.message : String(e) });
  }
});

app.get('/api/auth/me', authMiddleware, (req, res) => {
  const user = db
    .prepare(
      `SELECT u.*, c.name AS company_name FROM users u
       LEFT JOIN companies c ON u.company_id = c.id
       WHERE u.id = ?`,
    )
    .get(req.user.sub);
  if (!user) return res.status(401).json({ error: 'Пользователь не найден' });
  res.json({ user: serializeUser(user) });
});

app.put('/api/auth/me', authMiddleware, (req, res) => {
  const { currentPassword, newPassword } = req.body || {};
  if (!newPassword || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Новый пароль обязателен' });
  }
  const user = db.prepare('SELECT password_hash FROM users WHERE id = ?').get(req.user.sub);
  if (!user || !bcrypt.compareSync(String(currentPassword || ''), user.password_hash)) {
    return res.status(403).json({ error: 'Неверный текущий пароль' });
  }
  const hash = bcrypt.hashSync(newPassword, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hash, req.user.sub);
  res.json({ ok: true });
});

function parsePermissions(raw) {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((p) => typeof p === 'string') : [];
  } catch {
    return [];
  }
}

app.get('/api/companies', authMiddleware, directorOnly, (req, res) => {
  try {
    const rows = db
      .prepare(`
        SELECT c.id AS company_id, c.name AS company_name,
               u.id AS user_id, u.login AS user_login, u.role AS user_role, u.permissions AS user_permissions
        FROM companies c
        LEFT JOIN users u ON u.company_id = c.id
        ORDER BY c.name, u.role, u.login
      `)
      .all();
    const map = new Map();
    for (const row of rows) {
      if (!map.has(row.company_id)) {
        map.set(row.company_id, { id: row.company_id, name: row.company_name, employees: [] });
      }
      if (row.user_id) {
        map.get(row.company_id).employees.push({
          id: row.user_id,
          login: row.user_login,
          role: row.user_role,
          permissions: parsePermissions(row.user_permissions),
        });
      }
    }
    res.json({ companies: Array.from(map.values()) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось получить компании' });
  }
});

app.post('/api/companies', authMiddleware, directorOnly, (req, res) => {
  try {
    const { name } = req.body || {};
    if (!name || typeof name !== 'string') {
      return res.status(400).json({ error: 'Название компании обязательно' });
    }
    const result = db.prepare('INSERT INTO companies (name) VALUES (?)').run(String(name).trim());
    res.json({ company: { id: result.lastInsertRowid, name: String(name).trim() } });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось создать компанию' });
  }
});

app.get('/api/admin/users', authMiddleware, directorOnly, (req, res) => {
  try {
    const rows = db
      .prepare(
        `SELECT u.id, u.login, u.role, u.company_id, c.name AS company_name, u.permissions
         FROM users u
         LEFT JOIN companies c ON u.company_id = c.id
         ORDER BY u.id ASC`,
      )
      .all();
    const users = rows.map((r) => ({
      id: r.id,
      login: r.login,
      role: r.role,
      companyId: r.company_id ?? null,
      companyName: r.company_name ?? null,
      permissions: parsePermissions(r.permissions),
    }));
    res.json({ users });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось получить список пользователей' });
  }
});

app.post('/api/users', authMiddleware, directorOnly, (req, res) => {
  try {
    const { login, password, companyId, permissions } = req.body || {};
    if (!login || !password || !companyId) {
      return res.status(400).json({ error: 'Логин, пароль и компания обязательны' });
    }
    const company = db.prepare('SELECT id FROM companies WHERE id = ?').get(Number(companyId));
    if (!company) {
      return res.status(400).json({ error: 'Компания не найдена' });
    }
    const existing = db.prepare('SELECT id FROM users WHERE login = ?').get(String(login).trim());
    if (existing) {
      return res.status(409).json({ error: 'Пользователь с таким логином уже есть' });
    }
    const perms = Array.isArray(permissions)
      ? permissions.map((p) => (typeof p === 'string' ? p.trim() : '')).filter(Boolean)
      : [];
    const hash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        'INSERT INTO users (login, password_hash, role, company_id, permissions, email_verified) VALUES (?, ?, ?, ?, ?, 1)',
      )
      .run(String(login).trim(), hash, 'employee', company.id, JSON.stringify(perms));
    res.json({
      user: {
        id: result.lastInsertRowid,
        login: String(login).trim(),
        role: 'employee',
        companyId: company.id,
        permissions: perms,
      },
    });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Не удалось создать сотрудника' });
  }
});

app.get('/api/warehouse/state', authMiddleware, (req, res) => {
  try {
    res.json(getWarehouseState(db));
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка чтения склада' });
  }
});

app.put('/api/warehouse/state', authMiddleware, (req, res) => {
  try {
    saveWarehouseState(db, req.body || {});
    res.json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка сохранения склада' });
  }
});

app.get('/api/warehouse/items/search', authMiddleware, (req, res) => {
  try {
    const q = req.query.q;
    res.json({ results: searchItems(db, q) });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Ошибка поиска' });
  }
});

app.post('/api/ai/chat', authMiddleware, async (req, res) => {
  try {
    const apiKey = getOpenAiApiKey();
    if (!apiKey) return res.status(500).json({ error: 'Нет ключа OpenAI' });
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';

    const { messages } = req.body || {};
    const safeMessages = Array.isArray(messages)
      ? messages
          .filter((m) => m && (m.role === 'user' || m.role === 'assistant'))
          .slice(-12)
          .map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 4000) }))
      : [];

    if (safeMessages.length === 0) return res.status(400).json({ error: 'Нет сообщений' });

    const state = getWarehouseState(db);
    const ctx = buildWarehouseContext(state);

    const out = await openaiChat({ apiKey, model, messages: safeMessages, warehouseContext: ctx });
    res.json({ reply: out.text });
  } catch (e) {
    console.error(e);
    const msg = e instanceof Error ? e.message : 'Ошибка ИИ';
    res.status(502).json({ error: msg });
  }
});

/** Сборка Vite: ../dist относительно server/src → корень репозитория smartspace-builder */
const staticDistDir = join(__dirname, '..', '..', 'dist');
const staticIndex = join(staticDistDir, 'index.html');
if (existsSync(staticIndex)) {
  app.use(express.static(staticDistDir));
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    if (req.path.startsWith('/api')) return next();
    res.sendFile(staticIndex);
  });
}

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Сервер http://0.0.0.0:${PORT}${existsSync(staticIndex) ? ' (+ статика из dist)' : ''}`);
});
