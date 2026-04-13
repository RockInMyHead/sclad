import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { InputOTP, InputOTPGroup, InputOTPSlot } from '@/components/ui/input-otp';
import { toast } from 'sonner';

const BG = '#181818';

type ConsentDocRowProps = {
  title: string;
  href: string;
  name: string;
  value: 'yes' | 'no' | null;
  onChange: (v: 'yes' | 'no') => void;
};

function ConsentDocRow({ title, href, name, value, onChange }: ConsentDocRowProps) {
  return (
    <div className="rounded-[4px] border border-[#66473B] p-4">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="min-w-0 flex-1 text-sm leading-snug text-[#B6A596]">
          <Link
            to={href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#DC9F85] underline decoration-[#66473B] underline-offset-4 transition-colors hover:text-[#EBDCC4]"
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
              className="h-4 w-4 shrink-0 border-[#66473B] bg-[#181818] text-[#DC9F85] focus:ring-1 focus:ring-[#DC9F85]"
              style={{ accentColor: '#DC9F85' }}
            />
            <span className="font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.15em] text-[#EBDCC4]">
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
              className="h-4 w-4 shrink-0 border-[#66473B] bg-[#181818] text-[#DC9F85] focus:ring-1 focus:ring-[#DC9F85]"
              style={{ accentColor: '#DC9F85' }}
            />
            <span className="font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.15em] text-[#B6A596]">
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
  const from = (location.state as { from?: { pathname: string } })?.from?.pathname || '/app';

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
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (ready && user) {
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
        toast.success('Добро пожаловать');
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
    } catch (err) {
      toast.error(String(err instanceof Error ? err.message : 'Ошибка'));
    } finally {
      setRegisterLoading(false);
    }
  };

  const inputClass =
    'w-full min-h-[48px] rounded-[4px] border border-[#66473B] bg-transparent px-4 py-3 text-sm font-normal text-[#EBDCC4] outline-none placeholder:text-[#66473B] focus-visible:border-[#DC9F85] focus-visible:ring-1 focus-visible:ring-[#DC9F85]';

  const labelClass =
    "mb-2 block font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.28em] text-[#B6A596] md:text-[11px]";

  if (!ready) {
    return (
      <div
        className="relative flex min-h-screen items-center justify-center font-['General_Sans'] text-sm font-light text-[#B6A596]"
        style={{ backgroundColor: BG }}
      >
        <NoiseOverlay />
        <span className="relative z-10 tracking-[0.2em]">Загрузка…</span>
      </div>
    );
  }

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
          SD—AUTH
        </span>
      </nav>

      <main className="relative z-10 mx-auto flex min-h-screen max-w-md flex-col justify-center px-5 pb-16 pt-28 md:px-6 md:pt-32">
        <div className="mb-8">
          <div className="mb-4 flex items-center gap-3">
            <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
              Учётная запись
            </span>
          </div>
          <h1 className="font-['Clash_Grotesk'] text-3xl font-bold uppercase leading-[0.9] tracking-tight text-[#EBDCC4] md:text-4xl">
            Вход
          </h1>
          <p className="mt-3 text-sm font-light leading-relaxed text-[#B6A596]">
            Сотрудник компании. Директор может добавлять пользователей в панели «Компании».
          </p>
        </div>

        {pendingVerificationEmail ? (
          <form onSubmit={handleVerifySubmit} className="space-y-6">
            <div className="mb-2 flex items-center gap-3">
              <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
              <span className="text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
                Подтверждение почты
              </span>
            </div>
            <p className="text-sm font-light leading-relaxed text-[#B6A596]">
              Мы отправили 6-значный код на{' '}
              <span className="font-medium text-[#EBDCC4]">{pendingVerificationEmail}</span>. Введите его ниже. Код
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
                      className="h-12 w-10 rounded-[4px] border border-[#66473B] bg-transparent text-lg font-semibold text-[#EBDCC4] first:rounded-l-[4px] first:border-l last:rounded-r-[4px] data-[active=true]:border-[#DC9F85] data-[active=true]:ring-1 data-[active=true]:ring-[#DC9F85]"
                    />
                  ))}
                </InputOTPGroup>
              </InputOTP>
            </div>
            <button
              type="submit"
              disabled={verifyLoading}
              className="min-h-[52px] w-full rounded-[4px] border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
              style={{ backgroundColor: '#DC9F85', color: BG }}
            >
              {verifyLoading ? 'Проверка…' : 'Подтвердить email'}
            </button>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={resendLoading}
                onClick={() => void handleResendCode()}
                className="min-h-[44px] rounded-[4px] border border-[#66473B] bg-transparent px-4 text-[11px] font-bold uppercase tracking-[0.18em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4] disabled:opacity-50"
              >
                {resendLoading ? 'Отправка…' : 'Отправить код снова'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPendingVerificationEmail(null);
                  setVerifyCode('');
                }}
                className="text-[11px] font-medium uppercase tracking-[0.14em] text-[#35211A] underline-offset-4 transition-colors hover:text-[#B6A596]"
              >
                Назад к входу
              </button>
            </div>
            <p className="text-[11px] leading-relaxed text-[#35211A]">
              Без настройки SMTP на сервере код выводится в консоль API (режим разработки).
            </p>
          </form>
        ) : (
          <>
            <div className="mb-8 grid grid-cols-2 overflow-hidden rounded-[4px] border border-[#66473B]">
              <button
                type="button"
                onClick={() => {
                  setTab('login');
                  setShowForgotPassword(false);
                }}
                className={`min-h-[52px] border-r border-[#66473B] px-3 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.18em] transition-colors ${
                  tab === 'login'
                    ? 'bg-[#35211A] text-[#EBDCC4]'
                    : 'bg-[#181818] text-[#B6A596] hover:bg-[#35211A]/60 hover:text-[#EBDCC4]'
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
                className={`min-h-[52px] px-3 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.14em] transition-colors ${
                  tab === 'register'
                    ? 'bg-[#35211A] text-[#EBDCC4]'
                    : 'bg-[#181818] text-[#B6A596] hover:bg-[#35211A]/60 hover:text-[#EBDCC4]'
                }`}
              >
                РЕГИСТРАЦИЯ
              </button>
            </div>

            {tab === 'login' ? (
              showForgotPassword ? (
                <form onSubmit={handleForgotSubmit} className="space-y-5">
                  <p className="text-sm font-light leading-relaxed text-[#B6A596]">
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
                    className="min-h-[52px] w-full rounded-[4px] border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: '#DC9F85', color: BG }}
                  >
                    {forgotLoading ? 'Отправка…' : 'Отправить ссылку'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForgotPassword(false);
                      clearError();
                    }}
                    className="w-full text-center text-[11px] font-medium uppercase tracking-[0.14em] text-[#35211A] transition-colors hover:text-[#B6A596]"
                  >
                    Назад ко входу
                  </button>
                </form>
              ) : (
                <form onSubmit={handleLogin} className="space-y-5">
                  <div>
                    <label htmlFor="login" className={labelClass}>
                      Email
                    </label>
                    <input
            id="login"
                      type="email"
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
                        className="text-[11px] font-medium uppercase tracking-[0.12em] text-[#DC9F85] transition-colors hover:text-[#EBDCC4]"
                      >
                        Забыли пароль?
                      </button>
                    </div>
        </div>
                  <button
                    type="submit"
                    disabled={loginLoading}
                    className="min-h-[52px] w-full rounded-[4px] border-0 px-4 text-xs font-bold uppercase tracking-[0.2em] transition-opacity disabled:opacity-50"
                    style={{ backgroundColor: '#DC9F85', color: BG }}
                  >
                    {loginLoading ? 'Вход…' : 'Войти'}
                  </button>
      </form>
              )
            ) : (
          <form onSubmit={handleRegister} className="space-y-5">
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
              <legend className="mb-3 font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.28em] text-[#B6A596] md:text-[11px]">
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
              className="min-h-[52px] w-full rounded-[4px] border border-[#66473B] bg-transparent px-4 text-xs font-bold uppercase tracking-[0.2em] text-[#EBDCC4] transition-colors hover:bg-[#35211A] disabled:opacity-50"
            >
              {registerLoading ? 'Регистрация…' : 'Зарегистрироваться'}
            </button>
            <p className="text-[11px] font-normal leading-relaxed text-[#35211A]">
              Новый пользователь получает роль «сотрудник» в первой компании на сервере. После регистрации на почту
              придёт код из 6 цифр.
            </p>
          </form>
        )}
          </>
        )}
      </main>
    </div>
  );
};

export default Login;
