import { FormEvent, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { useWarehouseStore } from '@/store/warehouseStore';
import { PageShell } from '@/components/editorial/PageShell';
import { LogOut, Warehouse, User } from 'lucide-react';
import { toast } from 'sonner';

const ROLE_LABEL_RU: Record<string, string> = {
  director: 'Директор',
  employee: 'Сотрудник',
};

const PERM_LABEL_RU: Record<string, string> = {
  view_warehouse: 'Просмотр склада',
  manage_company: 'Управление компанией',
  manage_users: 'Управление пользователями',
};

function formatPermissions(perms: string[]) {
  if (!perms.length) return '—';
  return perms.map((p) => PERM_LABEL_RU[p] || p).join(', ');
}

const Account = () => {
  const user = useAuthStore((s) => s.user);
  const token = useAuthStore((s) => s.token);
  const logout = useAuthStore((s) => s.logout);
  const resetWarehouse = useWarehouseStore((s) => s.resetWarehouse);
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const inputClass =
    'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal text-slate-900 outline-none placeholder:text-slate-400 focus-visible:border-sky-500 focus-visible:ring-1 focus-visible:ring-sky-500';
  const labelClass = 'mb-2 block text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500 md:text-[11px]';

  const handleLogout = () => {
    resetWarehouse();
    logout();
    navigate('/login', { replace: true });
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!token) {
      toast.error('Нужна сессия');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Пароли не совпадают');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/me', {
        method: 'PUT',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(data.error || 'Не удалось обновить пароль');
      toast.success('Пароль обновлён');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (error) {
      toast.error(String(error instanceof Error ? error.message : 'Ошибка'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <PageShell tag="SD—PROFILE" title="Личный кабинет" intro="Просматривайте роль, компанию и меняйте пароль без лишней навигации." backTo="/app">
      <div className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
        <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-slate-500">Профиль</p>
          <h2 className="mt-3 text-3xl font-black tracking-[-0.04em] text-slate-950">{user?.login ?? '—'}</h2>
          <div className="mt-6 space-y-3 text-sm leading-7 text-slate-600">
            <p>
              Роль:{' '}
              <span className="font-semibold text-slate-950">
                {user?.role ? ROLE_LABEL_RU[user.role] ?? user.role : '—'}
              </span>
            </p>
            <p>
              Компания:{' '}
              <span className="font-semibold text-slate-950">{user?.companyName ?? '—'}</span>
            </p>
            <p>
              Права:{' '}
              <span className="font-semibold text-slate-950">
                {user ? formatPermissions(user.permissions) : '—'}
              </span>
            </p>
          </div>
          <div className="mt-8 flex flex-col gap-2 sm:flex-row">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-slate-950 px-5 text-sm font-bold text-white transition hover:bg-slate-800"
            >
              <Warehouse className="h-4 w-4" strokeWidth={1.75} />
              В склад
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-rose-200 bg-white px-5 text-sm font-bold text-rose-600 transition hover:bg-rose-50"
            >
              <LogOut className="h-4 w-4" strokeWidth={1.75} />
              Выйти
            </button>
          </div>
        </section>

        <section className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.32em] text-slate-500">Безопасность</p>
          <h2 className="mt-3 text-2xl font-black tracking-[-0.04em] text-slate-950">Обновить пароль</h2>
          <p className="mt-3 max-w-lg text-sm leading-7 text-slate-600">
            Введите текущий пароль и новый. После сохранения используйте новый пароль при входе.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5">
            <div className="flex items-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-3 py-2">
              <User className="h-4 w-4 shrink-0 text-sky-700" strokeWidth={1.5} />
              <span className="text-[11px] font-normal text-slate-600">
                Сессия активна. Пароль хранится в зашифрованном виде на сервере.
              </span>
            </div>
            <div>
              <label htmlFor="current-password" className={labelClass}>
                Текущий пароль
              </label>
              <input
                id="current-password"
                type="password"
                autoComplete="current-password"
                value={currentPassword}
                onChange={(e) => setCurrentPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="new-password" className={labelClass}>
                Новый пароль
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <div>
              <label htmlFor="confirm-password" className={labelClass}>
                Подтвердите
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={inputClass}
                required
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-12 w-full rounded-full border-0 px-6 py-3 text-xs font-bold uppercase tracking-[0.15em] text-white transition-opacity disabled:opacity-50"
              style={{ backgroundColor: '#0f172a' }}
            >
              {loading ? 'Сохраняем…' : 'Сохранить'}
            </button>
          </form>
        </section>
      </div>
    </PageShell>
  );
};

export default Account;
