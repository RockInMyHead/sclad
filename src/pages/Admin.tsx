import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';

const BG = '#181818';

type AdminUserRow = {
  id: number;
  login: string;
  role: string;
  companyId: number | null;
  companyName: string | null;
  permissions: string[];
};

const Admin = () => {
  const token = useAuthStore((s) => s.token);
  const [users, setUsers] = useState<AdminUserRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    (async () => {
      setError(null);
      try {
        const res = await fetch('/api/admin/users', {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = (await res.json().catch(() => ({}))) as { users?: AdminUserRow[]; error?: string };
        if (!res.ok) {
          throw new Error(data.error || 'Не удалось загрузить список');
        }
        if (!cancelled) setUsers(data.users ?? []);
      } catch (e) {
        if (!cancelled) setError(String(e instanceof Error ? e.message : 'Ошибка'));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div
      className="relative min-h-screen overflow-x-hidden pb-16 font-['General_Sans'] font-light text-[#EBDCC4] antialiased"
      style={{ backgroundColor: BG }}
    >
      <NoiseOverlay />

      <nav className="absolute left-0 right-0 top-0 z-40 flex items-center gap-4 px-5 py-7 md:gap-8 md:px-10 md:py-9">
        <Link
          to="/app"
          className="shrink-0 font-['Clash_Grotesk'] text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B6A596] transition-colors hover:text-[#EBDCC4] md:text-xs"
        >
          ← Склад
        </Link>
        <div className="h-px min-w-0 flex-1 bg-[#35211A]" aria-hidden />
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A] md:text-[11px]">
          ADMIN
        </span>
      </nav>

      <main className="relative z-10 mx-auto max-w-5xl px-5 pt-28 md:px-6 md:pt-32">
        <div className="mb-8 flex items-center gap-3">
          <div className="h-px w-6 bg-[#DC9F85]" aria-hidden />
          <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#B6A596] md:text-xs">
            Пользователи
          </span>
        </div>
        <h1 className="font-['Clash_Grotesk'] text-3xl font-bold uppercase leading-[0.95] tracking-tight text-[#EBDCC4] md:text-4xl">
          Зарегистрированные пользователи
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[#B6A596]">
          Список учётных записей. Доступно только директору.
        </p>

        {error && (
          <p className="mt-8 rounded-[4px] border border-[#66473B] bg-[#35211A]/40 px-4 py-3 text-sm text-[#EBDCC4]">
            {error}
          </p>
        )}

        {users === null && !error && (
          <p className="mt-10 text-sm tracking-[0.15em] text-[#B6A596]">Загрузка…</p>
        )}

        {users && users.length === 0 && (
          <p className="mt-10 text-sm text-[#B6A596]">Пользователей нет.</p>
        )}

        {users && users.length > 0 && (
          <div className="mt-10 overflow-x-auto rounded-[4px] border border-[#66473B]">
            <table className="w-full min-w-[640px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-[#66473B] bg-[#181818]">
                  <th className="px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.12em] text-[#B6A596]">
                    ID
                  </th>
                  <th className="px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.12em] text-[#B6A596]">
                    Логин
                  </th>
                  <th className="px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.12em] text-[#B6A596]">
                    Роль
                  </th>
                  <th className="px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.12em] text-[#B6A596]">
                    Компания
                  </th>
                  <th className="px-4 py-3 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.12em] text-[#B6A596]">
                    Права
                  </th>
                </tr>
              </thead>
              <tbody>
                {users.map((u, i) => (
                  <tr
                    key={u.id}
                    className={`border-b border-[#35211A] ${i % 2 === 1 ? 'bg-[#181818]/80' : ''}`}
                  >
                    <td className="px-4 py-3 tabular-nums text-[#EBDCC4]">{u.id}</td>
                    <td className="px-4 py-3 font-medium text-[#EBDCC4]">{u.login}</td>
                    <td className="px-4 py-3 text-[#B6A596]">{u.role}</td>
                    <td className="px-4 py-3 text-[#B6A596]">{u.companyName ?? '—'}</td>
                    <td className="max-w-[220px] px-4 py-3 font-mono text-[11px] leading-snug text-[#66473B]">
                      {u.permissions.length ? u.permissions.join(', ') : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
};

export default Admin;
