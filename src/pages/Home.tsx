import { useState } from 'react';
import {
  Apple,
  ArrowRight,
  Boxes,
  ClipboardCheck,
  Download,
  LockKeyhole,
  MapPinned,
  Monitor,
  QrCode,
  Route,
  ScanLine,
  ShieldCheck,
  Warehouse,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import DownloadModal from '@/components/DownloadModal';

const capabilities = [
  {
    icon: MapPinned,
    title: 'Карта склада',
    text: 'Пол, зоны хранения, проходы и стеллажи видны как единая рабочая схема.',
  },
  {
    icon: QrCode,
    title: 'Данные о товаре',
    text: 'Каждый товар или палета получает код, который можно найти, скачать и распечатать.',
  },
  {
    icon: Route,
    title: 'Маршруты',
    text: 'Сотрудник выбирает точку старта, а система ведет к товару с учетом зон и стеллажей.',
  },
  {
    icon: ShieldCheck,
    title: 'Роли доступа',
    text: 'Директор управляет сотрудниками, правами и складом своей компании отдельно от других.',
  },
];

const workflow = [
  'Создать склад, разметить зоны и расширить пол под реальную планировку.',
  'Разместить стеллажи, палеты или одиночные товары на полу.',
  'Выдать QR и ID из 1С, чтобы товар находился через поиск и сканер.',
  'Отслеживать действия сотрудников, состояние склада и рекомендации ИИ.',
];

function ShelfPreview({ index }: { index: number }) {
  return (
    <div className="relative h-16 rounded-md border border-[#263241] bg-[#eef3f7] shadow-[0_10px_22px_rgba(15,23,42,0.12)]">
      <div className="absolute inset-x-2 top-3 h-2 rounded-full bg-[#263241]" />
      <div className="absolute inset-x-2 top-8 h-2 rounded-full bg-[#263241]" />
      <div className="absolute bottom-2 left-3 right-3 flex justify-between">
        <span className="h-2 w-2 rounded-full bg-[#cf7a29]" />
        <span className="h-2 w-2 rounded-full bg-[#cf7a29]" />
        <span className="h-2 w-2 rounded-full bg-[#cf7a29]" />
      </div>
      <span className="absolute -top-2 right-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#263241] shadow-sm">
        {index}
      </span>
    </div>
  );
}

function WarehousePreview() {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-[#d8dde3] bg-[#f7f8f7] p-4 shadow-[0_28px_80px_rgba(17,24,39,0.14)]">
      <div className="flex items-center justify-between rounded-2xl border border-[#e4e8ed] bg-white px-4 py-3">
        <div className="flex items-center gap-3">
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-[#101828] text-white">
            <Warehouse size={18} />
          </div>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#6d7a8a]">Склад 01</p>
            <p className="text-sm font-bold text-[#101828]">Рабочая карта</p>
          </div>
        </div>
        <div className="hidden rounded-full bg-[#e7f4ee] px-3 py-1 text-xs font-bold text-[#177245] sm:block">
          Online
        </div>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_170px]">
        <div className="relative min-h-[350px] overflow-hidden rounded-2xl border border-[#dfe5eb] bg-[#d8dce2]">
          <div className="absolute inset-0 bg-[linear-gradient(rgba(71,85,105,0.08)_1px,transparent_1px),linear-gradient(90deg,rgba(71,85,105,0.08)_1px,transparent_1px)] bg-[size:40px_40px]" />
          <div className="absolute left-[9%] top-[10%] h-[78%] w-[34%] -skew-x-6 rounded-sm border border-[#6aa3df] bg-[#79a9e9]/45" />
          <div className="absolute left-[46%] top-[10%] h-[78%] w-[18%] -skew-x-6 rounded-sm border border-[#74c889] bg-[#82cfa0]/45" />
          <div className="absolute left-[65%] top-[10%] h-[78%] w-[26%] -skew-x-6 rounded-sm border border-[#6aa3df] bg-[#79a9e9]/45" />

          <div className="absolute left-[13%] top-[14%] grid w-[72%] grid-cols-4 gap-3">
            {[1, 2, 3, 4].map((item) => (
              <ShelfPreview key={item} index={item} />
            ))}
          </div>

          <div className="absolute bottom-6 left-6 flex items-center gap-2 rounded-full bg-white px-3 py-2 text-xs font-bold text-[#101828] shadow-[0_12px_28px_rgba(15,23,42,0.18)]">
            <ScanLine size={14} />
            00-00110 найден
          </div>

          <div className="absolute right-6 top-[45%] rounded-2xl bg-white px-4 py-3 text-sm font-bold text-[#101828] shadow-[0_12px_28px_rgba(15,23,42,0.18)]">
            Проход
          </div>
        </div>

        <div className="grid gap-3">
          {[
            ['Стеллажи', '8'],
            ['Товары', '214'],
            ['Свободно', '37%'],
          ].map(([label, value]) => (
            <div key={label} className="rounded-2xl border border-[#e4e8ed] bg-white p-4">
              <p className="text-xs font-semibold text-[#6d7a8a]">{label}</p>
              <p className="mt-1 text-2xl font-black tracking-[-0.03em] text-[#101828]">{value}</p>
            </div>
          ))}
          <div className="rounded-2xl bg-[#101828] p-4 text-white">
            <div className="mb-3 flex items-center gap-2 text-xs font-bold text-[#b8c2cf]">
              <ClipboardCheck size={15} />
              Оценка ИИ
            </div>
            <p className="text-sm leading-6 text-[#edf2f7]">
              Перенести быстрые позиции ближе к проходу и освободить правую зону.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

function Home() {
  const user = useAuthStore((s) => s.user);
  const appLink = user ? '/app' : '/login';
  const appText = user ? 'Открыть склад' : 'Войти в склад';
  const [downloadOpen, setDownloadOpen] = useState(false);

  return (
    <main className="min-h-screen bg-[#f5f6f3] font-['Inter','SF_Pro_Display','Helvetica_Neue',Arial,sans-serif] text-[#101828]">
      <DownloadModal open={downloadOpen} onOpenChange={setDownloadOpen} />
      <header className="mx-auto flex max-w-7xl items-center justify-between px-5 py-5 md:px-8">
        <Link to="/" className="flex items-center gap-3" aria-label="Open Factory">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-[#101828] text-white">
            <Boxes size={21} />
          </span>
          <span>
            <span className="block text-[11px] font-black uppercase tracking-[0.24em] text-[#6d7a8a]">
              Open Factory
            </span>
            <span className="block text-sm font-bold text-[#101828]">Умный склад</span>
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-bold text-[#536174] md:flex">
          <a className="transition hover:text-[#101828]" href="#product">
            Продукт
          </a>
          <a className="transition hover:text-[#101828]" href="#workflow">
            Процесс
          </a>
          <button
            type="button"
            onClick={() => setDownloadOpen(true)}
            className="inline-flex items-center gap-1.5 transition hover:text-[#101828]"
          >
            <Download size={14} />
            Скачать
          </button>
          <Link className="transition hover:text-[#101828]" to="/legal/terms">
            Документы
          </Link>
          <Link className="transition hover:text-[#101828]" to="/admin/login">
            Админка
          </Link>
        </nav>

        <Link
          to={appLink}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-[#101828] px-5 text-sm font-bold text-white shadow-[0_14px_30px_rgba(16,24,40,0.18)] transition hover:-translate-y-0.5 hover:bg-[#202b3c]"
        >
          {appText}
          <ArrowRight size={16} />
        </Link>
      </header>

      <section className="mx-auto grid max-w-7xl items-center gap-10 px-5 pb-12 pt-6 md:px-8 lg:min-h-[calc(100svh-86px)] lg:grid-cols-[0.88fr_1.12fr] lg:pb-16 lg:pt-4">
        <div className="max-w-xl">
          <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#d7dde5] bg-white px-4 py-2 text-xs font-bold text-[#536174] shadow-[0_10px_30px_rgba(16,24,40,0.06)]">
            <LockKeyhole size={15} />
            Изолированные склады для каждой компании
          </div>

          <h1 className="text-5xl font-black leading-[0.96] tracking-[-0.05em] text-[#07111f] md:text-7xl">
            Склад как рабочая карта, а не таблица
          </h1>

          <p className="mt-6 max-w-lg text-lg leading-8 text-[#536174]">
            Размечайте пол, ставьте стеллажи, размещайте товары, выдавайте QR и находите позиции
            по ID из 1С.
          </p>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              to={appLink}
              className="inline-flex min-h-[52px] items-center justify-center gap-2 rounded-full bg-[#101828] px-6 text-sm font-black text-white shadow-[0_18px_40px_rgba(16,24,40,0.2)] transition hover:-translate-y-0.5 hover:bg-[#202b3c]"
            >
              {appText}
              <ArrowRight size={18} />
            </Link>
            <a
              href="#product"
              className="inline-flex min-h-[52px] items-center justify-center rounded-full border border-[#cfd6df] bg-white px-6 text-sm font-black text-[#101828] transition hover:-translate-y-0.5 hover:border-[#aab5c2]"
            >
              Посмотреть возможности
            </a>
          </div>

          <div className="mt-10 grid gap-3 sm:grid-cols-3">
            {[
              ['3D', 'план склада'],
              ['QR', 'товары и палеты'],
              ['ИИ', 'оценка склада'],
            ].map(([value, label]) => (
              <div key={label} className="rounded-2xl border border-[#dfe4ea] bg-white px-4 py-4">
                <p className="text-2xl font-black tracking-[-0.04em] text-[#101828]">{value}</p>
                <p className="mt-1 text-sm font-semibold text-[#6d7a8a]">{label}</p>
              </div>
            ))}
          </div>
        </div>

        <WarehousePreview />
      </section>

      <section id="product" className="mx-auto max-w-7xl px-5 py-12 md:px-8 md:py-20">
        <div className="grid gap-5 lg:grid-cols-[0.72fr_1.28fr]">
          <div className="rounded-[28px] bg-[#101828] p-7 text-white md:p-9">
            <p className="text-xs font-black uppercase tracking-[0.24em] text-[#b8c2cf]">Продукт</p>
            <h2 className="mt-5 text-3xl font-black leading-tight tracking-[-0.04em] md:text-5xl">
              Все операции привязаны к месту на складе
            </h2>
            <p className="mt-5 text-base leading-8 text-[#cbd5e1]">
              Сотрудник видит не абстрактный список, а объект на карте: зону, стеллаж, палету или
              товар на полу.
            </p>
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            {capabilities.map((item) => {
              const Icon = item.icon;

              return (
                <article key={item.title} className="rounded-[24px] border border-[#dfe4ea] bg-white p-6">
                  <div className="mb-5 grid h-12 w-12 place-items-center rounded-2xl bg-[#eef3f7] text-[#101828]">
                    <Icon size={22} />
                  </div>
                  <h3 className="text-xl font-black tracking-[-0.03em] text-[#101828]">{item.title}</h3>
                  <p className="mt-3 text-sm leading-7 text-[#536174]">{item.text}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section id="workflow" className="mx-auto max-w-7xl px-5 pb-16 md:px-8 md:pb-24">
        <div className="rounded-[28px] border border-[#dfe4ea] bg-white p-6 md:p-8">
          <div className="flex flex-col justify-between gap-5 border-b border-[#e5e9ef] pb-7 md:flex-row md:items-end">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.24em] text-[#6d7a8a]">Процесс</p>
              <h2 className="mt-3 max-w-2xl text-3xl font-black tracking-[-0.04em] text-[#101828] md:text-5xl">
                От пустого пола до управляемого склада
              </h2>
            </div>
            <Link
              to={appLink}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-[#cfd6df] px-5 text-sm font-black text-[#101828] transition hover:border-[#aab5c2]"
            >
              Начать работу
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="grid gap-0 md:grid-cols-4">
            {workflow.map((step, index) => (
              <div
                key={step}
                className="border-b border-[#e5e9ef] py-6 md:border-b-0 md:border-r md:px-5 md:last:border-r-0"
              >
                <span className="mb-4 grid h-9 w-9 place-items-center rounded-full bg-[#eef3f7] text-sm font-black text-[#101828]">
                  {index + 1}
                </span>
                <p className="text-sm font-semibold leading-7 text-[#536174]">{step}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="download" className="mx-auto max-w-7xl px-5 py-16 md:px-8 md:py-24">
        <div className="rounded-[28px] bg-[#101828] p-8 text-white md:p-12">
          <div className="mx-auto max-w-2xl text-center">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-xs font-bold uppercase tracking-[0.2em] text-white/70">
              <Download size={14} />
              Скачать
            </div>
            <h2 className="text-3xl font-black tracking-[-0.04em] md:text-5xl">
              Скачать Умный склад
            </h2>
            <p className="mt-5 text-base leading-8 text-[#cbd5e1]">
              Основное приложение Open-Factory для работы со складом на Windows и macOS.
            </p>
          </div>

          <div className="mt-10 grid gap-4 md:grid-cols-3">
            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition hover:bg-white/10"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
                <Monitor size={22} />
              </div>
              <div>
                <p className="text-sm font-bold">Умный склад для Windows</p>
                <p className="mt-0.5 text-xs text-white/50">Установщик · EXE · 92 MB</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition hover:bg-white/10"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
                <Apple size={22} />
              </div>
              <div>
                <p className="text-sm font-bold">Умный склад для Mac</p>
                <p className="mt-0.5 text-xs text-white/50">Apple Silicon · DMG</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setDownloadOpen(true)}
              className="flex items-center gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-left transition hover:bg-white/10"
            >
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-white/10">
                <Apple size={22} />
              </div>
              <div>
                <p className="text-sm font-bold">Умный склад для Mac</p>
                <p className="mt-0.5 text-xs text-white/50">Intel · DMG</p>
              </div>
            </button>
          </div>

          <p className="mx-auto mt-6 max-w-3xl text-center text-xs leading-6 text-white/45">
            Нажмите на любой вариант, чтобы получить ключ активации и скачать приложение.
          </p>

          <p className="mx-auto mt-3 max-w-3xl text-center text-xs leading-6 text-white/30">
            Модуль печати QR-кодов устанавливается отдельно из окна подключения принтера внутри приложения.
          </p>
        </div>
      </section>

      <footer className="border-t border-[#dfe4ea] bg-white">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-sm text-[#6d7a8a] md:flex-row md:items-center md:justify-between md:px-8">
          <span className="font-semibold">Open Factory - умный склад</span>
          <div className="flex flex-wrap gap-4">
            <Link className="hover:text-[#101828]" to="/legal/terms">
              Пользовательское соглашение
            </Link>
            <Link className="hover:text-[#101828]" to="/legal/privacy">
              Политика конфиденциальности
            </Link>
          </div>
        </div>
      </footer>
    </main>
  );
}

export default Home;
