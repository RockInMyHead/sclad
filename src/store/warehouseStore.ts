import { create } from 'zustand';

// --- Real-world dimensions (meters, 1 unit = 1 m) ---

/** Длина одной балки (полки) по оси ряда палет */
export const BEAM_LENGTH_M = 3.5;
/** Симметричные поля по краям: 200 + 3100 + 200 = 3500 мм (~400 мм «свободы» в сумме) */
export const BEAM_SIDE_MARGIN_M = 0.2;
/** Рабочая зона под 4 палеты */
export const USABLE_BEAM_M = BEAM_LENGTH_M - 2 * BEAM_SIDE_MARGIN_M; // 3.1 m

export const MAX_PALLETS_PER_LEVEL = 4;
/** Ширина одной ячейки под палету вдоль балки (4 × 0.775 ≈ 3.1 м под типовую укладку «800 мм вдоль балки») */
export const PALLET_SLOT_X = USABLE_BEAM_M / MAX_PALLETS_PER_LEVEL;
/** Габарит 1200 мм перпендикулярно ряду (глубина стеллажа по проходу) */
export const PALLET_DEPTH_M = 1.2;
export const PALLET_H = 0.145;

/** Legacy EUR для подписей; в ряду визуально используем PALLET_SLOT_X × PALLET_DEPTH_M */
export const PALLET_W = PALLET_SLOT_X;
export const PALLET_D = PALLET_DEPTH_M;

export const MAX_ITEMS_PER_LAYER = 12;
/** Слои на палете: индексы 0 … MAX_LAYERS_PER_PALLET - 1 (всего 15 слоёв) */
export const MAX_LAYERS_PER_PALLET = 15;
export const ITEM_H = 0.25;

// --- Типы стеллажей по грузоподъёмности на уровень (класс балки) ---

export type RackType = 'r1300' | 'r1550' | 'r1850' | 'r2200';

export const RACK_SPECS: Record<
  RackType,
  { label: string; maxLoadKg: number; postColor: string; beamAccent: string }
> = {
  r1300: { label: '1300 кг/ур.', maxLoadKg: 1300, postColor: '#64748b', beamAccent: '#475569' },
  r1550: { label: '1550 кг/ур.', maxLoadKg: 1550, postColor: '#0d9488', beamAccent: '#0f766e' },
  r1850: { label: '1850 кг/ур.', maxLoadKg: 1850, postColor: '#ca8a04', beamAccent: '#a16207' },
  r2200: { label: '2200 кг/ур.', maxLoadKg: 2200, postColor: '#dc2626', beamAccent: '#b91c1c' },
};

export const RACK_TYPE_ORDER: RackType[] = ['r1300', 'r1550', 'r1850', 'r2200'];

// --- Interfaces ---

export interface Pallet {
  id: string;
  name: string;
  shelfId: string;
  shelfLevel: number;
  position: number;
}

export interface WarehouseItem {
  id: string;
  name: string;
  description: string;
  color: string;
  /** Габариты в метрах (длина вдоль X паллеты × глубина Z × высота Y) */
  sizeW: number;
  sizeD: number;
  sizeH: number;
  /** Вес товара (кг) для расчёта нагрузки, 0 = неизвестно/не задано */
  weightKg: number;
  palletId: string;
  layer: number;
  position: number;
}

export interface Shelf {
  id: string;
  name: string;
  position: [number, number, number];
  rotation: number;
  /** Сколько горизонтальных ярусов (балок), на которые можно ставить палеты — индексы 0 … beamTiers-1 */
  beamTiers: number;
  /** Высота между ярусами, м */
  levelHeight: number;
  rackType: RackType;
  /** Длина балки (по умолчанию 3.5 м) */
  width: number;
}

/** Зона пола (прямоугольник в плоскости XZ), м */
export type FloorZoneKind = 'storage' | 'packing' | 'loading' | 'free';

export interface FloorZone {
  id: string;
  kind: FloorZoneKind;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export const FLOOR_ZONE_LABELS: Record<FloorZoneKind, string> = {
  storage: 'Складская',
  packing: 'Упаковочная',
  loading: 'Погрузочная',
  free: 'Свободная',
};

/** Полупрозрачная заливка зон на полу (Three.js) */
export const FLOOR_ZONE_COLORS: Record<FloorZoneKind, string> = {
  storage: '#3b82f6',
  packing: '#eab308',
  loading: '#f97316',
  free: '#22c55e',
};

export interface WarehouseSnapshot {
  shelves: Shelf[];
  pallets: Pallet[];
  items: WarehouseItem[];
  layerAddTargetByPallet: Record<string, number>;
  nextId: number;
  pendingItemDims?: { sizeW: number; sizeD: number; sizeH: number } | null;
  floorZones?: FloorZone[];
  gpsHome?: [number, number] | null;
}

type Tool = 'select' | 'shelf' | 'pallet' | 'item' | 'delete' | 'zone';

/** Обзор: фиксированный ракурс на весь склад. Свободный: OrbitControls (вращение, зум). */
export type CameraViewMode = 'overview' | 'free';

interface WarehouseState {
  shelves: Shelf[];
  pallets: Pallet[];
  items: WarehouseItem[];
  /** Следующие добавления на палету идут на указанный слой (0-based), пока слой не заполнен или не сброшено */
  layerAddTargetByPallet: Record<string, number>;
  selectedTool: Tool;
  /** Режим камеры 3D: обзор целиком или свободная навигация */
  cameraViewMode: CameraViewMode;
  setCameraViewMode: (mode: CameraViewMode) => void;
  selectedShelfId: string | null;
  selectedItemId: string | null;
  /** Мобильная нижняя панель «Панель склада» (drawer) — только UI, не в снимке БД */
  mobileInfoPanelOpen: boolean;
  setMobileInfoPanelOpen: (open: boolean) => void;
  /** Габариты для следующего добавления (клик по палете, быстрое заполнение) */
  pendingItemDims: { sizeW: number; sizeD: number; sizeH: number };
  setPendingItemDims: (dims: Partial<{ sizeW: number; sizeD: number; sizeH: number }>) => void;
  /** Подогнать ширину/глубину под «футпринт» ячейки при N коробках на слое */
  fitPendingDimsToLayerFootprint: (boxesOnLayer: number) => void;
  /** Скопировать габариты существующего товара в пресет */
  applyPendingItemTemplateFromItem: (itemId: string) => void;
  /** Пресет по умолчанию (ячейка «4 коробки на слой», высота 250 мм) */
  resetPendingItemDims: () => void;
  /** Диалог ввода названия при клике по палете (режим «Товар») */
  addItemTargetPalletId: string | null;
  openAddItemDialog: (palletId: string) => void;
  closeAddItemDialog: () => void;

