import { useMemo } from 'react';
import {
  useWarehouseStore,
  FLOOR_ZONE_LABELS,
  type FloorZoneKind,
  type CameraViewMode,
} from '@/store/warehouseStore';
import { useIsAdmin } from '@/store/authStore';
import type { LucideIcon } from 'lucide-react';
import {
  Layers2,
  LayoutGrid,
  MousePointer2,
  PackagePlus,
  Trash2,
  Warehouse,
  LocateFixed,
  Maximize2,
  Move3d,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { EW } from '@/lib/editorialWarehouse';

function GpsButton() {
  const gpsCurrent = useWarehouseStore((s) => s.gpsCurrent);
  const gpsHome = useWarehouseStore((s) => s.gpsHome);
  const setGpsHome = useWarehouseStore((s) => s.setGpsHome);

  const handleSync = () => {
    if (!gpsCurrent) {
      alert('GPS данные еще не получены. Убедитесь, что доступ к геопозиции разрешен.');
      return;
    }
    if (confirm('Привязать текущую GPS-позицию к центру этого склада?')) {
      setGpsHome(gpsCurrent.lat, gpsCurrent.lng);
    }
  };

  const handleClear = () => {
    if (confirm('Сбросить привязку к GPS?')) {
      setGpsHome(null, null);
    }
  };

  return (
    <div className="flex items-center gap-1 border-l border-[#35211A] ml-1 pl-2">
      <button
        type="button"
        onClick={gpsHome ? handleClear : handleSync}
        className={cn(
          "flex h-8 w-8 items-center justify-center rounded-[4px] transition-colors",
          gpsHome ? "bg-[#DC9F85] text-[#181818]" : "bg-[#35211A] text-[#B6A596] hover:bg-[#66473B]"
        )}
        title={gpsHome ? "Сбросить привязку GPS" : "Привязать GPS к центру"}
      >
        <LocateFixed className="h-4 w-4" />
      </button>
      {gpsCurrent && (
        <div className="hidden flex-col text-[8px] leading-tight text-[#B6A596] lg:flex">
          <span>{gpsCurrent.lat.toFixed(5)}, {gpsCurrent.lng.toFixed(5)}</span>
          <span>±{Math.round(gpsCurrent.accuracy)}м</span>
        </div>
      )}
    </div>
  );
}

function CameraViewToggle({ compact }: { compact?: boolean }) {
  const cameraViewMode = useWarehouseStore((s) => s.cameraViewMode);
  const setCameraViewMode = useWarehouseStore((s) => s.setCameraViewMode);

  const btn = (mode: CameraViewMode, Icon: LucideIcon, label: string, title: string) => (
    <button
      type="button"
      onClick={() => setCameraViewMode(mode)}
      title={title}
      className={cn(
        'flex items-center justify-center gap-1.5 rounded-[2px] transition-colors',
        compact ? 'min-h-[36px] flex-1 flex-col py-1.5' : 'px-2.5 py-2',
        "font-['General_Sans'] text-[10px] font-medium",
        cameraViewMode === mode
          ? 'bg-[#DC9F85] text-[#181818]'
          : 'bg-[#35211A] text-[#B6A596] hover:bg-[#66473B] hover:text-[#EBDCC4]',
      )}
    >
      <Icon className={compact ? 'h-5 w-5' : 'h-4 w-4'} />
      {compact ? (
        <span className="line-clamp-2 max-w-full px-0.5 text-center text-[9px] leading-[1.1]">{label}</span>
      ) : (
        <span>{label}</span>
      )}
    </button>
  );

  return (
    <div
      className={cn(
        'flex items-stretch gap-0.5 rounded-[4px] border border-[#35211A] bg-[#141414] p-0.5',
        compact ? 'w-full' : '',
      )}
    >
      {btn('overview', Maximize2, 'Обзор', 'Обзор: весь склад и сотрудники (камера не двигается)')}
      {btn('free', Move3d, 'Обход', 'Обход: вращение и зум мышью')}
    </div>
  );
}

const allTools = [
  { id: 'select' as const, icon: MousePointer2, label: 'Выбрать', shortcut: 'V', adminOnly: false },
  { id: 'shelf' as const, icon: Warehouse, label: 'Стеллаж', shortcut: 'S', adminOnly: false },
  { id: 'zone' as const, icon: LayoutGrid, label: 'Зона', shortcut: 'Z', adminOnly: false },
  { id: 'pallet' as const, icon: Layers2, label: 'Палета', shortcut: 'P', adminOnly: false },
  { id: 'item' as const, icon: PackagePlus, label: 'Товар', shortcut: 'I', adminOnly: false },
  { id: 'delete' as const, icon: Trash2, label: 'Удалить', shortcut: 'D', adminOnly: false },
];

const ZONE_KINDS: FloorZoneKind[] = ['free', 'storage', 'packing', 'loading'];

function ZoneKindStrip() {
  const selectedZoneKind = useWarehouseStore((s) => s.selectedZoneKind);
  const setSelectedZoneKind = useWarehouseStore((s) => s.setSelectedZoneKind);

  return (
    <div className="flex flex-wrap items-center justify-center gap-1 px-1">
      {ZONE_KINDS.map((k) => (
        <button
          key={k}
          type="button"
          onClick={() => setSelectedZoneKind(k)}
          className={cn(
            "rounded-[4px] px-2 py-1 font-['General_Sans'] text-[10px] font-medium transition-colors",
            selectedZoneKind === k
              ? 'bg-[#DC9F85] text-[#181818]'
              : 'bg-[#35211A] text-[#B6A596] hover:bg-[#66473B] hover:text-[#EBDCC4]',
          )}
        >
          {FLOOR_ZONE_LABELS[k]}
        </button>
      ))}
    </div>
  );
}

export const Toolbar = () => {
  const isAdmin = useIsAdmin();
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const setTool = useWarehouseStore((s) => s.setTool);

  const tools = useMemo(
    () => allTools.filter((t) => isAdmin || !t.adminOnly),
    [isAdmin],
  );

  const mobileCols = tools.length;
  const showZoneKinds = selectedTool === 'zone';

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 sm:hidden pb-[calc(2rem+env(safe-area-inset-bottom,0px))]">
        <div className={cn('pointer-events-auto mx-2 flex flex-col gap-1 p-1.5', EW.toolbarWrap)}>
          <CameraViewToggle compact />
          {showZoneKinds && (
            <div className="border-b border-[#35211A] pb-1.5">
              <ZoneKindStrip />
            </div>
          )}
          <div
            className="grid gap-1"
            style={{ gridTemplateColumns: `repeat(${mobileCols}, minmax(0, 1fr))` }}
          >
            {tools.map(({ id, icon: Icon, label, shortcut }) => (
              <button
                key={id}
                type="button"
                onClick={() => setTool(id)}
                className={cn(
                  'flex min-w-0 flex-col items-center justify-center gap-1 rounded-[4px] py-2',
                  "text-[10px] font-medium leading-none transition-colors font-['General_Sans']",
                  selectedTool === id ? EW.toolActive : EW.toolInactive,
                )}
                title={`${label} (${shortcut})`}
              >
                <Icon className="h-5 w-5 shrink-0" />
                <span className="line-clamp-2 w-full max-w-full hyphens-auto break-words px-0.5 text-center text-[9px] leading-[1.1]">
                  {label}
                </span>
              </button>
            ))}
            <div className="flex items-center justify-center border-l border-[#35211A] ml-0.5 pl-1.5">
              <GpsButton />
            </div>
          </div>
        </div>
      </div>

      <div
        className={cn(
          'absolute z-20 hidden max-w-[min(96vw,56rem)] -translate-x-1/2 flex-col items-center gap-1 p-1 sm:flex',
          'left-1/2 top-[5.5rem]',
          EW.toolbarWrap,
        )}
      >
        <div className="flex flex-row flex-wrap items-center justify-center gap-1">
          <CameraViewToggle />
          {tools.map(({ id, icon: Icon, label, shortcut }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTool(id)}
              className={cn(
                'flex shrink-0 flex-row items-center justify-center gap-2 rounded-[4px] px-3 py-2 text-sm font-medium transition-all',
                "font-['General_Sans']",
                selectedTool === id ? EW.toolActive : EW.toolInactive,
              )}
              title={`${label} (${shortcut})`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{label}</span>
            </button>
          ))}
          <GpsButton />
        </div>
        {showZoneKinds && (
          <div className="w-full border-t border-[#35211A] px-1 pt-1">
            <ZoneKindStrip />
          </div>
        )}
      </div>
    </>
  );
};
