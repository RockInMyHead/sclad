import { useEffect, useId, useState, type CSSProperties, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';
import { useAuthStore } from '@/store/authStore';
import { useWarehouseStore } from '@/store/warehouseStore';

const BG = '#181818';
const TEXT = '#EBDCC4';
const ACCENT = '#DC9F85';
const BORDER = '#66473B';
const DIVIDER = '#35211A';

const FEATURES = [
  {
    id: '01',
    title: '3D-сцена',
    text: 'Стеллажи, ярусы, палеты и товары — планировка и обзор в одной интерактивной сцене.',
  },
  {
    id: '02',
    title: 'Синхронизация',
    text: 'Состояние склада сохраняется на сервере и восстанавливается при следующем входе.',
  },
  {
    id: '03',
    title: 'Зоны и маршруты',
    text: 'Разметка зон пола и маршруты с обходом стеллажей — наглядная логистика внутри зала.',
  },
  {
    id: '04',
    title: 'ИИ-ассистент',
    text: 'Запросы по нагрузке, остаткам и местоположению — ответы с учётом контекста склада.',
  },
  {
    id: '05',
    title: 'Поиск и учёт',
    text: 'Поиск товаров по складу, роли пользователей и личный кабинет с безопасным входом.',
  },
  {
    id: '06',
    title: 'Панель директора',
    text: 'Компании и сотрудники — управление доступом для руководителей из интерфейса.',
  },
] as const;

function WaitlistBadge() {
  const pathId = useId().replace(/:/g, '');
  return (
    <div
      className="pointer-events-none fixed bottom-6 right-6 z-50 md:bottom-10 md:right-10"
      aria-hidden
    >
      <div
        className="flex h-16 w-16 items-center justify-center rounded-full border"
        style={{ borderColor: DIVIDER }}
      >
        <svg className="h-[52px] w-[52px] animate-spin-slow" viewBox="0 0 100 100">
          <defs>
            <path
              id={pathId}
              d="M 50,50 m -38,0 a 38,38 0 1,1 76,0 a 38,38 0 1,1 -76,0"
              fill="none"
            />
          </defs>
          <text
            fill={DIVIDER}
            fontFamily="'General Sans', system-ui, sans-serif"
            fontSize="11"
            fontWeight="700"
            letterSpacing="0.08em"
          >
            <textPath href={`#${pathId}`} startOffset="0%">
              WAITING LIST • WAITING LIST •
            </textPath>
          </text>
        </svg>
      </div>
    </div>
  );
}

function LayeredHeadline() {
  const outlineStyle: CSSProperties = {
    WebkitTextStroke: `1px ${BORDER}`,
    color: 'transparent',
  };

  return (
    <div className="relative w-full select-none">
      <div
        className="pointer-events-none absolute left-0 top-0 flex w-full flex-col font-['Clash_Grotesk'] text-[16vw] font-bold uppercase leading-[0.85] tracking-tight md:flex-row md:gap-[0.06em] md:text-[11.5vw]"
        style={{ transform: 'translate(4px, 4px)' }}
        aria-hidden
      >
        <span className="md:inline" style={outlineStyle}>
          SMART
        </span>
        <span className="md:inline" style={outlineStyle}>
          SPACE
        </span>
      </div>
      <div className="relative flex w-full flex-col font-['Clash_Grotesk'] text-[16vw] font-bold uppercase leading-[0.85] tracking-tight text-[#EBDCC4] md:flex-row md:gap-[0.06em] md:text-[11.5vw]">
        <span className="md:inline">SMART</span>
        <span className="md:inline">SPACE</span>
      </div>
    </div>
  );
}

const Home = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const hydrate = useAuthStore((s) => s.hydrate);
  const user = useAuthStore((s) => s.user);
  const ready = useAuthStore((s) => s.ready);
  const logout = useAuthStore((s) => s.logout);
  const resetWarehouse = useWarehouseStore((s) => s.resetWarehouse);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  const handleLogout = () => {
    resetWarehouse();
    logout();
    navigate('/', { replace: true });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error('Укажите корректный email');
      return;
    }
    toast.success('Вы в списке ожидания');
    setEmail('');
  };

  return (
    <div
      className="relative min-h-screen overflow-x-hidden font-['General_Sans'] font-light text-[#EBDCC4] antialiased"
      style={{ backgroundColor: BG, color: TEXT }}
    >
      <NoiseOverlay />

      <nav className="absolute left-0 right-0 top-0 z-40 flex items-center gap-4 px-5 py-7 md:gap-8 md:px-10 md:py-9">
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.35em] text-[#B6A596] md:text-xs">
          SD—PROTOCOL 01
        </span>
        <div className="h-px min-w-0 flex-1 bg-[#35211A]" aria-hidden />
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A] md:text-[11px]">
          INVITE ONLY
        </span>
      </nav>

      <main className="relative z-10 px-5 pb-28 pt-28 md:px-10 md:pb-32 md:pt-36">
        <section className="mx-auto max-w-[100vw]">
          <div className="mb-6 flex items-center gap-4 md:mb-10">
            <div className="h-px w-6 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#B6A596] md:text-xs">
              Ранний доступ
            </span>
          </div>

          <LayeredHeadline />
        </section>

        <div className="mx-auto mt-14 h-px max-w-6xl bg-[#35211A] md:mt-20" aria-hidden />

        <section className="mx-auto mt-14 max-w-6xl md:mt-20" aria-labelledby="features-heading">
          <div className="mb-6 flex items-center gap-4 md:mb-10">
            <div className="h-px w-6 bg-[#DC9F85]" aria-hidden />
            <span className="text-[10px] font-medium uppercase tracking-[0.3em] text-[#B6A596] md:text-xs">
              Функционал
            </span>
          </div>
          <h2
            id="features-heading"
            className="font-['Clash_Grotesk'] text-2xl font-bold uppercase leading-[0.95] tracking-tight text-[#EBDCC4] md:text-3xl"
          >
            Возможности платформы
          </h2>
          <p className="mt-4 max-w-2xl text-sm font-light leading-relaxed text-[#B6A596] md:text-base">
            Инструменты для тех, кто держит склад под контролем: от визуальной модели до данных и командной работы.
          </p>

          <div className="mt-10 grid grid-cols-1 gap-0 overflow-hidden rounded-[4px] border border-[#66473B] md:grid-cols-2">
            {FEATURES.map((item, i) => (
              <article
                key={item.id}
                className={`border-[#66473B] p-6 md:p-8 ${i < 5 ? 'border-b' : ''} ${
                  i >= 4 ? 'md:border-b-0' : ''
                } ${i < 4 ? 'md:border-b' : ''} ${i % 2 === 0 ? 'md:border-r' : ''}`}
              >
                <span className="font-['Clash_Grotesk'] text-[11px] font-bold tabular-nums tracking-[0.2em] text-[#DC9F85]">
                  {item.id}
                </span>
                <h3 className="mt-3 font-['Clash_Grotesk'] text-[15px] font-bold uppercase leading-tight tracking-[0.06em] text-[#EBDCC4] md:text-base">
                  {item.title}
                </h3>
                <p className="mt-3 text-sm font-light leading-relaxed text-[#B6A596]">{item.text}</p>
              </article>
            ))}
          </div>
        </section>

        <div className="mx-auto mt-16 h-px max-w-6xl bg-[#35211A] md:mt-24" aria-hidden />

        <section className="mx-auto mt-12 grid max-w-6xl grid-cols-1 gap-12 md:mt-16 md:grid-cols-12 md:gap-10">
          <div className="md:col-span-5">
            <p className="text-lg font-light leading-relaxed text-[#EBDCC4] md:text-xl">
              Доступ к платформе по приглашению. Мы не масштабируемся вширь — углубляем опыт для тех,
              кто ведёт склад как единую систему: план, зоны, нагрузка и ясность в каждой детали.
            </p>
            <div className="mt-8 flex items-center gap-3">
              <span className="h-2 w-2 shrink-0 rounded-full bg-[#DC9F85]" aria-hidden />
              <span className="text-xs font-medium uppercase tracking-[0.12em] text-[#B6A596]">
                Batch 003 Filling
              </span>
            </div>
          </div>

          <div className="md:col-span-6 md:col-start-7">
            <form onSubmit={onSubmit} className="space-y-3">
              <div className="flex flex-col overflow-hidden rounded-[4px] border border-[#66473B] sm:flex-row">
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="email@company.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="min-h-[48px] flex-1 border-0 border-b border-[#66473B] bg-transparent px-4 py-3 text-sm font-normal text-[#EBDCC4] outline-none placeholder:text-[#66473B] sm:border-b-0 sm:border-r sm:border-[#66473B]"
                />
                <button
                  type="submit"
                  className="min-h-[48px] shrink-0 border-0 px-6 py-3 text-xs font-bold uppercase tracking-[0.15em]"
                  style={{ backgroundColor: ACCENT, color: BG }}
                >
                  В список
                </button>
              </div>
              <p className="text-[11px] font-normal leading-tight text-[#35211A]">
                Zero spam. Pure utility.
              </p>
            </form>

            <nav
              className="mt-10 border-t border-[#35211A] pt-8"
              aria-label={ready && user ? 'Приложение и выход' : 'Вход и приложение'}
            >
              <div className="mb-4 flex items-center gap-3">
                <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
                <span className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
                  {ready && user ? 'Сессия' : 'Доступ'}
                </span>
              </div>
              {ready && user ? (
                <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[#66473B] sm:grid-cols-3">
                  <Link
                    to="/app"
                    className="group relative flex min-h-[56px] items-center justify-center border-b border-[#66473B] bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#EBDCC4] transition-colors hover:bg-[#35211A] sm:border-b-0 sm:border-r sm:border-[#66473B]"
                  >
                    <span
                      className="absolute left-0 top-0 h-full w-px bg-[#DC9F85] opacity-0 transition-opacity group-hover:opacity-100 sm:w-[3px]"
                      aria-hidden
                    />
                    СКЛАД
                  </Link>
                  <Link
                    to="/account"
                    className="flex min-h-[56px] items-center justify-center border-b border-[#66473B] bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4] sm:border-b-0 sm:border-r sm:border-[#66473B]"
                  >
                    КАБИНЕТ
                  </Link>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex min-h-[56px] items-center justify-center bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4]"
                  >
                    ВЫЙТИ
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 overflow-hidden rounded-[4px] border border-[#66473B] sm:grid-cols-3">
                  <Link
                    to="/login"
                    className="group relative flex min-h-[56px] items-center justify-center border-b border-[#66473B] bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#EBDCC4] transition-colors hover:bg-[#35211A] sm:border-b-0 sm:border-r sm:border-[#66473B]"
                  >
                    <span className="absolute left-0 top-0 h-full w-px bg-[#DC9F85] opacity-0 transition-opacity group-hover:opacity-100 sm:w-[3px]" aria-hidden />
                    ВОЙТИ
                  </Link>
                  <Link
                    to="/login"
                    className="flex min-h-[56px] items-center justify-center border-b border-[#66473B] bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4] sm:border-b-0 sm:border-r sm:border-[#66473B]"
                  >
                    РЕГИСТРАЦИЯ
                  </Link>
                  <Link
                    to="/app"
                    className="flex min-h-[56px] items-center justify-center bg-[#181818] px-4 py-3 text-center font-['Clash_Grotesk'] text-[11px] font-bold leading-none tracking-[0.18em] text-[#B6A596] transition-colors hover:bg-[#35211A] hover:text-[#EBDCC4]"
                  >
                    СКЛАД
                  </Link>
                </div>
              )}
            </nav>
          </div>
        </section>
      </main>

      <WaitlistBadge />
    </div>
  );
};

export default Home;