  addShelf: (position: [number, number, number]) => void;
  removeShelf: (id: string) => void;
  setShelfBeamTiers: (id: string, beamTiers: number) => void;
  setShelfLevelHeight: (id: string, levelHeightM: number) => void;
  setShelfRackType: (id: string, rackType: RackType) => void;
  addPallet: (shelfId: string, level: number) => void;
  removePallet: (id: string) => void;
  addItem: (
    palletId: string,
    name: string,
    color: string,
    description?: string,
    dimsOverride?: Partial<Pick<WarehouseItem, 'sizeW' | 'sizeD' | 'sizeH'>>,
  ) => string | null;
  updateItemFields: (
    id: string,
    fields: Partial<Pick<WarehouseItem, 'name' | 'description' | 'sizeW' | 'sizeD' | 'sizeH' | 'weightKg'>>,
  ) => void;
  /** Следующий свободный слой (max+1): следующие товары ставятся туда, пока слой не заполнен */
  prepareNextLayerOnPallet: (palletId: string) => void;
  clearLayerAddTargetOnPallet: (palletId: string) => void;
  quickFillPallet: (palletId: string, count: number) => void;
  removeItem: (id: string) => void;
  /** Перенести товар на другую палету (новый слой/позиция по правилам укладки) */
  moveItemToPallet: (itemId: string, targetPalletId: string) => boolean;
  setTool: (tool: Tool) => void;
  selectShelf: (id: string | null) => void;
  selectItem: (id: string | null) => void;
  rotateShelf: (id: string) => void;
  /** Режим: следующий клик по полу задаёт позицию «где я» для маршрута */
  userLocationPickMode: boolean;
  setUserLocationPickMode: (v: boolean) => void;
  /** Позиция на полу (x, z), м — откуда строить маршрут */
  navigationUserPosition: [number, number] | null;
  /** Проекция товара на пол (x, z) */
  navigationTargetPosition: [number, number] | null;
  setNavigationUserPosition: (pos: [number, number] | null) => void;
  setNavigationTargetFromItem: (itemId: string | null) => void;
  clearNavigationRoute: () => void;
  /** GPS: Привязка центра склада [0,0] к реальным координатам [lat, lng] */
  gpsHome: [number, number] | null;
  setGpsHome: (lat: number, lng: number | null) => void;
  /** Текущие сырые координаты GPS */
  gpsCurrent: { lat: number; lng: number; accuracy: number } | null;
  setGpsCurrent: (lat: number, lng: number, accuracy: number) => void;
  floorZones: FloorZone[];
  selectedZoneKind: FloorZoneKind;
  setSelectedZoneKind: (k: FloorZoneKind) => void;
  zoneDrawFirstCorner: [number, number] | null;
  setZoneDrawFirstCorner: (corner: [number, number] | null) => void;
  addFloorZoneFromCorners: (a: [number, number], b: [number, number]) => void;
  removeFloorZone: (id: string) => void;
  applyServerSnapshot: (snap: WarehouseSnapshot) => void;
  resetWarehouse: () => void;
}

let nextId = 1;
const genId = () => `obj_${nextId++}`;

/** Следующий номер id для сохранения в БД (совпадает с внутренним счётчиком после genId) */
export function getNextIdCounterForPersistence(): number {
  return nextId;
}

export function setNextIdCounter(n: number): void {
  nextId = Math.max(1, Math.floor(n));
}

export function buildWarehouseSnapshotFromState(state: {
  shelves: Shelf[];
  pallets: Pallet[];
  items: WarehouseItem[];
  layerAddTargetByPallet: Record<string, number>;
  pendingItemDims: { sizeW: number; sizeD: number; sizeH: number };
  floorZones: FloorZone[];
  gpsHome: [number, number] | null;
}): WarehouseSnapshot {
  return {
    shelves: state.shelves,
    pallets: state.pallets,
    items: state.items,
    layerAddTargetByPallet: state.layerAddTargetByPallet,
    nextId: getNextIdCounterForPersistence(),
    pendingItemDims: state.pendingItemDims,
    floorZones: state.floorZones,
    gpsHome: state.gpsHome,
  };
}

const ITEM_COLORS = ['#3b82f6', '#ef4444', '#22c55e', '#f59e0b', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316'];

function findSlot(existing: WarehouseItem[]): { layer: number; position: number } | null {
  const maxLayer = existing.length > 0 ? Math.max(...existing.map((i) => i.layer)) : 0;
  const inTop = existing.filter((i) => i.layer === maxLayer);

  if (inTop.length < MAX_ITEMS_PER_LAYER) {
    return { layer: maxLayer, position: inTop.length };
  }

  const next = maxLayer + 1;
  if (next >= MAX_LAYERS_PER_PALLET) return null;
  return { layer: next, position: 0 };
}

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

// --- Layout helpers (used by mesh + размеры пресета) ---

export function getGridLayout(count: number): [cols: number, rows: number] {
  if (count <= 0) return [0, 0];
  if (count === 1) return [1, 1];
  if (count === 2) return [2, 1];
  if (count <= 4) return [2, 2];
  if (count <= 6) return [3, 2];
  if (count <= 9) return [3, 3];
  return [4, 3];
}

export const GRID_PAD = 0.02;

export function getItemGridPos(
  index: number,
  totalInLayer: number,
  palletWidth = PALLET_SLOT_X,
  palletDepth = PALLET_DEPTH_M,
) {
  const [cols, rows] = getGridLayout(totalInLayer);
  if (cols === 0) return { x: 0, z: 0, w: 0, d: 0 };

  const cellW = (palletWidth - GRID_PAD * (cols + 1)) / cols;
  const cellD = (palletDepth - GRID_PAD * (rows + 1)) / rows;

  const col = index % cols;
  const row = Math.floor(index / cols);

  const x = -palletWidth / 2 + GRID_PAD + col * (cellW + GRID_PAD) + cellW / 2;
  const z = -palletDepth / 2 + GRID_PAD + row * (cellD + GRID_PAD) + cellD / 2;

  return { x, z, w: cellW, d: cellD };
}

export const MIN_ITEM_DIM_M = 0.05;
const MAX_ITEM_H_M = 2.2;
const SHELF_BEAM_H_M = 0.06;
const PALLET_BEAM_GAP_M = 0.004;
const ITEM_LAYER_GAP_M = 0.005;

export function clampItemDims(p: { sizeW: number; sizeD: number; sizeH: number }): {
  sizeW: number;
  sizeD: number;
  sizeH: number;
} {
  const maxW = Math.max(MIN_ITEM_DIM_M, PALLET_SLOT_X - GRID_PAD);
  const maxD = Math.max(MIN_ITEM_DIM_M, PALLET_DEPTH_M - GRID_PAD);
  return {
    sizeW: clamp(p.sizeW, MIN_ITEM_DIM_M, maxW),
    sizeD: clamp(p.sizeD, MIN_ITEM_DIM_M, maxD),
    sizeH: clamp(p.sizeH, MIN_ITEM_DIM_M, MAX_ITEM_H_M),
  };
}

function canFitItemUnderUpperBeam(
  pallet: Pallet,
  shelf: Shelf,
  existing: WarehouseItem[],
  slot: { layer: number; position: number },
  newItemHeight: number,
): boolean {
  if (pallet.shelfLevel >= shelf.beamTiers - 1) return true;

  const byLayer = new Map<number, number>();
  existing.forEach((i) => {
    byLayer.set(i.layer, Math.max(byLayer.get(i.layer) ?? 0, i.sizeH));
  });
  byLayer.set(slot.layer, Math.max(byLayer.get(slot.layer) ?? 0, newItemHeight));

  const sortedLayers = Array.from(byLayer.keys()).sort((a, b) => a - b);
  const stackedItemsHeight = sortedLayers.reduce((sum, layer, idx) => {
    const h = byLayer.get(layer) ?? 0;
    return sum + h + (idx < sortedLayers.length - 1 ? ITEM_LAYER_GAP_M : 0);
  }, 0);

  const maxAllowedHeight = shelf.levelHeight - SHELF_BEAM_H_M - PALLET_BEAM_GAP_M - PALLET_H;
  return stackedItemsHeight <= maxAllowedHeight + 1e-6;
}

/** Стартовый пресет: ячейка как при 4 коробках на слое */
export function getDefaultPendingItemDims(): { sizeW: number; sizeD: number; sizeH: number } {
  const { w, d } = getItemGridPos(0, 4, PALLET_SLOT_X, PALLET_DEPTH_M);
  return clampItemDims({ sizeW: w, sizeD: d, sizeH: ITEM_H });
}

/**
 * Проекция центра товара на пол (x, z в мировых координатах) — для маршрута на карте.
 * Дублирует раскладку из ShelfMesh.
 */
export function getItemWorldXZ(
  item: WarehouseItem,
  shelves: Shelf[],
  pallets: Pallet[],
  items: WarehouseItem[],
): [number, number] | null {
  const pallet = pallets.find((p) => p.id === item.palletId);
  const shelf = pallet ? shelves.find((s) => s.id === pallet.shelfId) : undefined;
  if (!pallet || !shelf) return null;

  const level = pallet.shelfLevel;

  const levelPallets = pallets
    .filter((p) => p.shelfId === shelf.id && p.shelfLevel === level)
    .sort((a, b) => a.position - b.position);
  const idx = levelPallets.findIndex((p) => p.id === pallet.id);
  if (idx < 0) return null;

  const firstSlotCenterX = -shelf.width / 2 + BEAM_SIDE_MARGIN_M + PALLET_SLOT_X / 2;
  const px = firstSlotCenterX + idx * PALLET_SLOT_X;

  const palletItems = items.filter((i) => i.palletId === pallet.id);
  const sortedLayers = [...new Set(palletItems.map((i) => i.layer))].sort((a, b) => a - b);
  const layerBottomY = new Map<number, number>();
  let deckTop = PALLET_H;
  for (const L of sortedLayers) {
    layerBottomY.set(L, deckTop);
    const heights = palletItems.filter((i) => i.layer === L).map((i) => i.sizeH);
    const maxH = heights.length > 0 ? Math.max(...heights) : MIN_ITEM_DIM_M;
    deckTop += maxH + 0.005;
  }
  const layerItems = palletItems.filter((i) => i.layer === item.layer).sort((a, b) => a.position - b.position);
  const gi = layerItems.findIndex((it) => it.id === item.id);
  if (gi < 0) return null;
  const { x: lx, z: lz } = getItemGridPos(gi, layerItems.length, PALLET_SLOT_X, PALLET_DEPTH_M);

  const localX = px + lx;
  const localZ = lz;

  const c = Math.cos(shelf.rotation);
  const s = Math.sin(shelf.rotation);
  const rotX = localX * c + localZ * s;
  const rotZ = -localX * s + localZ * c;

  return [shelf.position[0] + rotX, shelf.position[2] + rotZ];
}

export const useWarehouseStore = create<WarehouseState>((set) => ({
  shelves: [],
  pallets: [],
  items: [],
  layerAddTargetByPallet: {},
  selectedTool: 'shelf',
  cameraViewMode: 'overview',
  setCameraViewMode: (mode) => set({ cameraViewMode: mode }),
  selectedShelfId: null,
  selectedItemId: null,
  mobileInfoPanelOpen: false,
  addItemTargetPalletId: null,
  pendingItemDims: getDefaultPendingItemDims(),
  userLocationPickMode: false,
  navigationUserPosition: null,
  navigationTargetPosition: null,
  floorZones: [],
  selectedZoneKind: 'free',
  zoneDrawFirstCorner: null,
  gpsHome: null,
  gpsCurrent: null,

  setMobileInfoPanelOpen: (open) => set({ mobileInfoPanelOpen: open }),

  setGpsHome: (lat, lng) =>
    set({ gpsHome: lat !== null && lng !== null ? [lat, lng] : null }),

  setGpsCurrent: (lat, lng, accuracy) =>
    set({ gpsCurrent: { lat, lng, accuracy } }),

  openAddItemDialog: (palletId) =>
    set({ addItemTargetPalletId: palletId, selectedItemId: null }),

  closeAddItemDialog: () => set({ addItemTargetPalletId: null }),

  setPendingItemDims: (dims) =>
    set((state) => ({
      pendingItemDims: clampItemDims({ ...state.pendingItemDims, ...dims }),
    })),

  fitPendingDimsToLayerFootprint: (boxesOnLayer) =>
    set((state) => {
      const n = clamp(Math.floor(boxesOnLayer), 1, MAX_ITEMS_PER_LAYER);
      const { w, d } = getItemGridPos(0, n, PALLET_SLOT_X, PALLET_DEPTH_M);
      return {
        pendingItemDims: clampItemDims({
          ...state.pendingItemDims,
          sizeW: w,
          sizeD: d,
        }),
      };
    }),

  applyPendingItemTemplateFromItem: (itemId) =>
    set((state) => {
      const it = state.items.find((i) => i.id === itemId);
      if (!it) return state;
      return {
        pendingItemDims: clampItemDims({
          sizeW: it.sizeW,
          sizeD: it.sizeD,
          sizeH: it.sizeH,
        }),
      };
    }),

  resetPendingItemDims: () => set({ pendingItemDims: getDefaultPendingItemDims() }),

  addShelf: (position) =>
    set((state) => {
      // Блокируем дубли: в одной точке на полу может быть только один стеллаж.
      const existsAtPosition = state.shelves.some((s) => {
        const [sx, , sz] = s.position;
        return Math.abs(sx - position[0]) < 0.001 && Math.abs(sz - position[2]) < 0.001;
      });
      if (existsAtPosition) return state;

      return {
        shelves: [
          ...state.shelves,
          {
            id: genId(),
            name: `Стеллаж ${state.shelves.length + 1}`,
            position,
            rotation: 0,
            beamTiers: 4,
            levelHeight: 1.8,
            rackType: 'r1300',
            width: BEAM_LENGTH_M,
          },
        ],
      };
    }),

  removeShelf: (id) =>
    set((state) => {
      const palletIds = new Set(state.pallets.filter((p) => p.shelfId === id).map((p) => p.id));
      const layerAddTargetByPallet = { ...state.layerAddTargetByPallet };
      palletIds.forEach((pid) => {
        delete layerAddTargetByPallet[pid];
      });
      return {
        shelves: state.shelves.filter((s) => s.id !== id),
        pallets: state.pallets.filter((p) => p.shelfId !== id),
        items: state.items.filter((i) => !palletIds.has(i.palletId)),
        layerAddTargetByPallet,
        selectedShelfId: state.selectedShelfId === id ? null : state.selectedShelfId,
        selectedItemId: null,
      };
    }),

  setShelfBeamTiers: (id, beamTiers) =>
    set((state) => {
      const n = clamp(Math.floor(beamTiers), 1, 14);
      const palletIds = new Set(
        state.pallets.filter((p) => p.shelfId === id && p.shelfLevel >= n).map((p) => p.id),
      );
      return {
        shelves: state.shelves.map((s) => (s.id === id ? { ...s, beamTiers: n } : s)),
        pallets: state.pallets.filter((p) => !(p.shelfId === id && p.shelfLevel >= n)),
        items: state.items.filter((i) => !palletIds.has(i.palletId)),
        selectedItemId: null,
      };
    }),

  setShelfLevelHeight: (id, levelHeightM) =>
    set((state) => ({
      shelves: state.shelves.map((s) =>
        s.id === id ? { ...s, levelHeight: clamp(levelHeightM, 0.55, 3.5) } : s,
      ),
    })),

  setShelfRackType: (id, rackType) =>
    set((state) => ({
      shelves: state.shelves.map((s) => (s.id === id ? { ...s, rackType } : s)),
    })),

  addPallet: (shelfId, level) =>
    set((state) => {
      const shelf = state.shelves.find((s) => s.id === shelfId);
      if (!shelf || level < 0 || level >= shelf.beamTiers) return state;

      const onLevel = state.pallets.filter((p) => p.shelfId === shelfId && p.shelfLevel === level);
      if (onLevel.length >= MAX_PALLETS_PER_LEVEL) return state;
      return {
        pallets: [
          ...state.pallets,
          {
            id: genId(),
            name: `Палета ${state.pallets.length + 1}`,
            shelfId,
            shelfLevel: level,
            position: onLevel.length,
          },
        ],
      };
    }),

  removePallet: (id) =>
    set((state) => {
      const { [id]: _, ...restTargets } = state.layerAddTargetByPallet;
      return {
        pallets: state.pallets.filter((p) => p.id !== id),
        items: state.items.filter((i) => i.palletId !== id),
        layerAddTargetByPallet: restTargets,
        selectedItemId: null,
      };
    }),

  prepareNextLayerOnPallet: (palletId) =>
    set((state) => {
      const existing = state.items.filter((i) => i.palletId === palletId);
      const maxL = existing.length > 0 ? Math.max(...existing.map((i) => i.layer)) : -1;
      const nextL = maxL + 1;
      if (nextL >= MAX_LAYERS_PER_PALLET) return state;
      return {
        layerAddTargetByPallet: { ...state.layerAddTargetByPallet, [palletId]: nextL },
      };
    }),

  clearLayerAddTargetOnPallet: (palletId) =>
    set((state) => {
      const { [palletId]: _, ...rest } = state.layerAddTargetByPallet;
      return { layerAddTargetByPallet: rest };
    }),

  addItem: (palletId, name, color, description = '', dimsOverride) => {
    let newId: string | null = null;
    set((state) => {
      const pallet = state.pallets.find((p) => p.id === palletId);
      if (!pallet) return state;
      const shelf = state.shelves.find((s) => s.id === pallet.shelfId);
      if (!shelf) return state;

      const existing = state.items.filter((i) => i.palletId === palletId);
      const forced = state.layerAddTargetByPallet[palletId];
      let nextTargets = { ...state.layerAddTargetByPallet };

      let slot: { layer: number; position: number } | null = null;

      if (forced !== undefined) {
        if (forced >= 0 && forced < MAX_LAYERS_PER_PALLET) {
          const onForced = existing.filter((i) => i.layer === forced);
          if (onForced.length < MAX_ITEMS_PER_LAYER) {
            slot = { layer: forced, position: onForced.length };
          } else {
            const { [palletId]: __, ...rest } = nextTargets;
            nextTargets = rest;
            slot = findSlot(existing);
          }
        } else {
          const { [palletId]: __, ...rest } = nextTargets;
          nextTargets = rest;
          slot = findSlot(existing);
        }
      }

      if (!slot) {
        slot = findSlot(existing);
      }

      if (!slot) return state;

      const dims = clampItemDims({
        ...state.pendingItemDims,
        ...dimsOverride,
      });
      if (!canFitItemUnderUpperBeam(pallet, shelf, existing, slot, dims.sizeH)) {
        const { [palletId]: __, ...rest } = nextTargets;
        return { layerAddTargetByPallet: rest };
      }

      const id = genId();
      newId = id;

      return {
        layerAddTargetByPallet: nextTargets,
        items: [
          ...state.items,
          {
            id,
            name,
            description: description ?? '',
            color: color || ITEM_COLORS[state.items.length % ITEM_COLORS.length],
            sizeW: dims.sizeW,
            sizeD: dims.sizeD,
            sizeH: dims.sizeH,
            weightKg: 0,
            palletId,
            layer: slot.layer,
            position: slot.position,
          },
        ],
      };
    });
    return newId;
  },

  updateItemFields: (id, fields) =>
    set((state) => ({
      items: state.items.map((i) => {
        if (i.id !== id) return i;
        const merged = { ...i, ...fields };
        if (
          fields.sizeW !== undefined ||
          fields.sizeD !== undefined ||
          fields.sizeH !== undefined
        ) {
          const c = clampItemDims({
            sizeW: merged.sizeW,
            sizeD: merged.sizeD,
            sizeH: merged.sizeH,
          });
          return { ...merged, sizeW: c.sizeW, sizeD: c.sizeD, sizeH: c.sizeH };
        }
        if (fields.weightKg !== undefined) {
          const w = Number(merged.weightKg);
          return { ...merged, weightKg: Number.isFinite(w) ? Math.max(0, w) : 0 };
        }
        return merged;
      }),
    })),

  quickFillPallet: (palletId, count) =>
    set((state) => {
      const pallet = state.pallets.find((p) => p.id === palletId);
      if (!pallet) return state;
      const shelf = state.shelves.find((s) => s.id === pallet.shelfId);
      if (!shelf) return state;

      let current = state.items.filter((i) => i.palletId === palletId);
      const newItems: WarehouseItem[] = [];
      const dims = clampItemDims(state.pendingItemDims);

      for (let i = 0; i < count; i++) {
        const slot = findSlot(current);
        if (!slot) break;
        if (!canFitItemUnderUpperBeam(pallet, shelf, current, slot, dims.sizeH)) break;
        const item: WarehouseItem = {
          id: genId(),
          name: 'Товар',
          description: '',
          color: ITEM_COLORS[(state.items.length + newItems.length) % ITEM_COLORS.length],
          sizeW: dims.sizeW,
          sizeD: dims.sizeD,
          sizeH: dims.sizeH,
          weightKg: 0,
          palletId,
          layer: slot.layer,
          position: slot.position,
        };
        newItems.push(item);
        current = [...current, item];
      }

      if (newItems.length === 0) return state;
      return { items: [...state.items, ...newItems] };
    }),

  removeItem: (id) =>
    set((state) => ({
      items: state.items.filter((i) => i.id !== id),
      selectedItemId: state.selectedItemId === id ? null : state.selectedItemId,
    })),

  moveItemToPallet: (itemId, targetPalletId) => {
    let success = false;
    set((state) => {
      const item = state.items.find((i) => i.id === itemId);
      const targetPallet = state.pallets.find((p) => p.id === targetPalletId);
      if (!item || !targetPallet) return state;
      if (item.palletId === targetPalletId) {
        success = true;
        return state;
      }
      const existingOnTarget = state.items.filter(
        (i) => i.palletId === targetPalletId && i.id !== itemId,
      );
      const slot = findSlot(existingOnTarget);
      if (!slot) return state;
      const shelf = state.shelves.find((s) => s.id === targetPallet.shelfId);
      if (!shelf) return state;
      if (!canFitItemUnderUpperBeam(targetPallet, shelf, existingOnTarget, slot, item.sizeH)) {
        return state;
      }
      success = true;
      return {
        items: state.items.map((i) =>
          i.id === itemId
            ? { ...i, palletId: targetPalletId, layer: slot.layer, position: slot.position }
            : i,
        ),
      };
    });
    return success;
  },

  setTool: (tool) =>
    set({
      selectedTool: tool,
      selectedShelfId: null,
      selectedItemId: null,
      addItemTargetPalletId: null,
      userLocationPickMode: false,
      zoneDrawFirstCorner: null,
    }),

  setSelectedZoneKind: (k) => set({ selectedZoneKind: k }),

  addFloorZoneFromCorners: (a, b) =>
    set((state) => {
      const minX = Math.min(a[0], b[0]);
      const maxX = Math.max(a[0], b[0]);
      const minZ = Math.min(a[1], b[1]);
      const maxZ = Math.max(a[1], b[1]);
      if (maxX - minX < 0.35 || maxZ - minZ < 0.35) return { zoneDrawFirstCorner: null };
      return {
        floorZones: [
          ...state.floorZones,
          {
            id: genId(),
            kind: state.selectedZoneKind,
            minX,
            maxX,
            minZ,
            maxZ,
          },
        ],
        zoneDrawFirstCorner: null,
      };
    }),

  removeFloorZone: (id) =>
    set((state) => ({
      floorZones: state.floorZones.filter((z) => z.id !== id),
    })),

  setZoneDrawFirstCorner: (corner) => set({ zoneDrawFirstCorner: corner }),
  selectShelf: (id) => set({ selectedShelfId: id, selectedItemId: null }),
  selectItem: (id) => set({ selectedItemId: id }),

  setUserLocationPickMode: (v) => set({ userLocationPickMode: v }),

  setNavigationUserPosition: (pos) =>
    set({ navigationUserPosition: pos, userLocationPickMode: false }),

  setNavigationTargetFromItem: (itemId) =>
    set((state) => {
      if (!itemId) return { navigationTargetPosition: null };
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return { navigationTargetPosition: null };
      const xz = getItemWorldXZ(item, state.shelves, state.pallets, state.items);
      if (!xz) return { navigationTargetPosition: null };
      return { navigationTargetPosition: [xz[0], xz[1]] as [number, number] };
    }),

  clearNavigationRoute: () =>
    set({
      navigationUserPosition: null,
      navigationTargetPosition: null,
      userLocationPickMode: false,
    }),

  rotateShelf: (id) =>
    set((state) => ({
      shelves: state.shelves.map((s) => (s.id === id ? { ...s, rotation: s.rotation + Math.PI / 2 } : s)),
    })),

  applyServerSnapshot: (snap) => {
    setNextIdCounter(snap.nextId ?? 1);
    const pending =
      snap.pendingItemDims &&
      typeof snap.pendingItemDims.sizeW === 'number' &&
      typeof snap.pendingItemDims.sizeD === 'number' &&
      typeof snap.pendingItemDims.sizeH === 'number'
        ? clampItemDims(snap.pendingItemDims)
        : getDefaultPendingItemDims();
    const rawZones = snap.floorZones;
    const floorZones: FloorZone[] = Array.isArray(rawZones)
      ? rawZones
          .filter(
            (z: unknown): z is Record<string, unknown> =>
              !!z && typeof z === 'object' && typeof (z as { id?: unknown }).id === 'string',
          )
          .filter((z) => ['storage', 'packing', 'loading', 'free'].includes(String(z.kind)))
          .map((z) => ({
            id: String(z.id),
            kind: z.kind as FloorZoneKind,
            minX: Number(z.minX),
            maxX: Number(z.maxX),
            minZ: Number(z.minZ),
            maxZ: Number(z.maxZ),
          }))
          .filter((z) => [z.minX, z.maxX, z.minZ, z.maxZ].every((n) => Number.isFinite(n)))
      : [];

    set({
      shelves: Array.isArray(snap.shelves) ? snap.shelves : [],
      pallets: Array.isArray(snap.pallets) ? snap.pallets : [],
      items: Array.isArray(snap.items) ? snap.items : [],
      layerAddTargetByPallet:
        snap.layerAddTargetByPallet && typeof snap.layerAddTargetByPallet === 'object'
          ? snap.layerAddTargetByPallet
          : {},
      pendingItemDims: pending,
      floorZones,
      gpsHome: Array.isArray(snap.gpsHome) ? snap.gpsHome : null,
      selectedShelfId: null,
      selectedItemId: null,
      addItemTargetPalletId: null,
      mobileInfoPanelOpen: false,
      userLocationPickMode: false,
      navigationUserPosition: null,
      navigationTargetPosition: null,
      zoneDrawFirstCorner: null,
    });
  },

  resetWarehouse: () => {
    setNextIdCounter(1);
    set({
      shelves: [],
      pallets: [],
      items: [],
      layerAddTargetByPallet: {},
      pendingItemDims: getDefaultPendingItemDims(),
      selectedTool: 'select',
      cameraViewMode: 'overview',
      selectedShelfId: null,
      selectedItemId: null,
      addItemTargetPalletId: null,
      mobileInfoPanelOpen: false,
      userLocationPickMode: false,
      navigationUserPosition: null,
      navigationTargetPosition: null,
      gpsHome: null,
      gpsCurrent: null,
      floorZones: [],
      zoneDrawFirstCorner: null,
      selectedZoneKind: 'free',
    });
  },
}));

/** Данные товара из QR (JSON), чтобы показать карточку даже без записи в локальном складе */
export interface QrEmbeddedItem {
  id: string;
  name: string;
  description: string;
  widthMm: number;
  depthMm: number;
  heightMm: number;
  weightKg: number;
}

export type ParsedItemQr =
  | { kind: 'item'; id: string; embedded: QrEmbeddedItem }
  | { kind: 'draft' }
  | null;

function readQrNum(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v)) return v;
  if (typeof v === 'string' && v.trim() !== '') {
    const n = Number(v);
    if (Number.isFinite(n)) return n;
  }
  return 0;
}

