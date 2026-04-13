import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { Warehouse, User } from 'lucide-react';
import { toast } from 'sonner';

const BG = '#181818';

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
  const navigate = useNavigate();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const inputClass =
    'w-full min-h-[48px] rounded-[4px] border border-[#66473B] bg-transparent px-4 py-3 text-sm font-normal text-[#EBDCC4] outline-none placeholder:text-[#66473B] focus-visible:border-[#DC9F85] focus-visible:ring-1 focus-visible:ring-[#DC9F85]';

  const labelClass =
    "mb-2 block font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.28em] text-[#B6A596] md:text-[11px]";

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
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось обновить пароль');
      }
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
    <div
      className="relative min-h-screen overflow-x-hidden font-['General_Sans'] font-light text-[#EBDCC4] antialiased"
      style={{ backgroundColor: BG }}
    >
      <NoiseOverlay />

      <nav className="absolute left-0 right-0 top-0 z-40 flex items-center gap-4 px-5 py-7 md:gap-8 md:px-10 md:py-9">
        <Link
          to="/"
          className="shrink-0 font-['Clash_Grotesk'] text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B6A596] transition-colors hover:text-[#EBDCC4] md:text-xs"
        >
          ← На главную
        </Link>
        <div className="h-px min-w-0 flex-1 bg-[#35211A]" aria-hidden />
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A] md:text-[11px]">
          SD—PROFILE
        </span>
      </nav>

      <main className="relative z-10 mx-auto max-w-2xl px-5 pb-24 pt-28 md:px-10 md:pb-32 md:pt-36">
        <header className="mb-10">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
              Личный кабинет
            </span>
          </div>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h1 className="font-['Clash_Grotesk'] text-3xl font-bold uppercase leading-[0.95] tracking-tight text-[#EBDCC4] md:text-4xl">
                {user?.login ?? '—'}
              </h1>
              <p className="mt-4 text-sm font-light leading-relaxed text-[#B6A596]">
                Роль:{' '}
                <span className="font-medium text-[#EBDCC4]">
                  {user?.role ? ROLE_LABEL_RU[user.role] ?? user.role : '—'}
                </span>
              </p>
              <p className="mt-1 text-sm font-light leading-relaxed text-[#B6A596]">
                Компания:{' '}
                <span className="font-medium text-[#EBDCC4]">{user?.companyName ?? '—'}</span>
              </p>
              <p className="mt-1 text-sm font-light leading-relaxed text-[#B6A596]">
                Права:{' '}
                <span className="font-medium text-[#EBDCC4]">
                  {user ? formatPermissions(user.permissions) : '—'}
                </span>
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="group relative flex min-h-[52px] shrink-0 items-center justify-center gap-2 self-start overflow-hidden rounded-[4px] border border-[#66473B] bg-[#181818] px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.18em] text-[#EBDCC4] transition-colors hover:bg-[#35211A] sm:min-w-[11rem]"
            >
              <span
                className="absolute left-0 top-0 h-full w-px bg-[#DC9F85] opacity-0 transition-opacity group-hover:opacity-100 sm:w-[3px]"
                aria-hidden
              />
              <Warehouse className="h-4 w-4 text-[#DC9F85]" strokeWidth={1.75} />
              В заведение
            </button>
          </div>
        </header>

        <div className="mx-auto h-px w-full max-w-2xl bg-[#35211A]" aria-hidden />

        <section className="mt-10" aria-labelledby="password-heading">
          <div className="mb-6 flex items-center gap-4">
            <div className="h-px w-6 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#B6A596] md:text-xs">
              Безопасность
            </span>
          </div>
          <h2
            id="password-heading"
            className="font-['Clash_Grotesk'] text-xl font-bold uppercase leading-tight tracking-tight text-[#EBDCC4] md:text-2xl"
          >
            Обновить пароль
          </h2>
          <p className="mt-3 max-w-lg text-sm font-light leading-relaxed text-[#B6A596]">
            Введите текущий пароль и новый. После сохранения используйте новый пароль при входе.
          </p>

          <form onSubmit={handleSubmit} className="mt-8 space-y-5 rounded-[4px] border border-[#66473B] bg-[#181818]/80 p-6 backdrop-blur-sm md:p-8">
            <div className="mb-2 flex items-center gap-2 rounded-[4px] border border-[#35211A] bg-[#141414] px-3 py-2">
              <User className="h-4 w-4 shrink-0 text-[#66473B]" strokeWidth={1.5} />
              <span className="text-[11px] font-normal text-[#B6A596]">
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
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="min-h-[48px] w-full border-0 px-6 py-3 text-xs font-bold uppercase tracking-[0.15em] transition-opacity disabled:opacity-50"
                style={{ backgroundColor: '#DC9F85', color: '#181818' }}
              >
                {loading ? 'Сохраняем…' : 'Сохранить'}
              </button>
            </div>
          </form>
        </section>
      </main>
    </div>
  );
};

export default Account;
