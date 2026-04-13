import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { NoiseOverlay } from '@/components/editorial/NoiseOverlay';

const BG = '#181818';

type LegalDocumentLayoutProps = {
  navTag: string;
  title: string;
  updated?: string;
  children: ReactNode;
};

export function LegalDocumentLayout({ navTag, title, updated = 'март 2026', children }: LegalDocumentLayoutProps) {
  return (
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
          {navTag}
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
          {title}
        </h1>
        <p className="mt-4 text-sm text-[#B6A596]">Последнее обновление: {updated}</p>

        <div className="mt-10 space-y-8 text-sm font-light leading-relaxed text-[#EBDCC4]">{children}</div>
      </main>
    </div>
  );
}
