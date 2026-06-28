import type { ReactNode } from 'react';
import { PageShell } from '@/components/editorial/PageShell';

type LegalDocumentLayoutProps = {
  navTag: string;
  title: string;
  updated?: string;
  children: ReactNode;
};

export function LegalDocumentLayout({ navTag, title, updated = 'март 2026', children }: LegalDocumentLayoutProps) {
  return (
    <PageShell
      tag={navTag}
      title={title}
      intro={`Последнее обновление: ${updated}`}
      backTo="/"
    >
      <div className="space-y-8 text-sm leading-relaxed text-slate-600">{children}</div>
    </PageShell>
  );
}
