import { useMemo, useState, useRef, useEffect } from 'react';
import {
  useWarehouseStore,
  FLOOR_ZONE_LABELS,
  FLOOR_ZONE_COLORS,
  SCENE_OBJECT_KINDS,
  SCENE_OBJECT_LABELS,
  type FloorZoneKind,
  type CameraViewMode,
} from '@/store/warehouseStore';
import { companyHasFeature, useAuthStore, useCanEditWarehouse, type CompanyFeature } from '@/store/authStore';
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
  Box as BoxIcon,
  ChevronDown,
  Donut,
  X,
  Shapes,
  Building2,
  Move,
  Plus,
  RotateCw,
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
    <div className="flex min-h-[40px] items-center justify-center gap-1 rounded-2xl bg-slate-100 px-2 sm:ml-1 sm:border-l sm:border-slate-200 sm:bg-transparent sm:pl-2">
      <button
        type="button"
        onClick={gpsHome ? handleClear : handleSync}
        className={cn(
          'flex h-8 w-8 items-center justify-center rounded-2xl transition-colors',
          gpsHome ? 'bg-slate-950 text-white' : 'bg-white text-slate-600 hover:bg-slate-100'
        )}
        title={gpsHome ? "Сбросить привязку GPS" : "Привязать GPS к центру"}
      >
        <LocateFixed className="h-4 w-4" />
      </button>
      {gpsCurrent && (
        <div className="hidden flex-col text-[8px] leading-tight text-slate-500 lg:flex">
          <span>{gpsCurrent.lat.toFixed(5)}, {gpsCurrent.lng.toFixed(5)}</span>
          <span>±{Math.round(gpsCurrent.accuracy)}м</span>
        </div>
      )}
    </div>
  );
}

function CameraViewToggle({ compact, iconOnly }: { compact?: boolean; iconOnly?: boolean }) {
  const cameraViewMode = useWarehouseStore((s) => s.cameraViewMode);
  const setCameraViewMode = useWarehouseStore((s) => s.setCameraViewMode);

  const btn = (mode: CameraViewMode, Icon: LucideIcon, label: string, title: string) => (
    <button
      type="button"
      onClick={() => setCameraViewMode(mode)}
      title={title}
      className={cn(
        'flex items-center justify-center gap-1.5 rounded-2xl transition-colors',
        compact ? 'min-h-[36px] flex-1 flex-col py-1.5' : 'px-2.5 py-2',
        'text-[10px] font-medium',
        cameraViewMode === mode
          ? 'bg-slate-950 text-white'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-950',
      )}
    >
      <Icon className={compact ? 'h-5 w-5' : 'h-4 w-4'} />
      {compact ? (
        iconOnly ? null : (
          <span className="line-clamp-2 max-w-full px-0.5 text-center text-[9px] leading-[1.1]">{label}</span>
        )
      ) : (
        <span>{label}</span>
      )}
    </button>
  );

  return (
    <div
      className={cn(
        'flex items-stretch gap-0.5 rounded-2xl border border-white/70 bg-white/80 p-0.5 shadow-[0_10px_32px_rgba(15,23,42,0.05)] backdrop-blur-md',
        compact ? 'w-full' : '',
      )}
    >
      {btn('overview', Maximize2, 'Обзор', 'Обзор: весь склад и сотрудники (камера не двигается)')}
      {btn('free', Move3d, 'Обход', 'Обход: вращение и зум мышью')}
    </div>
  );
}

const allTools = [
  { id: 'move' as const, icon: Move, label: 'Переместить', shortcut: 'G', adminOnly: false },
  { id: 'rotate' as const, icon: RotateCw, label: 'Вращать', shortcut: 'R', adminOnly: false },
  { id: 'select' as const, icon: MousePointer2, label: 'Выбрать', shortcut: 'V', adminOnly: false },
  { id: 'shelf' as const, icon: Warehouse, label: 'Стеллаж', shortcut: 'S', adminOnly: false },
  { id: 'zone' as const, icon: LayoutGrid, label: 'Зона', shortcut: 'Z', adminOnly: false },
  { id: 'pallet' as const, icon: Layers2, label: 'Палета', shortcut: 'P', adminOnly: false },
  { id: 'box' as const, icon: BoxIcon, label: 'Коробка', shortcut: 'B', adminOnly: false },
  { id: 'item' as const, icon: PackagePlus, label: 'Товар', shortcut: 'I', adminOnly: false },
  { id: 'coil' as const, icon: Donut, label: 'Бублик', shortcut: 'O', adminOnly: false },
  { id: 'sceneObject' as const, icon: Shapes, label: 'Объект', shortcut: 'M', adminOnly: false },
  { id: 'delete' as const, icon: Trash2, label: 'Удалить', shortcut: 'D', adminOnly: false },
];

