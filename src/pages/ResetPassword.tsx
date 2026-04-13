import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { toast } from 'sonner';

const BG = '#181818';

const ResetPassword = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token')?.trim() ?? '';

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!token) {
      toast.error('Нет токена в ссылке');
    }
  }, [token]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (password !== confirm) {
      toast.error('Пароли не совпадают');
      return;
    }
    if (password.length < 6) {
      toast.error('Пароль не короче 6 символов');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось сменить пароль');
      }
      toast.success('Пароль обновлён. Войдите с новым паролем.');
      navigate('/login', { replace: true });
    } catch (err) {
      toast.error(String(err instanceof Error ? err.message : 'Ошибка'));
    } finally {
      setLoading(false);
    }
  };

  const inputClass =
    'w-full min-h-[48px] rounded-[4px] border border-[#66473B] bg-transparent px-4 py-3 text-sm font-normal text-[#EBDCC4] outline-none placeholder:text-[#66473B] focus-visible:border-[#DC9F85] focus-visible:ring-1 focus-visible:ring-[#DC9F85]';

  const labelClass =
    "mb-2 block font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.28em] text-[#B6A596] md:text-[11px]";

  return (
    <div
      className="relative min-h-screen overflow-x-hidden font-['General_Sans'] font-light text-[#EBDCC4] antialiased"
      style={{ backgroundColor: BG }}
    >
      <NoiseOverlay />

      <nav className="absolute left-0 right-0 top-0 z-40 flex items-center gap-4 px-5 py-7 md:gap-8 md:px-10 md:py-9">
        <Link
          to="/login"
          className="shrink-0 font-['Clash_Grotesk'] text-[10px] font-semibold uppercase tracking-[0.22em] text-[#B6A596] transition-colors hover:text-[#EBDCC4] md:text-xs"
        >
          ← Ко входу
        </Link>
        <div className="h-px min-w-0 flex-1 bg-[#35211A]" aria-hidden />
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A] md:text-[11px]">
          SD—RESET
        </span>
      </nav>

      <main className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 pb-16 pt-28 md:px-6 md:pt-32">
        <div className="mb-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
              Новый пароль
            </span>
          </div>
          <h1 className="font-['Clash_Grotesk'] text-3xl font-bold uppercase leading-[0.9] tracking-tight text-[#EBDCC4] md:text-4xl">
            Сброс пароля
          </h1>
          <p className="mt-3 text-sm font-light leading-relaxed text-[#B6A596]">
            Задайте новый пароль для входа. Ссылка из письма действует 1 час.
          </p>
        </div>

        {!token ? (
          <p className="text-sm text-[#B6A596]">
            Откройте страницу по ссылке из письма или{' '}
            <Link to="/login" className="text-[#DC9F85] underline underline-offset-4 hover:text-[#EBDCC4]">
              вернитесь ко входу
            </Link>
            .
          </p>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="new-pw" className={labelClass}>
                Новый пароль
              </label>
              <input
                id="new-pw"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={inputClass}
                required
                minLength={6}
              />
            </div>
            <div>
              <label htmlFor="new-pw2" className={labelClass}>
                Повтор пароля
              </label>
              <input
                id="new-pw2"
                type="password"
                autoComplete="new-password"
                value={confirm}
                onChange={(e) => setConfirm(e.target.value)}
                className={inputClass}
                required
                minLength={6}
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="min-h-[52px] w-full rounded-[4px] border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
              style={{ backgroundColor: '#DC9F85', color: BG }}
            >
              {loading ? 'Сохранение…' : 'Сохранить пароль'}
            </button>
          </form>
        )}
      </main>
    </div>
  );
};

export default ResetPassword;