function normalizeQrId(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'string') {
    const t = raw.trim();
    return t.length > 0 ? t : null;
  }
  if (typeof raw === 'number' && Number.isFinite(raw)) return `obj_${Math.floor(raw)}`;
  return null;
}

/** Убираем BOM, невидимые символы, нормализуем переводы строк */
function sanitizeQrScanInput(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .replace(/\u200B/g, '')
    .replace(/\r\n/g, '\n')
    .trim();
}

/**
 * QR-сканер на iOS/Android иногда декодирует UTF-8 кириллицу как Latin-1.
 * В результате в JS-строке появляются U+0000–U+001F внутри значений JSON —
 * JSON.parse падает (эти символы запрещены без \uXXXX-экранирования).
 * Безопасно заменяем: в нашем payload строки никогда не содержат управляющих символов.
 */
function stripJsonBreakingControlChars(s: string): string {
  let out = '';
  for (let i = 0; i < s.length; i++) {
    const code = s.charCodeAt(i);
    const isControl =
      (code >= 0x00 && code <= 0x08) ||
      code === 0x0b ||
      code === 0x0c ||
      (code >= 0x0e && code <= 0x1f) ||
      code === 0x7f;
    if (!isControl) out += s[i];
  }
  return out;
}

/** Последний fallback: вытащить id и другие поля регулярками, без JSON.parse */
function regexExtractSmartspaceItem(s: string): ParsedItemQr | null {
  const idMatch = s.match(/"id"\s*:\s*"([^"]+)"/);
  if (!idMatch) return null;
  const id = idMatch[1].trim();
  if (!id) return null;

  const str = (re: RegExp) => s.match(re)?.[1] ?? '';
  const num = (re: RegExp) => {
    const m = s.match(re);
    if (!m) return 0;
    const n = Number(m[1]);
    return Number.isFinite(n) ? n : 0;
  };

  return {
    kind: 'item',
    id,
    embedded: {
      id,
      name: str(/"name"\s*:\s*"([^"]*)"/) || 'Товар',
      description: str(/"description"\s*:\s*"([^"]*)"/),
      widthMm: num(/"widthMm"\s*:\s*([\d.]+)/),
      depthMm: num(/"depthMm"\s*:\s*([\d.]+)/),
      heightMm: num(/"heightMm"\s*:\s*([\d.]+)/),
      weightKg: num(/"weightKg"\s*:\s*([\d.]+)/),
    },
  };
}

