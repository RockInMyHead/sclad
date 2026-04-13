import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Building2, Play, Pause, ChevronRight, LayoutGrid, Paperclip } from 'lucide-react';
import {
  useVirtualCompanyStore,
  ROLE_LABELS,
  ROLE_COLORS,
  type VWorker,
  type VRole,
} from '@/store/virtualCompanyStore';

const STATUS_DOT: Record<string, string> = {
  idle: '#B6A596',
  working: '#22c55e',
  moving: '#eab308',
};

const STATUS_TEXT: Record<string, string> = {
  idle: 'Свободен',
  working: 'Работает',
  moving: 'В пути',
};

const ORG_ORDER: VRole[] = ['ceo', 'manager', 'forklift', 'picker', 'packer', 'loader'];

function WorkerRow({ w, onSelect }: { w: VWorker; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="group flex w-full items-center gap-3 rounded-[4px] border border-transparent px-3 py-2.5 text-left transition-colors hover:border-[#66473B] hover:bg-[#35211A]/60"
    >
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[#66473B] text-[10px] font-bold"
        style={{ color: w.color }}
      >
        {w.avatar}
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.06em] text-[#EBDCC4]">
          {w.name}
        </p>
        <p className="truncate font-['General_Sans'] text-[10px] text-[#B6A596]">
          {ROLE_LABELS[w.role]}
          {w.currentTask ? ` — ${w.currentTask.title}` : ''}
        </p>
      </div>
      <span
        className="inline-block h-2 w-2 shrink-0 rounded-full"
        style={{ backgroundColor: STATUS_DOT[w.status] || '#B6A596' }}
        title={STATUS_TEXT[w.status]}
      />
      <ChevronRight className="h-3.5 w-3.5 shrink-0 text-[#66473B] transition-colors group-hover:text-[#DC9F85]" />
    </button>
  );
}

export const VirtualCompanyPanel = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
}) => {
  const workers = useVirtualCompanyStore((s) => s.workers);
  const simulationRunning = useVirtualCompanyStore((s) => s.simulationRunning);
  const startSimulation = useVirtualCompanyStore((s) => s.startSimulation);
  const stopSimulation = useVirtualCompanyStore((s) => s.stopSimulation);
  const selectWorker = useVirtualCompanyStore((s) => s.selectWorker);
  const dataSource = useVirtualCompanyStore((s) => s.dataSource);
  const paperclipConnected = useVirtualCompanyStore((s) => s.paperclipConnected);
  const paperclipError = useVirtualCompanyStore((s) => s.paperclipError);
  const paperclipUiUrl = useVirtualCompanyStore((s) => s.paperclipUiUrl);
  const paperclipConfigUiUrl = useVirtualCompanyStore((s) => s.paperclipConfigUiUrl);
  const paperclipFeatureEnabled = useVirtualCompanyStore((s) => s.paperclipFeatureEnabled);
  const paperclipCompanyName = useVirtualCompanyStore((s) => s.paperclipCompanyName);

  const paperclipIframeUrl = paperclipUiUrl || paperclipConfigUiUrl;

  const [panelTab, setPanelTab] = useState<'staff' | 'paperclip'>('staff');

  const busyCount = workers.filter((w) => w.status !== 'idle').length;
  const taskCount = workers.filter((w) => w.currentTask).length;

  const grouped = ORG_ORDER
    .map((role) => ({
      role,
      members: workers.filter((w) => w.role === role),
    }))
    .filter((g) => g.members.length > 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={
          'max-h-[90vh] overflow-y-auto border border-[#66473B] bg-[#181818] p-6 pt-12 text-[#EBDCC4] shadow-none sm:max-w-xl sm:rounded-[4px] ' +
          '[&>button.absolute]:text-[#B6A596] [&>button.absolute]:opacity-90 [&>button.absolute]:transition-colors ' +
          '[&>button.absolute]:hover:bg-[#35211A] [&>button.absolute]:hover:text-[#EBDCC4]'
        }
      >
        <div className="mb-1 flex items-center gap-3">
          <div className="h-px w-4 bg-[#DC9F85]" aria-hidden />
          <span className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.32em] text-[#35211A] md:text-[11px]">
            Виртуальная компания
          </span>
        </div>

        <DialogHeader className="space-y-3 border-b border-[#35211A] pb-5 text-left">
          <DialogTitle className="font-['Clash_Grotesk'] text-xl font-bold uppercase leading-tight tracking-tight text-[#EBDCC4] md:text-2xl">
            <span className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-[#66473B] bg-[#141414]">
                <Building2 className="h-5 w-5 text-[#DC9F85]" strokeWidth={1.75} />
              </span>
              SD—Corp
            </span>
          </DialogTitle>
          <DialogDescription className="font-['General_Sans'] text-sm font-light leading-relaxed text-[#B6A596]">
            {dataSource === 'paperclip'
              ? paperclipConnected
                ? workers.length === 0
                  ? `Paperclip подключён${paperclipCompanyName ? ` · ${paperclipCompanyName}` : ''}. Создайте компанию и агентов во вкладке «Paperclip». LLM: MiniMax через OpenAI-совместимый API (см. DEPLOY.md, docker-compose.paperclip.yml и MINIMAX_API_KEY в .env).`
                  : workers.length === 1
                    ? `В штате один агент${paperclipCompanyName ? ` · ${paperclipCompanyName}` : ''}. Делегировать некому: добавьте роли (например CTO, менеджер склада) в Paperclip. CEO не «нанимает» людей без ваших сценариев и часто отказывается от ручной работы — сформулируйте задачу как план аудита или создайте подзадачи после появления исполнителей.`
                    : `Агенты из Paperclip${paperclipCompanyName ? ` · ${paperclipCompanyName}` : ''}. На полу склада — 3D-аватары; задачи и статусы приходят из Paperclip.`
                : 'Paperclip задан на сервере, но сейчас нет связи с API. Откройте вкладку «Paperclip» или поднимите стек: docker compose -f docker-compose.paperclip.yml up -d --build'
              : paperclipFeatureEnabled
                ? 'На сервере задан Paperclip (PAPERCLIP_API_URL), но агенты на полу пока из демо — нет ответа от live API или в Paperclip ещё нет компании/агентов. Вкладка «Paperclip» открывает полный интерфейс сервиса.'
                : 'Демо-режим (8 виртуальных сотрудников). Реальных агентов подключает Paperclip — см. вкладку «Paperclip» и настройку server/.env на хосте.'}
          </DialogDescription>
        </DialogHeader>

        {paperclipError && (
          <div className="space-y-2">
            <div className="rounded-[4px] border border-[#b45309] bg-[#422006]/40 px-3 py-2 font-['General_Sans'] text-[11px] text-[#fcd34d]">
              Paperclip: {paperclipError}
            </div>
            {/403|board access/i.test(paperclipError) && (
              <div className="rounded-[4px] border border-[#66473B] bg-[#141414] px-3 py-2.5 font-['General_Sans'] text-[10px] leading-relaxed text-[#B6A596]">
                <p className="mb-2 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.06em] text-[#EBDCC4]">
                  Устранение 403 (оператор доски)
                </p>
                <ol className="list-decimal space-y-1.5 pl-4">
                  <li>
                    В <code className="rounded bg-[#35211A] px-1 text-[#EBDCC4]">server/.env</code> на сервере API: либо{' '}
                    <code className="rounded bg-[#35211A] px-1">PAPERCLIP_LOGIN_EMAIL</code> +{' '}
                    <code className="rounded bg-[#35211A] px-1">PAPERCLIP_LOGIN_PASSWORD</code>, либо Bearer в{' '}
                    <code className="rounded bg-[#35211A] px-1">PAPERCLIP_API_TOKEN</code> (из Network → /api после входа в
                    Paperclip в браузере). Не подставляйте JWT агента из heartbeat.
                  </li>
                  <li>
                    <code className="rounded bg-[#35211A] px-1">PAPERCLIP_API_URL=http://127.0.0.1:3100</code> и тот же
                    публичный адрес, что в браузере:{' '}
                    <code className="break-all rounded bg-[#35211A] px-1">
                      PAPERCLIP_PUBLIC_ORIGIN=http://&lt;ваш_IP&gt;:3100
                    </code>
                  </li>
                  <li>
                    В окружении контейнера Paperclip задайте{' '}
                    <code className="rounded bg-[#35211A] px-1">PAPERCLIP_PUBLIC_URL</code> с тем же URL, что открываете в
                    браузере; перезапустите контейнеры и{' '}
                    <code className="rounded bg-[#35211A] px-1">sudo systemctl restart smartspace-api</code>.
                  </li>
                </ol>
              </div>
            )}
          </div>
        )}

        <div className="flex gap-1 rounded-[4px] border border-[#35211A] bg-[#141414] p-1">
          <button
            type="button"
            onClick={() => setPanelTab('staff')}
            className={
              'flex flex-1 items-center justify-center gap-1.5 rounded-[2px] px-2 py-2 font-[\'Clash_Grotesk\'] text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ' +
              (panelTab === 'staff' ? 'bg-[#35211A] text-[#DC9F85]' : 'text-[#B6A596] hover:text-[#EBDCC4]')
            }
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            Штат
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('paperclip')}
            className={
              'flex flex-1 items-center justify-center gap-1.5 rounded-[2px] px-2 py-2 font-[\'Clash_Grotesk\'] text-[10px] font-bold uppercase tracking-[0.12em] transition-colors ' +
              (panelTab === 'paperclip' ? 'bg-[#35211A] text-[#DC9F85]' : 'text-[#B6A596] hover:text-[#EBDCC4]')
            }
          >
            <Paperclip className="h-3.5 w-3.5" strokeWidth={2} />
            Paperclip
          </button>
        </div>

        {panelTab === 'paperclip' && paperclipIframeUrl ? (
          <div className="space-y-2">
            <p className="font-['General_Sans'] text-[10px] text-[#B6A596]">
              {paperclipConnected
                ? 'Полный интерфейс Paperclip (отдельный сервис). При пустой странице проверьте X-Frame-Options и прокси на одном домене.'
                : 'Связь с API Paperclip сейчас не подтверждена — интерфейс всё равно открывается по URL с сервера. Если пусто: проверьте, что Paperclip запущен, PAPERCLIP_UI_URL / порт 3100 и токен.'}
            </p>
            <iframe
              title="Paperclip"
              src={paperclipIframeUrl}
              className="h-[min(50vh,420px)] w-full rounded-[4px] border border-[#66473B] bg-black"
              sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
            />
          </div>
        ) : null}

        {panelTab === 'paperclip' && !paperclipIframeUrl ? (
          <div className="space-y-3 rounded-[4px] border border-[#66473B] bg-[#141414] p-4 font-['General_Sans'] text-[11px] leading-relaxed text-[#B6A596]">
            <p className="font-['Clash_Grotesk'] text-xs font-bold uppercase tracking-[0.08em] text-[#EBDCC4]">
              Подключение Paperclip
            </p>
            <p>
              Сейчас в <span className="text-[#DC9F85]">server/.env</span> на машине с API «Умного склада» не задан{' '}
              <code className="rounded bg-[#35211A] px-1 text-[10px] text-[#EBDCC4]">PAPERCLIP_API_URL</code> — поэтому
              агенты на полу только демо.
            </p>
            <ol className="list-decimal space-y-2 pl-4">
              <li>
                Укажите URL API Paperclip (тот же хост, порт <strong className="text-[#EBDCC4]">3100</strong>), например:{' '}
                <code className="break-all rounded bg-[#35211A] px-1 text-[10px]">PAPERCLIP_API_URL=http://127.0.0.1:3100</code>
              </li>
              <li>
                Для iframe в браузере задайте публичный UI, например:{' '}
                <code className="break-all rounded bg-[#35211A] px-1 text-[10px]">PAPERCLIP_UI_URL=http://&lt;ваш_IP&gt;:3100</code>
              </li>
              <li>
                Поднимите стек: <code className="text-[10px] text-[#DC9F85]">docker compose -f docker-compose.paperclip.yml up -d</code>
              </li>
              <li>Перезапустите сервис API склада и обновите страницу.</li>
            </ol>
            <p className="text-[10px] text-[#66473B]">При необходимости укажите PAPERCLIP_API_TOKEN в .env (токен из настроек Paperclip).</p>
          </div>
        ) : null}

        {panelTab !== 'paperclip' && (
          <>
        {/* Stats */}
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[4px] border border-[#66473B] bg-[#141414] p-3 text-center">
            <p className="font-['General_Sans'] text-[10px] uppercase tracking-[0.18em] text-[#35211A]">Штат</p>
            <p className="mt-1 font-['Clash_Grotesk'] text-lg font-bold text-[#EBDCC4]">{workers.length}</p>
          </div>
          <div className="rounded-[4px] border border-[#66473B] bg-[#141414] p-3 text-center">
            <p className="font-['General_Sans'] text-[10px] uppercase tracking-[0.18em] text-[#35211A]">Заняты</p>
            <p className="mt-1 font-['Clash_Grotesk'] text-lg font-bold text-[#eab308]">{busyCount}</p>
          </div>
          <div className="rounded-[4px] border border-[#66473B] bg-[#141414] p-3 text-center">
            <p className="font-['General_Sans'] text-[10px] uppercase tracking-[0.18em] text-[#35211A]">Задач</p>
            <p className="mt-1 font-['Clash_Grotesk'] text-lg font-bold text-[#DC9F85]">{taskCount}</p>
          </div>
        </div>

        {/* У демо — «Симуляция»; у Paperclip — лайв по API, без кнопки */}
        {dataSource === 'paperclip' && paperclipConnected ? (
          <div className="border-b border-[#35211A] pb-4">
            <p className="font-['General_Sans'] text-[11px] font-medium uppercase tracking-[0.12em] text-[#DC9F85]">
              Лайв Paperclip
            </p>
            <p className="mt-1 font-['General_Sans'] text-[10px] leading-relaxed text-[#B6A596]">
              Сцена, задачи и статусы обновляются с сервера (опрос API). Движение по складу и подсказки — визуализация поверх реальных данных, без отдельной «симуляции».
            </p>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-3 border-b border-[#35211A] pb-4">
            <span className="font-['General_Sans'] text-[11px] font-medium uppercase tracking-[0.14em] text-[#B6A596]">
              Симуляция
            </span>
            <button
              type="button"
              onClick={simulationRunning ? stopSimulation : startSimulation}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-[4px] border-0 px-4 font-['Clash_Grotesk'] text-[11px] font-bold uppercase tracking-[0.15em] transition-opacity"
              style={{
                backgroundColor: simulationRunning ? '#35211A' : '#DC9F85',
                color: simulationRunning ? '#DC9F85' : '#181818',
              }}
            >
              {simulationRunning ? (
                <>
                  <Pause className="h-3.5 w-3.5" /> Пауза
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" /> Запустить
                </>
              )}
            </button>
          </div>
        )}

        {/* Org chart */}
        <div className="space-y-4">
          {workers.length === 0 && (
            <p className="rounded-[4px] border border-[#35211A] bg-[#141414] px-3 py-4 text-center font-['General_Sans'] text-[11px] leading-relaxed text-[#B6A596]">
              {dataSource === 'paperclip'
                ? 'Пока нет агентов. Откройте вкладку «Paperclip», войдите в интерфейс Paperclip и создайте агентов — они появятся в списке и на 3D-сцене.'
                : 'Загрузка списка сотрудников…'}
            </p>
          )}
          {grouped.map((g) => (
            <div key={g.role}>
              <div className="mb-1.5 flex items-center gap-2">
                <div className="h-px w-3" style={{ backgroundColor: ROLE_COLORS[g.role] }} />
                <span
                  className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.22em]"
                  style={{ color: ROLE_COLORS[g.role] }}
                >
                  {ROLE_LABELS[g.role]} ({g.members.length})
                </span>
              </div>
              <div className="space-y-0.5">
                {g.members.map((w) => (
                  <WorkerRow
                    key={w.id}
                    w={w}
                    onSelect={() => {
                      selectWorker(w.id);
                      onOpenChange(false);
                    }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
};
