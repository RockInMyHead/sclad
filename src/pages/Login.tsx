import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { toast } from 'sonner';
import { PageShell } from '@/components/editorial/PageShell';

type ConsentDocRowProps = {
  title: string;
  href: string;
  name: string;
  value: 'yes' | 'no' | null;
  onChange: (v: 'yes' | 'no') => void;
};

function ConsentDocRow({ title, href, name, value, onChange }: ConsentDocRowProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 flex-1 text-sm leading-snug text-slate-600">
          <Link
            to={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-sky-700 underline decoration-sky-200 underline-offset-4 transition-colors hover:text-sky-900"
          >
            {title}
          </Link>
        </p>
        <div className="flex shrink-0 items-center gap-6 sm:gap-8" role="radiogroup" aria-label={title}>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="radio"
              name={name}
              value="yes"
              checked={value === 'yes'}
              onChange={() => onChange('yes')}
              className="h-4 w-4 shrink-0 border-slate-300 bg-white text-sky-600 focus:ring-1 focus:ring-sky-500"
              style={{ accentColor: '#0284c7' }}
            />
            <span className="text-[11px] font-black uppercase tracking-[0.15em] text-slate-900">
              Да
            </span>
          </label>
          <label className="flex cursor-pointer items-center gap-2.5">
            <input
              type="radio"
              name={name}
              value="no"
              checked={value === 'no'}
              onChange={() => onChange('no')}
              className="h-4 w-4 shrink-0 border-slate-300 bg-white text-sky-600 focus:ring-1 focus:ring-sky-500"
              style={{ accentColor: '#0284c7' }}
            />
            <span className="text-[11px] font-black uppercase tracking-[0.15em] text-slate-500">
              Нет
            </span>
          </label>
        </div>
      </div>
    </div>
  );
}

