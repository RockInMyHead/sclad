import { X, User, Briefcase, MapPin, Clock, ChevronRight } from 'lucide-react';
import {
  useVirtualCompanyStore,
  ROLE_LABELS,
  ROLE_COLORS,
  type VWorker,
} from '@/store/virtualCompanyStore';

const STATUS_META: Record<string, { label: string; color: string }> = {
  idle: { label: 'Свободен', color: '#B6A596' },
  working: { label: 'Работает', color: '#22c55e' },
  moving: { label: 'В пути', color: '#eab308' },
};

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-3 py-2">
      <span className="shrink-0 pt-0.5 font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.2em] text-[#35211A] sm:text-[11px]">
        {label}
      </span>
      <span className="min-w-0 flex-1 text-right text-sm text-[#EBDCC4]">{children}</span>
    </div>
  );
}

export const WorkerInfoPanel = () => {
  const selectedWorkerId = useVirtualCompanyStore((s) => s.selectedWorkerId);
  const workers = useVirtualCompanyStore((s) => s.workers);
  const selectWorker = useVirtualCompanyStore((s) => s.selectWorker);

  const worker: VWorker | undefined = workers.find((w) => w.id === selectedWorkerId);
  if (!worker) return null;

  const st = STATUS_META[worker.status] || STATUS_META.idle;
  const boss = workers.find(
    (w) =>
      (worker.role !== 'ceo' && worker.role !== 'manager' && w.role === 'manager') ||
      (worker.role === 'manager' && w.role === 'ceo'),
  );

  return (
    <div className="pointer-events-auto absolute bottom-4 left-1/2 z-20 w-[min(92vw,26rem)] -translate-x-1/2 rounded-[4px] border border-[#66473B] bg-[#181818]/95 px-5 py-4 backdrop-blur-md sm:bottom-auto sm:left-auto sm:right-4 sm:top-[5.5rem] sm:translate-x-0">
      <button
        type="button"
        onClick={() => selectWorker(null)}
        className="absolute right-3 top-3 text-[#B6A596] transition-colors hover:text-[#EBDCC4]"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="mb-3 flex items-center gap-3">
        <div
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[4px] border border-[#66473B] text-sm font-bold"
          style={{ backgroundColor: worker.color + '22', color: worker.color }}
        >
          {worker.avatar}
        </div>
        <div className="min-w-0">
          <h3 className="truncate font-['Clash_Grotesk'] text-sm font-bold uppercase tracking-[0.06em] text-[#EBDCC4]">
            {worker.name}
          </h3>
          <p
            className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.18em]"
            style={{ color: worker.color }}
          >
            {ROLE_LABELS[worker.role]}
          </p>
        </div>
      </div>

      <div className="divide-y divide-[#35211A]">
        <Field label="Статус">
          <span className="flex items-center justify-end gap-1.5">
            <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: st.color }} />
            {st.label}
          </span>
        </Field>

        <Field label="Позиция">
          <span className="flex items-center justify-end gap-1">
            <MapPin className="h-3 w-3 text-[#B6A596]" />
            {worker.position[0].toFixed(1)}, {worker.position[1].toFixed(1)}
          </span>
        </Field>

        {boss && (
          <Field label="Руководитель">
            <span className="flex items-center justify-end gap-1.5">
              <User className="h-3 w-3" style={{ color: ROLE_COLORS[boss.role] }} />
              {boss.name}
            </span>
          </Field>
        )}

        {worker.currentTask ? (
          <>
            <Field label="Задача">
              <span className="flex items-center justify-end gap-1">
                <Briefcase className="h-3 w-3 text-[#DC9F85]" />
                {worker.currentTask.title}
              </span>
            </Field>
            <div className="py-2 text-[12px] leading-relaxed text-[#B6A596]">
              {worker.currentTask.description}
            </div>
          </>
        ) : (
          <Field label="Задача">
            <span className="text-[#66473B]">— нет —</span>
          </Field>
        )}
      </div>
    </div>
  );
};