function tryDecodeURIComponent(s: string): string {
  const t = s.trim();
  if (t.startsWith('{') || t.startsWith('[')) return s;
  if (!/%[0-9A-Fa-f]{2}/.test(t)) return s;
  try {
    return decodeURIComponent(t);
  } catch {
    return s;
  }
}

/** data:application/json;base64,... из некоторых генераторов QR */
function unwrapDataUriBase64Payload(s: string): string {
  const t = s.trim();
  const m = t.match(/^data:[^;]*;base64,([\s\S]+)$/i);
  if (!m) return s;
  try {
    const bin = atob(m[1].replace(/\s/g, ''));
    return bin.trim();
  } catch {
    return s;
  }
}

/** Вырезать первый сбалансированный JSON-объект из строки (сканер добавил префикс/суффикс) */
function extractBalancedJsonObject(s: string): string | null {
  const start = s.indexOf('{');
  if (start < 0) return null;
  let depth = 0;
  let inStr = false;
  let esc = false;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) {
        esc = false;
        continue;
      }
      if (c === '\\') {
        esc = true;
        continue;
      }
      if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') {
      inStr = true;
      continue;
    }
    if (c === '{') depth++;
    else if (c === '}') {
      depth--;
      if (depth === 0) return s.slice(start, i + 1);
    }
  }
  return null;
}