const Login = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const nextParam = new URLSearchParams(location.search).get('next');
  const safeNext = nextParam && nextParam.startsWith('/') && !nextParam.startsWith('//') ? nextParam : null;
  const from = safeNext || (location.state as { from?: { pathname: string } })?.from?.pathname || '/app';

  const hydrate = useAuthStore((s) => s.hydrate);
  const login = useAuthStore((s) => s.login);
  const verifyEmail = useAuthStore((s) => s.verifyEmail);
  const resendVerification = useAuthStore((s) => s.resendVerification);
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.ready);
  const error = useAuthStore((s) => s.error);
  const clearError = useAuthStore((s) => s.clearError);

  const [tab, setTab] = useState<'login' | 'register'>('login');

  const [loginField, setLoginField] = useState('');
  const [password, setPassword] = useState('');
  const [loginLoading, setLoginLoading] = useState(false);

  const [registerLogin, setRegisterLogin] = useState('');
  const [registerPassword, setRegisterPassword] = useState('');
  const [registerConfirm, setRegisterConfirm] = useState('');
  const [registerLoading, setRegisterLoading] = useState(false);

  /** «Да» по всем трём документам обязательно для регистрации */
  const [consentPd, setConsentPd] = useState<'yes' | 'no' | null>(null);
  const [consentTerms, setConsentTerms] = useState<'yes' | 'no' | null>(null);
  const [consentPrivacy, setConsentPrivacy] = useState<'yes' | 'no' | null>(null);

  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);
  const [verifyCode, setVerifyCode] = useState('');
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);

  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [forgotLoading, setForgotLoading] = useState(false);

  useEffect(() => {
    if (!ready) void hydrate();
  }, [hydrate, ready]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void import('./Index');
    }, 300);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (ready && user) {
      if (from.startsWith('/admin') && user.role !== 'admin') {
        navigate(user.role === 'director' ? '/employees' : '/app', { replace: true });
        return;
      }
      if (user.role === 'admin' && (from === '/app' || from === '/')) {
        navigate('/admin', { replace: true });
        return;
      }
      navigate(from, { replace: true });
    }
  }, [ready, user, navigate, from]);

  useEffect(() => {
    if (error) toast.error(error);
  }, [error]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    setLoginLoading(true);
    try {
      const result = await login(loginField.trim(), password);
      if (result === 'ok') {
        const nextUser = useAuthStore.getState().user;
        toast.success('Добро пожаловать');
        if (from.startsWith('/admin') && nextUser?.role !== 'admin') {
          toast.error('Админка платформы только для администратора. Вы вошли в склад компании.');
          navigate(nextUser?.role === 'director' ? '/employees' : '/app', { replace: true });
          return;
        }
        if (nextUser?.role === 'admin' && (from === '/app' || from === '/')) {
          navigate('/admin', { replace: true });
          return;
        }
        navigate(from, { replace: true });
      } else if (result === 'needs_verification') {
        setPendingVerificationEmail(loginField.trim());
        setVerifyCode('');
        toast.message('Подтвердите почту', {
          description: 'Введите 6-значный код из письма ниже.',
        });
      }
    } finally {
      setLoginLoading(false);
    }
  };

  const handleVerifySubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    if (!pendingVerificationEmail || verifyCode.replace(/\D/g, '').length !== 6) {
      toast.error('Введите код из 6 цифр');
      return;
    }
    setVerifyLoading(true);
    try {
      const ok = await verifyEmail(pendingVerificationEmail, verifyCode.replace(/\D/g, ''));
    if (ok) {
        toast.success('Почта подтверждена');
        setPendingVerificationEmail(null);
        setVerifyCode('');
        navigate(from, { replace: true });
      }
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleResendCode = async () => {
    if (!pendingVerificationEmail) return;
    setResendLoading(true);
    try {
      const r = await resendVerification(pendingVerificationEmail);
      if (r.ok) toast.success('Код отправлен повторно');
      else toast.error(r.error || 'Не удалось отправить');
    } finally {
      setResendLoading(false);
    }
  };

  const handleForgotSubmit = async (e: FormEvent) => {
    e.preventDefault();
    clearError();
    const email = loginField.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Укажите корректный email');
      return;
    }
    setForgotLoading(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: email }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (res.status === 429) {
        toast.error(data.error || 'Слишком много запросов');
        return;
      }
      if (!res.ok) {
        toast.error(data.error || 'Не удалось отправить');
        return;
      }
      toast.success('Если такой email есть в системе, мы отправили ссылку для сброса пароля');
      setShowForgotPassword(false);
    } finally {
      setForgotLoading(false);
    }
  };

  const handleRegister = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedEmail = registerLogin.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      toast.error('Укажите корректный email');
      return;
    }
    if (registerPassword !== registerConfirm) {
      toast.error('Пароли не совпадают');
      return;
    }
    if (consentPd === null || consentTerms === null || consentPrivacy === null) {
      toast.error('Укажите ответ «Да» или «Нет» по каждому документу');
      return;
    }
    if (consentPd === 'no' || consentTerms === 'no' || consentPrivacy === 'no') {
      toast.error('Без согласия со всеми документами регистрация невозможна');
      return;
    }
    setRegisterLoading(true);
    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ login: trimmedEmail, password: registerPassword }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        code?: string;
        needsVerification?: boolean;
        login?: string;
      };
      if (res.status === 409 && data.code === 'PENDING_VERIFICATION') {
        setPendingVerificationEmail(trimmedEmail);
        setVerifyCode('');
        setLoginField(trimmedEmail);
        toast.message('Ожидает подтверждения', {
          description: 'Введите код из письма или запросите повторную отправку.',
        });
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Не удалось зарегистрировать');
      }
      if (data.needsVerification && data.login) {
        setPendingVerificationEmail(data.login);
        setVerifyCode('');
        setLoginField(data.login);
        toast.success('Письмо с кодом отправлено на почту');
      setRegisterPassword('');
      setRegisterConfirm('');
        setConsentPd(null);
        setConsentTerms(null);
        setConsentPrivacy(null);
        return;
      }
      toast.success('Регистрация завершена');
      const loginResult = await login(trimmedEmail, registerPassword);
      if (loginResult === 'ok') {
        navigate('/account', { replace: true });
        return;
      }
      if (loginResult === 'needs_verification') {
        setPendingVerificationEmail(trimmedEmail);
        setVerifyCode('');
        return;
      }
      setTab('login');
      setLoginField(trimmedEmail);
    } catch (err) {
      toast.error(String(err instanceof Error ? err.message : 'Ошибка'));
    } finally {
      setRegisterLoading(false);
    }
  };

  const inputClass =
    'w-full min-h-[48px] rounded-2xl border border-slate-200 bg-white px-4 py-3 text-sm font-normal text-slate-900 outline-none placeholder:text-slate-400 focus-visible:border-sky-500 focus-visible:ring-1 focus-visible:ring-sky-500';

  const labelClass =
    'mb-2 block text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500 md:text-[11px]';

  if (!ready) {
    return (
      <PageShell tag="SD—AUTH" title="Загрузка..." intro="Подготавливаем сессию и проверяем доступ.">
        <span className="text-sm font-medium uppercase tracking-[0.2em] text-slate-500">Загрузка…</span>
      </PageShell>
    );
  }

  return (
    <PageShell
      tag="SD—AUTH"
      title="Вход в систему"
      intro="Авторизуйтесь для доступа к складу, личному кабинету и панели управления."
      backTo="/"
    >
      <div className="grid gap-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start">
        <div className="space-y-4">
          <p className="text-sm font-medium uppercase tracking-[0.28em] text-slate-500">
            Учётная запись
          </p>
          <h2 className="text-2xl font-black tracking-[-0.04em] text-slate-950">
            Сотрудник компании. Директор может добавлять пользователей в панели управления.
          </h2>
          <p className="max-w-xl text-base leading-7 text-slate-600">
            Доступ к складу открывается после входа. Регистрация и подтверждение почты остаются, но
            интерфейс теперь соответствует новому лендингу.
          </p>
        </div>

        {pendingVerificationEmail ? (
          <form onSubmit={handleVerifySubmit} className="space-y-6 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
            <p className="text-sm leading-relaxed text-slate-600">
              Мы отправили 6-значный код на{' '}
              <span className="font-semibold text-slate-950">{pendingVerificationEmail}</span>. Введите его ниже. Код
              действует 15 минут.
            </p>
            <div className="flex flex-col items-center gap-3">
              <span className={labelClass + ' text-center'}>Код из письма</span>
              <InputOTP
                maxLength={6}
                value={verifyCode}
                onChange={(v) => setVerifyCode(v.replace(/\D/g, '').slice(0, 6))}
                pattern="^[0-9]*$"
                inputMode="numeric"
                autoComplete="one-time-code"
                containerClassName="justify-center gap-2"
              >
                <InputOTPGroup className="gap-2">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <InputOTPSlot
                      key={i}
                      index={i}
                      className="h-12 w-10 rounded-2xl border border-slate-200 bg-white text-lg font-semibold text-slate-950 first:rounded-l-2xl first:border-l last:rounded-r-2xl data-[active=true]:border-sky-500 data-[active=true]:ring-1 data-[active=true]:ring-sky-500"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <button
              type="submit"
              disabled={verifyLoading}
              className="min-h-[52px] w-full rounded-full border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
              style={{ backgroundColor: '#0f172a', color: 'white' }}
            >
              {verifyLoading ? 'Проверка…' : 'Подтвердить email'}
            </button>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={resendLoading}
                onClick={() => void handleResendCode()}
                className="min-h-[44px] rounded-full border border-slate-200 bg-white px-4 text-[11px] font-bold uppercase tracking-[0.18em] text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
              >
                {resendLoading ? 'Отправка…' : 'Отправить код снова'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingVerificationEmail(null);
                  setVerifyCode('');
                }}
                className="text-[11px] font-medium uppercase tracking-[0.14em] text-sky-700 underline-offset-4 transition-colors hover:text-sky-900"
              >
                Назад к входу
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Без настройки SMTP на сервере код выводится в консоль API (режим разработки).
            </p>
          </form>
        ) : (
          <>
            <div className="mb-8 grid grid-cols-[0.82fr_1.18fr] overflow-hidden rounded-full border border-slate-200 bg-white/75 p-1 shadow-[0_10px_32px_rgba(15,23,42,0.05)] backdrop-blur-md">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setShowForgotPassword(false);
                }}
                className={`min-h-[52px] whitespace-nowrap rounded-full px-2 py-3 text-center text-[10px] font-black uppercase tracking-[0.04em] transition-colors sm:px-3 sm:text-[11px] sm:tracking-[0.12em] ${
                  tab === 'login'
                    ? 'bg-slate-950 text-white'
                    : 'bg-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                ВОЙТИ
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab('register');
                  setShowForgotPassword(false);
                }}
                className={`min-h-[52px] whitespace-nowrap rounded-full px-1.5 py-3 text-center text-[9px] font-black uppercase tracking-[-0.01em] transition-colors sm:px-2 sm:text-[10px] sm:tracking-[0.04em] xl:text-[11px] ${
                  tab === 'register'
                    ? 'bg-slate-950 text-white'
                    : 'bg-transparent text-slate-600 hover:text-slate-950'
                }`}
              >
                РЕГИСТРАЦИЯ
              </button>
            </div>

            {tab === 'login' ? (
              showForgotPassword ? (
                <form onSubmit={handleForgotSubmit} className="space-y-5 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
                  <p className="text-sm leading-relaxed text-slate-600">
                    Введите email учётной записи — отправим письмо со ссылкой на страницу смены пароля.
                  </p>
                  <div>
                    <label htmlFor="forgot-email" className={labelClass}>
                      Email
                    </label>
                    <input
                      id="forgot-email"
                      type="email"
                      autoComplete="email"
                      value={loginField}
                      onChange={(e) => setLoginField(e.target.value)}
                    className={inputClass}
                      required
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={forgotLoading}
                    className="min-h-[52px] w-full rounded-full border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: '#0f172a', color: 'white' }}
                  >
                    {forgotLoading ? 'Отправка…' : 'Отправить ссылку'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotPassword(false);
                      clearError();
                    }}
                    className="w-full text-center text-[11px] font-medium uppercase tracking-[0.14em] text-sky-700 transition-colors hover:text-sky-900"
                  >
                    Назад ко входу
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-5 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
                  <div>
                    <label htmlFor="login" className={labelClass}>
                      Логин / Email
                    </label>
                    <input
            id="login"
                      type="text"
                      autoComplete="username"
            value={loginField}
            onChange={(e) => setLoginField(e.target.value)}
                      className={inputClass}
            required
          />
        </div>
                  <div>
                    <label htmlFor="password" className={labelClass}>
            Пароль
                    </label>
                    <input
            id="password"
            type="password"
                      autoComplete="current-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
                      className={inputClass}
            required
          />
                    <div className="mt-2 flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          clearError();
                          setShowForgotPassword(true);
                        }}
                        className="text-[11px] font-medium uppercase tracking-[0.12em] text-sky-700 transition-colors hover:text-sky-900"
                      >
                        Забыли пароль?
                      </button>
                    </div>
        </div>
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="min-h-[52px] w-full rounded-full border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: '#0f172a', color: 'white' }}
                  >
                    {loginLoading ? 'Вход…' : 'Войти'}
                  </button>
      </form>
              )
            ) : (
          <form onSubmit={handleRegister} className="space-y-5 rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-[0_18px_40px_rgba(15,23,42,0.06)] backdrop-blur-md">
            <div>
              <label htmlFor="reg-login" className={labelClass}>
                Email
              </label>
              <input
                id="reg-login"
                type="email"
                autoComplete="email"
            value={registerLogin}
            onChange={(e) => setRegisterLogin(e.target.value)}
                className={inputClass}
            required
          />
        </div>
            <div>
              <label htmlFor="reg-password" className={labelClass}>
            Пароль
              </label>
              <input
                id="reg-password"
            type="password"
                autoComplete="new-password"
            value={registerPassword}
            onChange={(e) => setRegisterPassword(e.target.value)}
                className={inputClass}
            required
          />
        </div>
            <div>
              <label htmlFor="reg-confirm" className={labelClass}>
                Повтор пароля
              </label>
              <input
                id="reg-confirm"
            type="password"
                autoComplete="new-password"
            value={registerConfirm}
            onChange={(e) => setRegisterConfirm(e.target.value)}
                className={inputClass}
            required
          />
        </div>

            <fieldset className="space-y-4 border-0 p-0">
              <legend className="mb-3 text-[10px] font-medium uppercase tracking-[0.28em] text-slate-500 md:text-[11px]">
                Согласие с документами
              </legend>

              <ConsentDocRow
                title="Согласие на обработку персональных данных"
                href="/legal/personal-data"
                name="consent_pd"
                value={consentPd}
                onChange={setConsentPd}
              />
              <ConsentDocRow
                title="Пользовательское соглашение"
                href="/legal/terms"
                name="consent_terms"
                value={consentTerms}
                onChange={setConsentTerms}
              />
              <ConsentDocRow
                title="Политика конфиденциальности"
                href="/legal/privacy"
                name="consent_privacy"
                value={consentPrivacy}
                onChange={setConsentPrivacy}
              />
            </fieldset>

            <button
              type="submit"
              disabled={registerLoading}
              className="min-h-[52px] w-full rounded-full border border-slate-200 bg-white px-4 text-xs font-bold uppercase tracking-[0.2em] text-slate-900 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              {registerLoading ? 'Регистрация…' : 'Зарегистрироваться'}
            </button>
            <p className="text-[11px] font-normal leading-relaxed text-slate-500">
              Новый пользователь получает роль «сотрудник» в первой компании на сервере. После регистрации на почту
              придёт код из 6 цифр.
            </p>
          </form>
        )}
          </>
        )}
      </div>
    </PageShell>
  );
};

export default Login;
