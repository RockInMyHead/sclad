import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCookieConsent, setCookieConsent, type CookieConsentValue } from '@/lib/cookieConsent';

export function CookieConsent() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    setVisible(getCookieConsent() === null);
  }, []);

  const choose = (value: CookieConsentValue) => {
    setCookieConsent(value);
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[90] border-t border-white/70 bg-white/95 font-['Inter'] text-slate-900 shadow-[0_-12px_40px_rgba(15,23,42,0.08)] backdrop-blur-md"
      role="dialog"
      aria-label="Согласие на использование cookie"
      aria-modal="false"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:gap-8 md:px-10 md:py-6">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm leading-relaxed text-slate-600">
            Мы используем файлы cookie и локальное хранилище браузера для входа в аккаунт, сохранения
            настроек и работы склада. Продолжая пользоваться сайтом, вы соглашаетесь с условиями
            обработки данных в соответствии с{' '}
            <Link
              to="/cookies"
              className="font-semibold text-sky-700 underline decoration-sky-200 underline-offset-4 transition-colors hover:text-sky-900"
            >
              политикой cookie
            </Link>
            .
          </p>
        </div>
        <div className="flex shrink-0 flex-col gap-3 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => choose('rejected')}
            className="min-h-[48px] rounded-full border border-slate-200 bg-white px-5 text-center text-[11px] font-black uppercase tracking-[0.14em] text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900"
          >
            Отказаться
          </button>
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="min-h-[48px] rounded-full border-0 px-6 text-center text-[11px] font-black uppercase tracking-[0.18em] text-white"
            style={{ backgroundColor: '#0f172a' }}
          >
            Принять
          </button>
        </div>
      </div>
    </div>
  );
}
