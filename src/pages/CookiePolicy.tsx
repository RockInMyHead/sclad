import { Link } from 'react-router-dom';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';

const BG = '#181818';

const CookiePolicy = () => (
  <div
    className="relative min-h-screen overflow-x-hidden pb-16 font-['General_Sans'] font-light text-[#EBDCC4] antialiased"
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
        COOKIES
      </span>
    </nav>

    <main className="relative z-10 mx-auto max-w-2xl px-5 pt-28 md:px-6 md:pt-32">
      <div className="mb-8 flex items-center gap-3">
        <div className="h-px w-6 bg-[#DC9F85]" aria-hidden />
        <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#B6A596] md:text-xs">
          Документ
        </span>
      </div>
      <h1 className="font-['Clash_Grotesk'] text-3xl font-bold uppercase leading-[0.95] tracking-tight text-[#EBDCC4] md:text-4xl">
        Политика cookie
      </h1>
      <p className="mt-4 text-sm text-[#B6A596]">Последнее обновление: март 2026</p>

      <div className="mt-10 space-y-8 text-sm font-light leading-relaxed text-[#EBDCC4]">
        <section>
          <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
            1. Общие положения
          </h2>
          <p className="mt-3 text-[#B6A596]">
            Сервис Smart Space / «Умный склад» использует технологии хранения данных в браузере
            (cookie и localStorage), чтобы обеспечить вход в систему, сохранение состояния склада и
            удобство работы с приложением.
          </p>
        </section>
        <section>
          <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
            2. Что мы сохраняем
          </h2>
          <ul className="mt-3 list-inside list-disc space-y-2 text-[#B6A596]">
            <li>
              <span className="text-[#EBDCC4]">Токен авторизации</span> — для распознавания сессии
              после входа (необходимо для работы личного кабинета и склада).
            </li>
            <li>
              <span className="text-[#EBDCC4]">Настройки и данные приложения</span> — в том числе
              состояние сцены склада при синхронизации с сервером.
            </li>
            <li>
              <span className="text-[#EBDCC4]">Выбор по cookie-баннеру</span> — факт принятия или
              отказа от необязательных категорий, чтобы не показывать запрос повторно.
            </li>
          </ul>
        </section>
        <section>
          <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
            3. Согласие и отказ
          </h2>
          <p className="mt-3 text-[#B6A596]">
            Кнопка «Принять» фиксирует ваше согласие на использование описанных механизмов в рамках
            работы сервиса. «Отказаться» сохраняет отказ от необязательных сценариев; базовые функции,
            без которых сервис не может работать (например, сессия после входа), могут по-прежнему
            требовать технического хранения — без этого вход и склад недоступны.
          </p>
        </section>
        <section>
          <h2 className="font-['Clash_Grotesk'] text-base font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
            4. Как изменить решение
          </h2>
          <p className="mt-3 text-[#B6A596]">
            Вы можете очистить данные сайта в настройках браузера или удалить сохранённые ключи
            вручную. При следующем визите баннер согласия может отобразиться снова.
          </p>
        </section>
      </div>
    </main>
  </div>
);

export default CookiePolicy;
