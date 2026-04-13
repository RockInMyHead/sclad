import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { getCookieConsent, setCookieConsent, type CookieConsentValue } from '@/lib/cookieConsent';

const BG = '#181818';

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
      className="fixed bottom-0 left-0 right-0 z-[90] border-t border-[#66473B] font-['General_Sans']"
      style={{ backgroundColor: BG }}
      role="dialog"
      aria-label="Согласие на использование cookie"
      aria-modal="false"
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-5 px-5 py-5 md:flex-row md:items-center md:justify-between md:gap-8 md:px-10 md:py-6">
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-sm font-light leading-relaxed text-[#EBDCC4]">
            Мы используем файлы cookie и локальное хранилище браузера для входа в аккаунт, сохранения
            настроек и работы склада. Продолжая пользоваться сайтом, вы соглашаетесь с условиями
            обработки данных в соответствии с{' '}
            <Link
              to="/cookies"
              className="font-medium text-[#DC9F85] underline decoration-[#66473B] underline-offset-4 transition-colors hover:text-[#EBDCC4]"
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
            className="min-h-[48px] rounded-[4px] border border-[#66473B] bg-transparent px-5 text-center font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.14em] text-[#B6A596] transition-colors hover:border-[#B6A596] hover:text-[#EBDCC4]"
          >
            Отказаться
          </button>
          <button
            type="button"
            onClick={() => choose('accepted')}
            className="min-h-[48px] rounded-[4px] border-0 px-6 text-center font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.18em]"
            style={{ backgroundColor: '#DC9F85', color: BG }}
          >
            Принять
          </button>
        </div>
      </div>
    </div>
  );
}