/** Попытка вытащить payload из URL (?data= / #) */
function unwrapPossibleUrlPayload(s: string): string {
  const t = s.trim();
  if (!/^https?:\/\//i.test(t) && !t.includes('://')) return s;
  try {
    const u = new URL(t);
    const fromParam =
      u.searchParams.get('data') ||
      u.searchParams.get('payload') ||
      u.searchParams.get('q') ||
      u.searchParams.get('json');
    if (fromParam) {
      try {
        return decodeURIComponent(fromParam);
      } catch {
        return fromParam;
      }
    }
    const hash = u.hash.replace(/^#/, '');
    if (hash.startsWith('{')) return hash;
  } catch {
    /* ignore */
  }
  return s;
}

function buildEmbeddedFromPayload(o: Record<string, unknown>, id: string): QrEmbeddedItem {
  const title =
    typeof o.name === 'string'
      ? o.name
      : typeof o.title === 'string'
        ? o.title
        : typeof o.label === 'string'
          ? o.label
          : 'Товар';
  return {
    id,
    name: title,
    description: typeof o.description === 'string' ? o.description : '',
    widthMm: Math.round(readQrNum(o.widthMm)),
    depthMm: Math.round(readQrNum(o.depthMm)),
    heightMm: Math.round(readQrNum(o.heightMm)),
    weightKg: readQrNum(o.weightKg),
  };
}

/** id в JSON из разных учётных систем (не только `id`) */
function pickRawIdFromRecord(rec: Record<string, unknown>): unknown {
  const keys = ['id', 'itemId', 'item_id', 'sku', 'article', 'code', 'externalId', 'guid'] as const;
  for (const k of keys) {
    const v = rec[k];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return rec.id;
}

function tryParseSmartspaceObject(o: unknown): ParsedItemQr | null {
  if (o && typeof o === 'object' && Array.isArray(o) && o.length === 1) {
    return tryParseSmartspaceObject(o[0]);
  }
  if (!o || typeof o !== 'object' || Array.isArray(o)) return null;
  const rec = o as Record<string, unknown>;
  if (rec.status === 'draft') return { kind: 'draft' };
  const idRaw = pickRawIdFromRecord(rec);
  if (idRaw === null) return { kind: 'draft' };
  const id = normalizeQrId(idRaw);
  if (!id) return null;
  const embedded = buildEmbeddedFromPayload(rec, id);
  return { kind: 'item', id, embedded };
}

/** Вытащить obj_N из URL (путь или query) */
function tryParseIdFromUrlString(s: string): ParsedItemQr | null {
  const t = s.trim();
  if (!t.includes('://') && !t.startsWith('//')) return null;
  try {
    const u = new URL(t.startsWith('//') ? `https:${t}` : t);
    const fromQuery =
      u.searchParams.get('id') ||
      u.searchParams.get('item') ||
      u.searchParams.get('itemId') ||
      u.searchParams.get('sku');
    if (fromQuery) {
      const id = normalizeQrId(fromQuery.trim());
      if (id) {
        return {
          kind: 'item',
          id,
          embedded: {
            id,
            name: 'Товар',
            description: '',
            widthMm: 0,
            depthMm: 0,
            heightMm: 0,
            weightKg: 0,
          },
        };
      }
    }
    const pathObj = u.pathname.match(/obj_(\d+)/i);
    if (pathObj) {
      const idStr = `obj_${pathObj[1]}`;
      return {
        kind: 'item',
        id: idStr,
        embedded: {
          id: idStr,
          name: 'Товар',
          description: '',
          widthMm: 0,
          depthMm: 0,
          heightMm: 0,
          weightKg: 0,
        },
      };
    }
  } catch {
    /* ignore */
  }
  return null;
}

/** Поиск obj_N в произвольной строке (хвост текста от сканера). Не трогаем JSON — иначе ловим id из полей. */
function tryParseObjIdInText(s: string): ParsedItemQr | null {
  if (s.includes('{')) return null;
  const m = s.match(/\bobj_(\d+)\b/i);
  if (!m) return null;
  const idStr = `obj_${m[1]}`;
  return {
    kind: 'item',
    id: idStr,
    embedded: {
      id: idStr,
      name: 'Товар',
      description: '',
      widthMm: 0,
      depthMm: 0,
      heightMm: 0,
      weightKg: 0,
    },
  };
}

/** Распознать id товара из отсканированной строки (JSON QR или «голый» id) */
export function parseItemQrPayload(raw: string): ParsedItemQr {
  let s = sanitizeQrScanInput(raw);
  if (!s) return null;
  s = unwrapDataUriBase64Payload(s);
  s = tryDecodeURIComponent(s);
  s = unwrapPossibleUrlPayload(s);

  const tryJson = (jsonStr: string): ParsedItemQr | null => {
    const t = jsonStr.trim();
    if (!t) return null;

    const attempts: string[] = [t];
    const cleaned = stripJsonBreakingControlChars(t);
    if (cleaned !== t) attempts.push(cleaned);

    for (const candidate of attempts) {
      try {
        const o = JSON.parse(candidate) as unknown;
        const parsed = tryParseSmartspaceObject(o);
        if (parsed) return parsed;
      } catch {
        /* try next */
      }
      let fixed = candidate;
      let prev = '';
      while (fixed !== prev) {
        prev = fixed;
        fixed = fixed.replace(/,\s*([}\]])/g, '$1');
      }
      if (fixed !== candidate) {
        try {
          const o = JSON.parse(fixed) as unknown;
          const parsed = tryParseSmartspaceObject(o);
          if (parsed) return parsed;
        } catch {
          /* next */
        }
      }
    }
    return null;
  };

  let result = tryJson(s);
  if (result) return result;

  try {
    const unwrapped = JSON.parse(s) as unknown;
    if (typeof unwrapped === 'string') {
      result = parseItemQrPayload(unwrapped);
      if (result) return result;
    }
  } catch {
    /* не JSON-строка */
  }

  const extracted = extractBalancedJsonObject(s);
  if (extracted) {
    result = tryJson(extracted);
    if (result) return result;
  }

  result = tryParseIdFromUrlString(s);
  if (result) return result;

  const bare = s.trim().match(/^obj_(\d+)$/i);
  if (bare) {
    const idStr = `obj_${bare[1]}`;
    return {
      kind: 'item',
      id: idStr,
      embedded: {
        id: idStr,
        name: 'Товар',
        description: '',
        widthMm: 0,
        depthMm: 0,
        heightMm: 0,
        weightKg: 0,
      },
    };
  }

  result = tryParseObjIdInText(s);
  if (result) return result;

  result = regexExtractSmartspaceItem(s);
  if (result) return result;

  return null;
}

/** Полезная нагрузка для QR (сканер / внешние системы) */
export function buildItemQrPayload(
  item: Pick<WarehouseItem, 'id' | 'name' | 'description' | 'sizeW' | 'sizeD' | 'sizeH' | 'weightKg'>,
): string {
  return JSON.stringify({
    v: 1,
    type: 'smartspace-item',
    id: item.id,
    name: item.name,
    description: item.description ?? '',
    widthMm: Math.round(item.sizeW * 1000),
    depthMm: Math.round(item.sizeD * 1000),
    heightMm: Math.round(item.sizeH * 1000),
    weightKg: Number(item.weightKg ?? 0),
  });
}

/** Предпросмотр QR до сохранения товара на палету */
export function buildDraftItemQrPayload(p: {
  name: string;
  description?: string;
  sizeW: number;
  sizeD: number;
  sizeH: number;
  weightKg?: number;
}): string {
  return JSON.stringify({
    v: 1,
    type: 'smartspace-item',
    status: 'draft',
    id: null,
    name: p.name.trim().length > 0 ? p.name.trim() : 'Товар',
    description: p.description ?? '',
    widthMm: Math.round(p.sizeW * 1000),
    depthMm: Math.round(p.sizeD * 1000),
    heightMm: Math.round(p.sizeH * 1000),
    weightKg: Number(p.weightKg ?? 0),
  });
}
