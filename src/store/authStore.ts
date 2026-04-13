import { create } from 'zustand';

const TOKEN_KEY = 'warehouse_auth_token';

export type UserRole = 'director' | 'employee';

export interface AuthUser {
  id: number;
  login: string;
  role: UserRole;
  companyId: number | null;
  companyName: string | null;
  permissions: string[];
}

type LoginResult = 'ok' | 'needs_verification' | false;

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
    localStorage.removeItem(TOKEN_KEY);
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
      localStorage.setItem(TOKEN_KEY, data.token);
      set({ token: data.token, user: data.user });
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
      localStorage.setItem(TOKEN_KEY, data.token);
      set({ token: data.token, user: data.user });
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
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      set({ token: null, user: null, ready: true });
      return;
    }
    set({ token });
    try {
      const res = await fetch('/api/auth/me', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error('unauthorized');
      const data = (await res.json()) as { user: AuthUser };
      set({ user: data.user, ready: true });
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      set({ token: null, user: null, ready: true });
    }
  },
}));

export const useIsAdmin = () => useAuthStore((s) => s.user?.role === 'director');
