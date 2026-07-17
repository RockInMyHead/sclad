import { create } from 'zustand';

const TOKEN_KEY = 'warehouse_auth_token';
const AUTH_COOKIE_MAX_AGE_SECONDS = 10 * 365 * 24 * 60 * 60;
const AUTH_HYDRATE_TIMEOUT_MS = 8000;

function getCookieToken(): string | null {
  if (typeof document === 'undefined') return null;
  const prefix = `${TOKEN_KEY}=`;
  const found = document.cookie
    .split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  return found ? decodeURIComponent(found.slice(prefix.length)) : null;
}

function persistAuthToken(token: string) {
  localStorage.setItem(TOKEN_KEY, token);
  document.cookie = `${TOKEN_KEY}=${encodeURIComponent(token)}; Max-Age=${AUTH_COOKIE_MAX_AGE_SECONDS}; Path=/; SameSite=Lax`;
}

function clearAuthToken() {
  localStorage.removeItem(TOKEN_KEY);
  document.cookie = `${TOKEN_KEY}=; Max-Age=0; Path=/; SameSite=Lax`;
}

async function fetchWithTimeout(input: RequestInfo | URL, init: RequestInit = {}, timeoutMs = AUTH_HYDRATE_TIMEOUT_MS) {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(timeout);
  }
}

export type UserRole = 'director' | 'employee' | 'admin';

export interface AuthUser {
  id: number;
  login: string;
  role: UserRole;
  companyId: number | null;
  companyName: string | null;
  companyFeatures: CompanyFeatures;
  oneC?: {
    enabled: boolean;
    baseUrl: string;
    tokenConfigured: boolean;
    tokenMasked: string;
  };
  permissions: string[];
}

export type Permission = 'view_warehouse' | 'edit_warehouse' | 'manage_employees' | 'manage_company' | 'manage_users';
export type CompanyFeature =
  | 'shelves'
  | 'zones'
  | 'pallets'
  | 'boxes'
  | 'items'
  | 'coils'
  | 'scanner'
  | 'navigation'
  | 'aiChat'
  | 'aiAssessment'
  | 'openclawAgent'
  | 'oneCIntegration';
export type CompanyFeatures = Record<CompanyFeature, boolean>;

export const DEFAULT_COMPANY_FEATURES: CompanyFeatures = {
  shelves: true,
  zones: true,
  pallets: true,
  boxes: true,
  items: true,
  coils: true,
  scanner: true,
  navigation: true,
  aiChat: true,
  aiAssessment: true,
  openclawAgent: true,
  oneCIntegration: false,
};

type LoginResult = 'ok' | 'needs_verification' | false;
let hydratePromise: Promise<void> | null = null;

interface AuthState {
  token: string | null;
  user: AuthUser | null;
  ready: boolean;
  error: string | null;
  login: (login: string, password: string) => Promise<LoginResult>;
  verifyEmail: (login: string, code: string) => Promise<boolean>;
  resendVerification: (login: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;
  hydrate: () => Promise<void>;
  clearError: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  token: null,
  user: null,
  ready: false,
  error: null,

  clearError: () => set({ error: null }),

  logout: () => {
    clearAuthToken();
    set({ token: null, user: null });
  },

  login: async (login, password) => {
    set({ error: null });
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login, password }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        token?: string;
        user?: AuthUser;
      };
      if (res.status === 403 && data.code === 'EMAIL_NOT_VERIFIED') {
        set({ error: null });
        return 'needs_verification';
      }
      if (!res.ok || !data.token || !data.user) {
        set({ error: data.error || 'Ошибка входа' });
        return false;
      }
      persistAuthToken(data.token);
      set({ token: data.token, user: data.user, ready: true });
      return 'ok';
    } catch {
      set({ error: 'Нет связи с сервером. Запущен ли API?' });
      return false;
    }
  },

  verifyEmail: async (login, code) => {
    set({ error: null });
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim(), code }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        token?: string;
        user?: AuthUser;
      };
      if (!res.ok || !data.token || !data.user) {
        set({ error: data.error || 'Неверный код' });
        return false;
      }
      persistAuthToken(data.token);
      set({ token: data.token, user: data.user, ready: true });
      return true;
    } catch {
      set({ error: 'Нет связи с сервером' });
      return false;
    }
  },

  resendVerification: async (login) => {
    try {
      const res = await fetch('/api/auth/resend-verification', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: login.trim() }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        return { ok: false, error: data.error || 'Не удалось отправить' };
      }
      return { ok: true };
    } catch {
      return { ok: false, error: 'Нет связи с сервером' };
    }
  },

  hydrate: async () => {
    const current = useAuthStore.getState();
    if (current.ready && current.token && current.user) return;
    if (hydratePromise) return hydratePromise;

    hydratePromise = (async () => {
    const token = localStorage.getItem(TOKEN_KEY) || getCookieToken();
    if (!token) {
      set({ token: null, user: null, ready: true });
      return;
    }
    persistAuthToken(token);
    set({ token });
    try {
      const res = await fetchWithTimeout('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('unauthorized');
      const data = (await res.json()) as { user: AuthUser };
      set({ user: data.user, ready: true });
    } catch {
      clearAuthToken();
      set({ token: null, user: null, ready: true });
    }
    })().finally(() => {
      hydratePromise = null;
    });
    return hydratePromise;
  },
}));

export function canUser(user: AuthUser | null | undefined, permission: Permission): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'director') return true;
  return user.permissions.includes(permission);
}

export function companyHasFeature(user: AuthUser | null | undefined, feature: CompanyFeature): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return user.companyFeatures?.[feature] ?? DEFAULT_COMPANY_FEATURES[feature];
}

export const useCan = (permission: Permission) => useAuthStore((s) => canUser(s.user, permission));
/** Только администратор платформы (не директор склада). */
export const useIsAdmin = () => useAuthStore((s) => s.user?.role === 'admin');
export const useIsDirector = () => useAuthStore((s) => s.user?.role === 'director');
export const useCanEditWarehouse = () => useCan('edit_warehouse');
export const useCanViewWarehouse = () => useCan('view_warehouse');
export const useCompanyFeature = (feature: CompanyFeature) => useAuthStore((s) => companyHasFeature(s.user, feature));