const TOOL_FEATURES: Partial<Record<(typeof allTools)[number]['id'], CompanyFeature>> = {
  shelf: 'shelves',
  zone: 'zones',
  pallet: 'pallets',
  box: 'boxes',
  item: 'items',
  coil: 'coils',
};

const ZONE_KINDS: FloorZoneKind[] = ['free', 'storage', 'packing', 'loading'];
const ZONE_DESCRIPTIONS: Record<FloorZoneKind, string> = {
  free: 'проходы',
  storage: 'палеты',
  packing: 'сборка',
  loading: 'доки',
};

function ZoneKindStrip() {
  const selectedZoneKind = useWarehouseStore((s) => s.selectedZoneKind);
  const setSelectedZoneKind = useWarehouseStore((s) => s.setSelectedZoneKind);
  const zoneDrawFirstCorner = useWarehouseStore((s) => s.zoneDrawFirstCorner);
  const setZoneDrawFirstCorner = useWarehouseStore((s) => s.setZoneDrawFirstCorner);

  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-1">
      <div className="flex items-center justify-between gap-2 px-1">
        <div className="font-['Inter'] text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          {zoneDrawFirstCorner ? '2. Кликните второй угол' : '1. Выберите зону'}
        </div>
        {zoneDrawFirstCorner && (
          <button
            type="button"
            onClick={() => setZoneDrawFirstCorner(null)}
            className="flex h-6 items-center gap-1 rounded-full bg-slate-100 px-2 font-['Inter'] text-[10px] font-semibold text-slate-500 hover:bg-slate-200 hover:text-slate-900"
          >
            <X className="h-3 w-3" />
            Отмена
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap">
        {ZONE_KINDS.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setSelectedZoneKind(k)}
            className={cn(
              'flex min-w-[6.8rem] items-center gap-2 rounded-xl border px-2.5 py-2 text-left transition-colors',
              selectedZoneKind === k
                ? 'border-slate-950 bg-slate-950 text-white shadow-sm'
                : 'border-slate-200 bg-white/80 text-slate-700 hover:bg-slate-50',
            )}
          >
            <span
              className="h-3 w-3 shrink-0 rounded-full ring-2 ring-white/80"
              style={{ backgroundColor: FLOOR_ZONE_COLORS[k] }}
            />
            <span className="min-w-0">
              <span className="block truncate font-['Inter'] text-sm font-bold leading-tight">
                {FLOOR_ZONE_LABELS[k]}
              </span>
              <span className={cn('block truncate font-["Inter"] text-xs leading-tight', selectedZoneKind === k ? 'text-white/70' : 'text-slate-400')}>
                {ZONE_DESCRIPTIONS[k]}
              </span>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function SceneObjectStrip() {
  const selectedSceneObjectKind = useWarehouseStore((s) => s.selectedSceneObjectKind);
  const setSelectedSceneObjectKind = useWarehouseStore((s) => s.setSelectedSceneObjectKind);
  return (
    <div className="flex min-w-0 flex-col gap-1.5 px-1">
      <div className="px-1 font-['Inter'] text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
        {SCENE_OBJECT_KINDS.length} объектов 3D-карты
      </div>
      <div className="grid max-h-48 grid-cols-2 gap-1.5 overflow-y-auto sm:grid-cols-4">
        {SCENE_OBJECT_KINDS.map((kind) => (
          <button
            key={kind}
            type="button"
            onClick={() => setSelectedSceneObjectKind(kind)}
            className={cn(
              'rounded-xl border px-2.5 py-2 text-left font-["Inter"] text-xs font-bold transition-colors',
              selectedSceneObjectKind === kind
                ? 'border-slate-950 bg-slate-950 text-white'
                : 'border-slate-200 bg-white/80 text-slate-600 hover:bg-slate-50 hover:text-slate-950',
            )}
          >
            {SCENE_OBJECT_LABELS[kind]}
          </button>
        ))}
      </div>
    </div>
  );
}

function RoomFloorStrip() {
  const rooms = useWarehouseStore((s) => s.rooms);
  const activeRoomId = useWarehouseStore((s) => s.activeRoomId);
  const activeFloorIndex = useWarehouseStore((s) => s.activeFloorIndex);
  const addWarehouseRoom = useWarehouseStore((s) => s.addWarehouseRoom);
  const updateWarehouseRoom = useWarehouseStore((s) => s.updateWarehouseRoom);
  const setActiveWarehouseRoom = useWarehouseStore((s) => s.setActiveWarehouseRoom);
  const setActiveFloorIndex = useWarehouseStore((s) => s.setActiveFloorIndex);
  const activeRoom = rooms.find((room) => room.id === activeRoomId) ?? rooms[0];

  if (!activeRoom) return null;

  return (
    <div className="flex min-w-[18rem] flex-col gap-2 rounded-2xl border border-slate-200 bg-white/85 p-2 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">
          <Building2 className="h-4 w-4" />
          Помещение
        </div>
        <button
          type="button"
          onClick={addWarehouseRoom}
          className="flex h-7 items-center gap-1 rounded-full bg-slate-950 px-2 text-[10px] font-bold text-white"
        >
          <Plus className="h-3 w-3" />
          Новое
        </button>
      </div>
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <select
          value={activeRoom.id}
          onChange={(e) => setActiveWarehouseRoom(e.target.value)}
          className="min-h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none"
        >
          {rooms.map((room) => (
            <option key={room.id} value={room.id}>{room.name}</option>
          ))}
        </select>
        <input
          type="number"
          min={1}
          max={12}
          value={activeRoom.floors}
          onChange={(e) => updateWarehouseRoom(activeRoom.id, { floors: Number(e.target.value) })}
          className="min-h-9 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 outline-none"
          title="Количество этажей"
        />
      </div>
      <div className="flex flex-wrap gap-1">
        {Array.from({ length: activeRoom.floors }, (_, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => setActiveFloorIndex(idx)}
            className={cn(
              'h-8 rounded-xl px-3 text-[11px] font-bold',
              activeFloorIndex === idx ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200',
            )}
          >
            {idx + 1} этаж
          </button>
        ))}
      </div>
    </div>
  );
}

export const Toolbar = () => {
  const canEditWarehouse = useCanEditWarehouse();
  const user = useAuthStore((s) => s.user);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const setTool = useWarehouseStore((s) => s.setTool);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileCollapsed, setMobileCollapsed] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on click outside
  useEffect(() => {
    if (!dropdownOpen) return;
    const handleClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, [dropdownOpen]);

  const tools = useMemo(
    () =>
      allTools.filter((t) => {
        if (!canEditWarehouse && t.id !== 'select') return false;
        const feature = TOOL_FEATURES[t.id];
        return !feature || companyHasFeature(user, feature);
      }),
    [canEditWarehouse, user],
  );

  useEffect(() => {
    if (!tools.some((t) => t.id === selectedTool)) {
      setTool('select');
    }
  }, [selectedTool, setTool, tools]);

  const selectedToolDef = useMemo(() => tools.find((t) => t.id === selectedTool), [tools, selectedTool]);
  const SelectedIcon = selectedToolDef?.icon;
  const showZoneKinds = selectedTool === 'zone';
  const showSceneObjects = selectedTool === 'sceneObject';

  const handleSelectTool = (id: typeof selectedTool) => {
    setTool(id);
    setDropdownOpen(false);
  };

  const MobileToolGrid = () => (
    <div className="grid grid-cols-4 gap-1.5">
      {tools.map(({ id, icon: Icon, label }) => (
        <button
          key={id}
          type="button"
          onClick={() => handleSelectTool(id)}
          className={cn(
            'flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-1.5 py-1.5 text-[9px] font-semibold transition-colors',
            selectedTool === id
              ? 'bg-slate-950 text-white'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-950',
          )}
        >
          <Icon className="h-4 w-4 shrink-0" />
          <span className="max-w-full truncate text-center leading-none">{label}</span>
        </button>
      ))}
    </div>
  );

  const ToolDropdown = ({ compact }: { compact?: boolean }) => (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setDropdownOpen((o) => !o)}
        className={cn(
          'flex items-center justify-center gap-1.5 rounded-2xl px-3 py-2 text-[10px] font-medium transition-all',
          compact ? 'min-h-[36px] flex-1 flex-col py-1.5' : '',
          selectedTool === 'select' ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-950',
        )}
      >
        {SelectedIcon && <SelectedIcon className={compact ? 'h-5 w-5' : 'h-4 w-4'} />}
        <span className={compact ? 'text-[9px] leading-[1.1]' : ''}>
          {selectedToolDef?.label || 'Выбрать'}
        </span>
        <ChevronDown className={cn('h-3 w-3 transition-transform', dropdownOpen && 'rotate-180')} />
      </button>

      {dropdownOpen && (
        <div
          className={cn(
            'absolute z-50 min-w-[10rem] rounded-2xl border border-white/70 bg-white/95 p-1 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md',
            compact ? 'bottom-full left-0 mb-1.5' : 'left-1/2 -translate-x-1/2 mt-1.5',
          )}
        >
          {tools.map(({ id, icon: Icon, label, shortcut }) => (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectTool(id)}
              className={cn(
                'flex w-full items-center gap-2 rounded-xl px-2.5 py-2 text-left text-[11px] font-medium transition-colors',
                selectedTool === id
                  ? 'bg-slate-950 text-white'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-950',
              )}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span className="flex-1">{label}</span>
              <span className="font-mono text-[9px] text-slate-400">{shortcut}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* Mobile */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 sm:hidden pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))]">
        <div className="pointer-events-auto mx-2">
          {mobileCollapsed ? (
            <button
              type="button"
              onClick={() => setMobileCollapsed(false)}
              className="ml-auto flex h-10 items-center gap-2 rounded-2xl border border-white/70 bg-white/90 px-3 text-[10px] font-medium text-slate-700 shadow-[0_10px_32px_rgba(15,23,42,0.05)] backdrop-blur-md"
            >
              <ChevronDown className="h-4 w-4 rotate-180" />
              Показать панель
            </button>
          ) : (
            <div className={cn('flex max-h-[42dvh] flex-col gap-2 overflow-y-auto p-2', EW.toolbarWrap)}>
              <div className="grid grid-cols-[1fr_auto_auto] gap-1.5">
                <CameraViewToggle compact />
                <GpsButton />
                <button
                  type="button"
                  onClick={() => setMobileCollapsed(true)}
                  className={cn(
                    'flex min-h-[40px] flex-col items-center justify-center gap-0.5 rounded-xl px-2 py-1.5 text-[9px] font-semibold transition-colors',
                    selectedTool === 'select' ? 'bg-slate-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-950',
                  )}
                  title="Свернуть панель"
                >
                  <ChevronDown className="h-4 w-4" />
                  <span className="text-center leading-none">Скрыть</span>
                </button>
              </div>

              <MobileToolGrid />

              {showZoneKinds && (
                <div className="rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm">
                  <ZoneKindStrip />
                </div>
              )}
              {showSceneObjects && (
                <div className="rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm">
                  <RoomFloorStrip />
                  <SceneObjectStrip />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Desktop — верхний левый угол */}
      <div
        className={cn(
          'hidden sm:block absolute left-3 top-[5.5rem] z-20 rounded-2xl border border-white/70 bg-white/80 p-1.5 shadow-[0_10px_32px_rgba(15,23,42,0.05)] backdrop-blur-md',
        )}
      >
        <div className="flex flex-row flex-wrap items-center gap-1.5">
          <CameraViewToggle />
          <ToolDropdown />
          {showZoneKinds && (
            <div className="min-w-[28rem] rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm">
              <ZoneKindStrip />
            </div>
          )}
          {showSceneObjects && (
            <div className="flex max-w-[44rem] gap-2 rounded-2xl border border-slate-200 bg-white/85 p-1.5 shadow-sm">
              <RoomFloorStrip />
              <SceneObjectStrip />
            </div>
          )}
        </div>
      </div>
    </>
  );
};
