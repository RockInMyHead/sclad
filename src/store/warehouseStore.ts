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
export const SHELF_SLOT_STEP_M = 1;
/** Габарит 1200 мм перпендикулярно ряду (глубина стеллажа по проходу) */
export const PALLET_DEPTH_M = 1.2;
export const PALLET_H = 0.145;
export const MIN_PALLET_SIZE_M = 0.3;
export const MAX_PALLET_WIDTH_M = 12;
export const MAX_PALLET_DEPTH_M = 2.4;
export const MIN_PALLET_HEIGHT_M = 0.08;
export const MAX_PALLET_HEIGHT_M = 0.5;
export const DEFAULT_PALLET_DECK_COUNT = 3;
export const MIN_PALLET_DECK_COUNT = 1;
export const MAX_PALLET_DECK_COUNT = 8;

/** Legacy EUR для подписей; в ряду визуально используем PALLET_SLOT_X × PALLET_DEPTH_M */
export const PALLET_W = PALLET_SLOT_X;
export const PALLET_D = PALLET_DEPTH_M;

export const MIN_SHELF_LENGTH_M = 1.2;
export const MAX_SHELF_LENGTH_M = 12;
export const MIN_SHELF_DEPTH_M = 0.6;
export const MAX_SHELF_DEPTH_M = 2.4;
export const MIN_SHELF_TOTAL_HEIGHT_M = 0.8;
export const MAX_SHELF_TOTAL_HEIGHT_M = 12;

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
  shelfId: string | null;
  roomId?: string;
  floorIndex?: number;
  shelfLevel: number;
  position: number;
  groundPosition?: [number, number] | null;
  floorZoneId?: string | null;
  condition?: 'normal' | 'damaged';
  sizeW?: number;
  sizeD?: number;
  sizeH?: number;
  deckCount?: number;
  weightKg?: number;
  rotation?: number;
}

export function normalizePalletName(name: unknown, index: number) {
  const raw = typeof name === 'string' ? name.trim() : '';
  const palletPrefix = '\u041f\u0430\u043b\u0435\u0442\u0430';
  const fallbackNumber = raw.match(/(\d+)\s*$/)?.[1] ?? String(index + 1);
  if (!raw) return `${palletPrefix} ${fallbackNumber}`;
  if (raw.startsWith(palletPrefix)) return raw;
  if (
    raw.includes('�') ||
    raw.includes('?') ||
    (raw.includes('Р') && (raw.includes('°') || raw.includes('»') || raw.includes('џ') || raw.includes(' ')))
  ) {
    return `${palletPrefix} ${fallbackNumber}`;
  }
  return raw;
}

export interface Box {
  id: string;
  name: string;
  shelfId: string | null;
  roomId?: string;
  floorIndex?: number;
  shelfLevel: number;
  position: number;
  groundPosition?: [number, number] | null;
  sizeW: number;
  sizeD: number;
  sizeH: number;
  color: string;
  condition?: 'normal' | 'damaged';
  rotation?: number;
  /** Если коробка стоит на палете */
  parentPalletId: string | null;
}

export type WarehouseItemKind = 'product' | 'coil';

export interface WarehouseItem {
  id: string;
  name: string;
  description: string;
  color: string;
  kind?: WarehouseItemKind;
  coilStackId?: string | null;
  /** Габариты в метрах */
  sizeW: number;
  sizeD: number;
  sizeH: number;
  weightKg: number;
  /** Может лежать на палете, в коробке, прямо на стеллаже или на полу */
  palletId: string | null;
  boxId: string | null;
  shelfId?: string | null;
  shelfLevel?: number;
  shelfSlot?: number;
  roomId?: string;
  floorIndex?: number;
  groundPosition?: [number, number] | null;
  floorZoneId?: string | null;
  layer: number;
  position: number;
  rotation?: number;
  quantity?: number;
  createdAt?: string;
}

export interface Shelf {
  id: string;
  name: string;
  roomId?: string;
  floorIndex?: number;
  position: [number, number, number];
  rotation: number;
  /** Сколько горизонтальных ярусов (балок), на которые можно ставить палеты — индексы 0 … beamTiers-1 */
  beamTiers: number;
  /** Высота между ярусами, м */
  levelHeight: number;
  /** Индивидуальная высота каждого яруса, м. Если нет - используется levelHeight. */
  levelHeights?: number[];
  /** Индивидуальная грузоподъёмность каждого яруса, кг. Если нет - используется rackType. */
  levelLoadLimitsKg?: number[];
  rackType: RackType;
  /** Длина стеллажа/балки по оси ряда палет, м */
  width: number;
  /** Глубина стеллажа по проходу, м */
  depth: number;
}

/** Зона пола (прямоугольник в плоскости XZ), м */
export type FloorZoneKind = 'storage' | 'packing' | 'loading' | 'free';

export interface FloorZone {
  id: string;
  name?: string;
  kind: FloorZoneKind;
  roomId?: string;
  floorIndex?: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export type WarehouseObjectType = 'item' | 'box' | 'pallet' | 'shelf' | 'shelfLevel' | 'zone' | 'sceneObject';
export type RotatableWarehouseObjectType = Exclude<WarehouseObjectType, 'zone' | 'shelfLevel'>;

export interface WarehouseFloorPlan {
  width: number;
  depth: number;
  centerX: number;
  centerZ: number;
}

export type WarehouseSceneObjectKind =
  | 'wall'
  | 'curb'
  | 'stairs'
  | 'tree'
  | 'entrance'
  | 'exit'
  | 'gate'
  | 'door'
  | 'window'
  | 'column'
  | 'fence'
  | 'barrier'
  | 'ramp'
  | 'elevator'
  | 'office'
  | 'checkpoint'
  | 'fire_extinguisher'
  | 'charging_station'
  | 'sign';

export interface WarehouseRoom {
  id: string;
  name: string;
  floors: number;
}

export interface WarehouseSceneObject {
  id: string;
  kind: WarehouseSceneObjectKind;
  name: string;
  roomId: string;
  floorIndex: number;
  position: [number, number, number];
  rotation: number;
  scale: [number, number, number];
}

export const SCENE_OBJECT_LABELS: Record<WarehouseSceneObjectKind, string> = {
  wall: 'Стена',
  curb: 'Бордюр',
  stairs: 'Лестница',
  tree: 'Дерево',
  entrance: 'Вход',
  exit: 'Выход',
  gate: 'Ворота',
  door: 'Дверь',
  window: 'Окно',
  column: 'Колонна',
  fence: 'Ограждение',
  barrier: 'Шлагбаум',
  ramp: 'Пандус',
  elevator: 'Лифт',
  office: 'Офис',
  checkpoint: 'КПП',
  fire_extinguisher: 'Огнетушитель',
  charging_station: 'Зарядка',
  sign: 'Знак',
};

export const SCENE_OBJECT_KINDS: WarehouseSceneObjectKind[] = [
  'wall',
  'curb',
  'stairs',
  'tree',
  'entrance',
  'exit',
  'gate',
  'door',
  'window',
  'column',
  'fence',
  'barrier',
  'ramp',
  'elevator',
  'office',
  'checkpoint',
  'fire_extinguisher',
  'charging_station',
  'sign',
];

export const FLOOR_ZONE_LABELS: Record<FloorZoneKind, string> = {
  storage: 'Хранение',
  packing: 'Сборка',
  loading: 'Отгрузка',
  free: 'Проход',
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
  boxes: Box[];
  items: WarehouseItem[];
  layerAddTargetByPallet: Record<string, number>;
  nextId: number;
  pendingItemDims?: { sizeW: number; sizeD: number; sizeH: number } | null;
  floorZones?: FloorZone[];
  floorPlan?: WarehouseFloorPlan | null;
  rooms?: WarehouseRoom[];
  activeRoomId?: string | null;
  activeFloorIndex?: number | null;
  sceneObjects?: WarehouseSceneObject[];
  gpsHome?: [number, number] | null;
}

type Tool = 'select' | 'move' | 'rotate' | 'shelf' | 'pallet' | 'box' | 'item' | 'coil' | 'delete' | 'zone' | 'sceneObject';

/** Обзор: фиксированный ракурс на весь склад. Свободный: OrbitControls (вращение, зум). */
export type CameraViewMode = 'overview' | 'free';

interface WarehouseState {
  shelves: Shelf[];
  pallets: Pallet[];
  boxes: Box[];
  items: WarehouseItem[];
  /** Следующие добавления на палету/коробку идут на указанный слой */
  layerAddTargetByPallet: Record<string, number>;
  selectedTool: Tool;
  /** Режим камеры 3D: обзор целиком или свободная навигация */
  cameraViewMode: CameraViewMode;
  setCameraViewMode: (mode: CameraViewMode) => void;
  objectRotationDragging: boolean;
  setObjectRotationDragging: (dragging: boolean) => void;
  selectedShelfId: string | null;
  selectedItemId: string | null;
  selectedObjectType: WarehouseObjectType | null;
  itemInfoOpen: boolean;
  highlightedItemId: string | null;
  highlightedObjectType: WarehouseObjectType | null;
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
  updateShelfFields: (id: string, fields: Partial<Pick<Shelf, 'name'>>) => void;
  removeShelf: (id: string) => void;
  setShelfBeamTiers: (id: string, beamTiers: number) => void;
  setShelfLevelHeight: (id: string, levelHeightM: number) => void;
  setShelfTierHeight: (id: string, tierIndex: number, levelHeightM: number) => void;
  setShelfTierLoadLimit: (id: string, tierIndex: number, loadKg: number) => void;
  setShelfWidth: (id: string, widthM: number) => void;
  setShelfDepth: (id: string, depthM: number) => void;
  setShelfTotalHeight: (id: string, totalHeightM: number) => void;
  setShelfRackType: (id: string, rackType: RackType) => void;
  addPallet: (shelfId: string, level: number) => void;
  addGroundPallet: (position: [number, number]) => string | null;
  updatePalletFields: (id: string, fields: Partial<Pick<Pallet, 'name' | 'weightKg' | 'deckCount'>>) => void;
  removePallet: (id: string) => void;
  setPalletSize: (id: string, dims: Partial<Pick<Pallet, 'sizeW' | 'sizeD' | 'sizeH'>>) => void;
  setPalletCondition: (id: string, condition: 'normal' | 'damaged') => void;
  setBoxCondition: (id: string, condition: 'normal' | 'damaged') => void;
  updateBoxFields: (
    id: string,
    fields: Partial<Pick<Box, 'name' | 'sizeW' | 'sizeD' | 'sizeH' | 'color'>>,
  ) => void;
  addBox: (shelfId: string, level: number, parentPalletId?: string) => void;
  addGroundBox: (position: [number, number]) => string | null;
  addGroundItem: (position: [number, number], kind?: WarehouseItemKind) => string | null;
  convertTechnicalGroundBoxToItem: (boxId: string) => string | null;
  removeBox: (id: string) => void;
  addItem: (
    targetId: string, // palletId OR boxId
    name: string,
    color: string,
    description?: string,
    dimsOverride?: Partial<Pick<WarehouseItem, 'sizeW' | 'sizeD' | 'sizeH'>>,
    isBox?: boolean,
    weightKg?: number,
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
  moveItemToPallet: (itemId: string, targetPalletId: string) => boolean;
  moveItemToBox: (itemId: string, targetBoxId: string) => boolean;
  moveItemToShelf: (itemId: string, targetShelfId: string, targetShelfLevel?: number) => boolean;
  moveBoxToShelf: (boxId: string, targetShelfId: string, targetShelfLevel?: number) => boolean;
  movePalletToShelf: (palletId: string, targetShelfId: string, targetShelfLevel?: number) => boolean;
  moveItemToFloorZone: (itemId: string, targetZoneId: string) => boolean;
  movePalletToFloorZone: (palletId: string, targetZoneId: string) => boolean;
  moveSelectedObjectToPosition: (position: [number, number]) => 'ok' | 'no-selection' | 'not-ground' | 'not-storage-zone';
  moveSelectedObjectToShelfSlot: (
    targetShelfId: string,
    level: number,
    shelfSlot: number,
  ) => 'ok' | 'no-selection' | 'not-supported' | 'not-found' | 'occupied' | 'no-space' | 'too-tall';
  setTool: (tool: Tool) => void;
  selectShelf: (id: string | null) => void;
  selectItem: (id: string | null, type?: WarehouseObjectType, openInfo?: boolean) => void;
  highlightItem: (id: string | null, type?: WarehouseObjectType) => void;
  rotateShelf: (id: string) => void;
  rotateObject: (id: string, type: RotatableWarehouseObjectType) => void;
  setObjectRotation: (id: string, type: RotatableWarehouseObjectType, rotation: number, saveUndo?: boolean) => void;
  /** Режим: следующий клик по полу задаёт позицию «где я» для маршрута */
  userLocationPickMode: boolean;
  setUserLocationPickMode: (v: boolean) => void;
  /** Позиция на полу (x, z), м — откуда строить маршрут */
  navigationUserPosition: [number, number] | null;
  /** Проекция товара на пол (x, z) */
  navigationTargetPosition: [number, number] | null;
  setNavigationUserPosition: (pos: [number, number] | null) => void;
  setNavigationTargetFromItem: (itemId: string | null, type?: WarehouseObjectType) => void;
  clearNavigationRoute: () => void;
  /** GPS: Привязка центра склада [0,0] к реальным координатам [lat, lng] */
  gpsHome: [number, number] | null;
  setGpsHome: (lat: number, lng: number | null) => void;
  /** Текущие сырые координаты GPS */
  gpsCurrent: { lat: number; lng: number; accuracy: number } | null;
  setGpsCurrent: (lat: number, lng: number, accuracy: number) => void;
  floorZones: FloorZone[];
  floorPlan: WarehouseFloorPlan;
  rooms: WarehouseRoom[];
  activeRoomId: string;
  activeFloorIndex: number;
  sceneObjects: WarehouseSceneObject[];
  selectedSceneObjectKind: WarehouseSceneObjectKind;
  setSelectedSceneObjectKind: (kind: WarehouseSceneObjectKind) => void;
  addWarehouseRoom: () => void;
  updateWarehouseRoom: (id: string, fields: Partial<Pick<WarehouseRoom, 'name' | 'floors'>>) => void;
  setActiveWarehouseRoom: (id: string) => void;
  setActiveFloorIndex: (floorIndex: number) => void;
  addSceneObject: (position: [number, number]) => string | null;
  removeSceneObject: (id: string) => void;
  expandFloor: (direction: 'left' | 'right' | 'top' | 'bottom') => void;
  selectedZoneKind: FloorZoneKind;
  setSelectedZoneKind: (k: FloorZoneKind) => void;
  zoneDrawFirstCorner: [number, number] | null;
  zoneDrawCurrentPoint: [number, number] | null;
  setZoneDrawFirstCorner: (corner: [number, number] | null) => void;
  setZoneDrawCurrentPoint: (point: [number, number] | null) => void;
  addFloorZoneFromCorners: (a: [number, number], b: [number, number]) => void;
  updateFloorZoneFields: (id: string, fields: Partial<Pick<FloorZone, 'name' | 'kind'>>) => void;
  removeFloorZone: (id: string) => void;
  undoLastChange: () => boolean;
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
  boxes: Box[];
  items: WarehouseItem[];
  layerAddTargetByPallet: Record<string, number>;
  pendingItemDims: { sizeW: number; sizeD: number; sizeH: number };
  floorZones: FloorZone[];
  floorPlan: WarehouseFloorPlan;
  rooms: WarehouseRoom[];
  activeRoomId: string;
  activeFloorIndex: number;
  sceneObjects: WarehouseSceneObject[];
  gpsHome: [number, number] | null;
}): WarehouseSnapshot {
  return {
    shelves: state.shelves,
    pallets: state.pallets,
    boxes: state.boxes,
    items: state.items,
    layerAddTargetByPallet: state.layerAddTargetByPallet,
    nextId: getNextIdCounterForPersistence(),
    pendingItemDims: state.pendingItemDims,
    floorZones: state.floorZones,
    floorPlan: state.floorPlan,
    rooms: state.rooms,
    activeRoomId: state.activeRoomId,
    activeFloorIndex: state.activeFloorIndex,
    sceneObjects: state.sceneObjects,
    gpsHome: state.gpsHome,
  };
}

const UNDO_STACK_LIMIT = 20;
const undoStack: WarehouseSnapshot[] = [];

function cloneSnapshot(snapshot: WarehouseSnapshot): WarehouseSnapshot {
  return JSON.parse(JSON.stringify(snapshot)) as WarehouseSnapshot;
}

function pushWarehouseUndoSnapshot(state: WarehouseState): void {
  undoStack.push(
    cloneSnapshot(
      buildWarehouseSnapshotFromState({
        shelves: state.shelves,
        pallets: state.pallets,
        boxes: state.boxes,
        items: state.items,
        layerAddTargetByPallet: state.layerAddTargetByPallet,
        pendingItemDims: state.pendingItemDims,
        floorZones: state.floorZones,
        floorPlan: state.floorPlan,
        rooms: state.rooms,
        activeRoomId: state.activeRoomId,
        activeFloorIndex: state.activeFloorIndex,
        sceneObjects: state.sceneObjects,
        gpsHome: state.gpsHome,
      }),
    ),
  );
  if (undoStack.length > UNDO_STACK_LIMIT) undoStack.shift();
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
const ONE_C_ID_PLACEHOLDER_RE = /^ID\s+из\s+1[СC]$/iu;
export const DEFAULT_FLOOR_PLAN: WarehouseFloorPlan = { width: 40, depth: 40, centerX: 0, centerZ: 0 };
const DEFAULT_ROOM: WarehouseRoom = { id: 'room_main', name: 'Основное помещение', floors: 1 };
const FLOOR_EXPAND_STEP_M = 10;
const scopePatch = (state: Pick<WarehouseState, 'activeRoomId' | 'activeFloorIndex'>) => ({
  roomId: state.activeRoomId || DEFAULT_ROOM.id,
  floorIndex: Math.max(0, Math.floor(Number(state.activeFloorIndex) || 0)),
});
const MIN_FLOOR_SIZE_M = 20;
const MAX_FLOOR_SIZE_M = 160;
export const DEFAULT_COIL_OUTER_DIAMETER_M = 0.9;
export const DEFAULT_COIL_LENGTH_M = 1.2;

function normalizeFloorPlan(raw: unknown): WarehouseFloorPlan {
  const plan = raw && typeof raw === 'object' ? (raw as Partial<WarehouseFloorPlan>) : {};
  return {
    width: clamp(Number(plan.width) || DEFAULT_FLOOR_PLAN.width, MIN_FLOOR_SIZE_M, MAX_FLOOR_SIZE_M),
    depth: clamp(Number(plan.depth) || DEFAULT_FLOOR_PLAN.depth, MIN_FLOOR_SIZE_M, MAX_FLOOR_SIZE_M),
    centerX: Number.isFinite(Number(plan.centerX)) ? Number(plan.centerX) : DEFAULT_FLOOR_PLAN.centerX,
    centerZ: Number.isFinite(Number(plan.centerZ)) ? Number(plan.centerZ) : DEFAULT_FLOOR_PLAN.centerZ,
  };
}

// --- Layout helpers (used by mesh + размеры пресета) ---

export function getShelfSlotColumnCount(shelf: Pick<Shelf, 'width'>): number {
  return Math.max(1, Math.floor(Math.max(0, Number(shelf.width) || 0) / SHELF_SLOT_STEP_M));
}

export function getShelfSlotRowCount(shelf: Pick<Shelf, 'depth'>): number {
  return Math.max(1, Math.floor(Math.max(0, Number(shelf.depth) || 0) / SHELF_SLOT_STEP_M));
}

export function getShelfSlotCount(shelf: Pick<Shelf, 'width'> & Partial<Pick<Shelf, 'depth'>>): number {
  const columns = getShelfSlotColumnCount(shelf);
  const rows = shelf.depth === undefined ? 1 : getShelfSlotRowCount(shelf as Pick<Shelf, 'depth'>);
  return columns * rows;
}

export function getShelfSlotGridPosition(
  shelf: Pick<Shelf, 'width'> & Pick<Shelf, 'depth'>,
  slotIndex: number,
): { column: number; row: number; columns: number; rows: number } {
  const columns = getShelfSlotColumnCount(shelf);
  const rows = getShelfSlotRowCount(shelf);
  const normalized = Math.max(0, Math.min(columns * rows - 1, Math.floor(Number(slotIndex) || 0)));
  return {
    column: normalized % columns,
    row: Math.floor(normalized / columns),
    columns,
    rows,
  };
}

export function getShelfPalletSlotX(shelf: Pick<Shelf, 'width'> & Partial<Pick<Shelf, 'depth'>>, slotIndex: number): number {
  const columns = getShelfSlotColumnCount(shelf);
  const column = shelf.depth === undefined
    ? Math.max(0, Math.min(columns - 1, Math.floor(Number(slotIndex) || 0)))
    : getShelfSlotGridPosition(shelf as Pick<Shelf, 'width' | 'depth'>, slotIndex).column;
  const usable = Math.max(SHELF_SLOT_STEP_M, Number(shelf.width) || SHELF_SLOT_STEP_M);
  const slotW = usable / columns;
  return -usable / 2 + slotW * column + slotW / 2;
}

export function getShelfPalletSlotZ(shelf: Pick<Shelf, 'width' | 'depth'>, slotIndex: number): number {
  const { row, rows } = getShelfSlotGridPosition(shelf, slotIndex);
  const usable = Math.max(SHELF_SLOT_STEP_M, Number(shelf.depth) || SHELF_SLOT_STEP_M);
  const slotD = usable / rows;
  return -usable / 2 + slotD * row + slotD / 2;
}

export function buildShelfItemTargetId(shelfId: string, level: number, slot: number): string {
  return `shelf:${encodeURIComponent(shelfId)}:${Math.max(0, Math.floor(Number(level) || 0))}:${Math.max(0, Math.floor(Number(slot) || 0))}`;
}

export function parseShelfItemTargetId(targetId: string): { shelfId: string; level: number; slot: number } | null {
  const match = /^shelf:([^:]+):(\d+):(\d+)$/.exec(String(targetId || ''));
  if (!match) return null;
  return {
    shelfId: decodeURIComponent(match[1]),
    level: Math.max(0, Math.floor(Number(match[2]) || 0)),
    slot: Math.max(0, Math.floor(Number(match[3]) || 0)),
  };
}

export function getShelfPalletSlotWidth(shelf: Pick<Shelf, 'width'>): number {
  const slotCount = getShelfSlotColumnCount(shelf);
  const usable = Math.max(SHELF_SLOT_STEP_M, Number(shelf.width) || SHELF_SLOT_STEP_M);
  return usable / slotCount;
}

export function getShelfPalletSlotDepth(shelf: Pick<Shelf, 'depth'>): number {
  const slotCount = getShelfSlotRowCount(shelf);
  const usable = Math.max(SHELF_SLOT_STEP_M, Number(shelf.depth) || SHELF_SLOT_STEP_M);
  return usable / slotCount;
}

export function getPalletRenderSize(
  pallet: Pick<Pallet, 'sizeW' | 'sizeD' | 'sizeH'> | null | undefined,
  shelf?: Pick<Shelf, 'depth'>,
  slotWidth = PALLET_SLOT_X,
) {
  const shelfDepth = shelf ? getShelfPalletSlotDepth(shelf) : PALLET_DEPTH_M;
  return {
    sizeW: clamp(Number(pallet?.sizeW) || slotWidth, MIN_PALLET_SIZE_M, MAX_PALLET_WIDTH_M),
    sizeD: clamp(Number(pallet?.sizeD) || PALLET_DEPTH_M, MIN_PALLET_SIZE_M, Math.min(MAX_PALLET_DEPTH_M, shelfDepth * 0.94)),
    sizeH: clamp(Number(pallet?.sizeH) || PALLET_H, MIN_PALLET_HEIGHT_M, MAX_PALLET_HEIGHT_M),
  };
}

export function normalizeShelfLevelHeights(shelf: Pick<Shelf, 'beamTiers' | 'levelHeight' | 'levelHeights'>): number[] {
  const tiers = clamp(Math.floor(Number(shelf.beamTiers) || 1), 1, 14);
  const fallback = clamp(Number(shelf.levelHeight) || 1.8, 0.55, 3.5);
  return Array.from({ length: tiers }, (_, index) => clamp(Number(shelf.levelHeights?.[index]) || fallback, 0.55, 3.5));
}

export function normalizeShelfLevelLoads(shelf: Pick<Shelf, 'beamTiers' | 'rackType' | 'levelLoadLimitsKg'>): number[] {
  const tiers = clamp(Math.floor(Number(shelf.beamTiers) || 1), 1, 14);
  const fallback = RACK_SPECS[shelf.rackType]?.maxLoadKg ?? RACK_SPECS.r1300.maxLoadKg;
  return Array.from({ length: tiers }, (_, index) =>
    clamp(Math.round(Number(shelf.levelLoadLimitsKg?.[index]) || fallback), 100, 10000),
  );
}

export function getShelfLevelLoadLimitKg(
  shelf: Pick<Shelf, 'beamTiers' | 'rackType' | 'levelLoadLimitsKg'>,
  level: number,
): number {
  const loads = normalizeShelfLevelLoads(shelf);
  return loads[Math.max(0, Math.min(Math.floor(level), loads.length - 1))] ?? RACK_SPECS[shelf.rackType]?.maxLoadKg ?? 1300;
}

export function getShelfLevelHeight(shelf: Pick<Shelf, 'beamTiers' | 'levelHeight' | 'levelHeights'>, level: number): number {
  const heights = normalizeShelfLevelHeights(shelf);
  return heights[Math.max(0, Math.min(Math.floor(level), heights.length - 1))] ?? clamp(Number(shelf.levelHeight) || 1.8, 0.55, 3.5);
}

export function getShelfLevelY(shelf: Pick<Shelf, 'beamTiers' | 'levelHeight' | 'levelHeights'>, level: number): number {
  const heights = normalizeShelfLevelHeights(shelf);
  const n = Math.max(0, Math.min(Math.floor(level), heights.length - 1));
  return heights.slice(0, n).reduce((sum, h) => sum + h, 0);
}

export function getShelfTotalHeight(shelf: Pick<Shelf, 'beamTiers' | 'levelHeight' | 'levelHeights'>): number {
  return normalizeShelfLevelHeights(shelf).reduce((sum, h) => sum + h, 0);
}

function normalizeStackName(value: string): string {
  return String(value || '').trim().replace(/\s+/g, ' ').toLowerCase();
}

function isItemInsideFloorZone(
  item: WarehouseItem,
  zone: FloorZone,
  shelves: Shelf[],
  activeRoomId: string,
  activeFloorIndex: number,
): boolean {
  if (item.shelfId) {
    const shelf = shelves.find((s) => s.id === item.shelfId);
    return Boolean(
      shelf &&
        (shelf.roomId ?? activeRoomId) === (zone.roomId ?? activeRoomId) &&
        (shelf.floorIndex ?? activeFloorIndex) === (zone.floorIndex ?? activeFloorIndex) &&
        shelf.position[0] >= zone.minX &&
        shelf.position[0] <= zone.maxX &&
        shelf.position[2] >= zone.minZ &&
        shelf.position[2] <= zone.maxZ,
    );
  }

  if (item.groundPosition) {
    return (
      (item.roomId ?? activeRoomId) === (zone.roomId ?? activeRoomId) &&
      (item.floorIndex ?? activeFloorIndex) === (zone.floorIndex ?? activeFloorIndex) &&
      item.groundPosition[0] >= zone.minX &&
      item.groundPosition[0] <= zone.maxX &&
      item.groundPosition[1] >= zone.minZ &&
      item.groundPosition[1] <= zone.maxZ
    );
  }

  return false;
}

function isItemOnFloorInsideZone(
  item: WarehouseItem,
  zone: FloorZone,
  activeRoomId: string,
  activeFloorIndex: number,
): boolean {
  return Boolean(
    !item.palletId &&
      !item.boxId &&
      !item.shelfId &&
      item.groundPosition &&
      (item.roomId ?? activeRoomId) === (zone.roomId ?? activeRoomId) &&
      (item.floorIndex ?? activeFloorIndex) === (zone.floorIndex ?? activeFloorIndex) &&
      item.groundPosition[0] >= zone.minX &&
      item.groundPosition[0] <= zone.maxX &&
      item.groundPosition[1] >= zone.minZ &&
      item.groundPosition[1] <= zone.maxZ,
  );
}

function nextFloorPositionInZone(
  zone: FloorZone,
  occupiedCount: number,
): [number, number] {
  const colCount = Math.max(1, Math.ceil(Math.sqrt(occupiedCount + 1)));
  const cellW = Math.max(0.35, Math.min(1, (zone.maxX - zone.minX) / Math.max(1, colCount + 1)));
  const cellD = Math.max(0.35, Math.min(1, (zone.maxZ - zone.minZ) / Math.max(1, colCount + 1)));
  const col = occupiedCount % colCount;
  const row = Math.floor(occupiedCount / colCount);
  return [
    Math.min(zone.maxX - 0.15, zone.minX + cellW * (col + 1)),
    Math.min(zone.maxZ - 0.15, zone.minZ + cellD * (row + 1)),
  ];
}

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

function getDefaultCoilDims(): { sizeW: number; sizeD: number; sizeH: number } {
  return clampCoilDims({
    sizeW: DEFAULT_COIL_OUTER_DIAMETER_M,
    sizeD: DEFAULT_COIL_LENGTH_M,
    sizeH: DEFAULT_COIL_OUTER_DIAMETER_M,
  });
}

function clampCoilDims(p: { sizeW: number; sizeD: number; sizeH: number }): {
  sizeW: number;
  sizeD: number;
  sizeH: number;
} {
  return {
    sizeW: clamp(p.sizeW, 0.25, 4),
    sizeD: clamp(p.sizeD, 0.2, 5),
    sizeH: clamp(p.sizeH, 0.25, 4),
  };
}

function getStorageZoneAtPosition(
  zones: FloorZone[],
  position: [number, number],
): FloorZone | null {
  const [x, z] = position;
  return (
    zones.find(
      (zone) =>
        zone.kind === 'storage' &&
        x >= zone.minX &&
        x <= zone.maxX &&
        z >= zone.minZ &&
        z <= zone.maxZ,
    ) ?? null
  );
}

function getNextCoilStackSlot(existing: WarehouseItem[]): { layer: number; position: number } {
  const rowCounts = new Map<number, number>();
  existing.forEach((item) => {
    rowCounts.set(item.layer, Math.max(rowCounts.get(item.layer) ?? 0, item.position + 1));
  });

  for (let layer = 1; layer < MAX_LAYERS_PER_PALLET; layer++) {
    const below = rowCounts.get(layer - 1) ?? 0;
    if (below < 2) break;
    const current = rowCounts.get(layer) ?? 0;
    const capacity = below - 1;
    if (current < capacity) return { layer, position: current };
  }

  return { layer: 0, position: rowCounts.get(0) ?? 0 };
}

function layoutCoilStack(items: WarehouseItem[], stackId: string): WarehouseItem[] {
  const stackItems = items
    .filter((item) => item.kind === 'coil' && item.coilStackId === stackId)
    .sort((a, b) => a.layer - b.layer || a.position - b.position || a.id.localeCompare(b.id));
  if (stackItems.length === 0) return items;

  const bottom = stackItems.filter((item) => item.layer === 0 && item.groundPosition);
  const anchor: [number, number] =
    bottom.length > 0
      ? [
          bottom.reduce((sum, item) => sum + (item.groundPosition?.[0] ?? 0), 0) / bottom.length,
          bottom.reduce((sum, item) => sum + (item.groundPosition?.[1] ?? 0), 0) / bottom.length,
        ]
      : stackItems[0].groundPosition ?? [0, 0];
  const maxDiameter = Math.max(
    DEFAULT_COIL_OUTER_DIAMETER_M,
    ...stackItems.map((item) => Math.max(item.sizeW, item.sizeH)),
  );
  const spacing = maxDiameter * 0.94;
  const countsByLayer = new Map<number, number>();
  stackItems.forEach((item) => {
    countsByLayer.set(item.layer, (countsByLayer.get(item.layer) ?? 0) + 1);
  });

  const bottomCount = countsByLayer.get(0) ?? 1;
  const offsets = new Map<string, [number, number]>();
  stackItems.forEach((item) => {
    const xOffset = (item.position - (bottomCount - 1) / 2 + item.layer * 0.5) * spacing;
    offsets.set(item.id, [anchor[0] + xOffset, anchor[1]]);
  });

  return items.map((item) => {
    const pos = offsets.get(item.id);
    return pos ? { ...item, groundPosition: pos } : item;
  });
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

  const palletHeight = getPalletRenderSize(pallet, shelf, getShelfPalletSlotWidth(shelf)).sizeH;
  const maxAllowedHeight = getShelfLevelHeight(shelf, pallet.shelfLevel) - SHELF_BEAM_H_M - PALLET_BEAM_GAP_M - palletHeight;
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
  if (!item.palletId && !item.boxId && item.groundPosition) return item.groundPosition;

  if (!item.palletId && !item.boxId && item.shelfId) {
    const shelf = shelves.find((s) => s.id === item.shelfId);
    if (!shelf) return null;
    const localX = getShelfPalletSlotX(shelf, item.shelfSlot ?? 0);
    const localZ = getShelfPalletSlotZ(shelf, item.shelfSlot ?? 0);
    const c = Math.cos(shelf.rotation);
    const s = Math.sin(shelf.rotation);
    return [
      shelf.position[0] + localX * c + localZ * s,
      shelf.position[2] - localX * s + localZ * c,
    ];
  }

  const pallet = pallets.find((p) => p.id === item.palletId);
  if (pallet && !pallet.shelfId && pallet.groundPosition) return pallet.groundPosition;
  const shelf = pallet ? shelves.find((s) => s.id === pallet.shelfId) : undefined;
  if (!pallet || !shelf) return null;

  const level = pallet.shelfLevel;

  const levelPallets = pallets
    .filter((p) => p.shelfId === shelf.id && p.shelfLevel === level)
    .sort((a, b) => a.position - b.position);
  const idx = levelPallets.findIndex((p) => p.id === pallet.id);
  if (idx < 0) return null;

  const px = getShelfPalletSlotX(shelf, pallet.position);
  const pz = getShelfPalletSlotZ(shelf, pallet.position);

  const palletItems = items.filter((i) => i.palletId === pallet.id);
  const sortedLayers = [...new Set(palletItems.map((i) => i.layer))].sort((a, b) => a - b);
  const layerBottomY = new Map<number, number>();
  const palletSize = getPalletRenderSize(pallet, shelf, getShelfPalletSlotWidth(shelf));
  let deckTop = palletSize.sizeH;
  for (const L of sortedLayers) {
    layerBottomY.set(L, deckTop);
    const heights = palletItems.filter((i) => i.layer === L).map((i) => i.sizeH);
    const maxH = heights.length > 0 ? Math.max(...heights) : MIN_ITEM_DIM_M;
    deckTop += maxH + 0.005;
  }
  const layerItems = palletItems.filter((i) => i.layer === item.layer).sort((a, b) => a.position - b.position);
  const gi = layerItems.findIndex((it) => it.id === item.id);
  if (gi < 0) return null;
  const { x: lx, z: lz } = getItemGridPos(gi, layerItems.length, palletSize.sizeW, palletSize.sizeD);

  const localX = px + lx;
  const localZ = pz + lz;

  const c = Math.cos(shelf.rotation);
  const s = Math.sin(shelf.rotation);
  const rotX = localX * c + localZ * s;
  const rotZ = -localX * s + localZ * c;

  return [shelf.position[0] + rotX, shelf.position[2] + rotZ];
}

export function getBoxWorldXZ(box: Box, shelves: Shelf[], pallets: Pallet[]): [number, number] | null {
  if (!box.shelfId && box.groundPosition) return box.groundPosition;

  const shelf = box.shelfId ? shelves.find((s) => s.id === box.shelfId) : undefined;
  if (!shelf) return null;

  const parentPallet = box.parentPalletId ? pallets.find((p) => p.id === box.parentPalletId) : undefined;
  const localX = parentPallet
    ? getShelfPalletSlotX(shelf, parentPallet.position)
    : getShelfPalletSlotX(shelf, box.position);
  const localZ = parentPallet
    ? getShelfPalletSlotZ(shelf, parentPallet.position)
    : getShelfPalletSlotZ(shelf, box.position);
  const c = Math.cos(shelf.rotation);
  const s = Math.sin(shelf.rotation);
  const rotX = localX * c + localZ * s;
  const rotZ = -localX * s + localZ * c;

  return [shelf.position[0] + rotX, shelf.position[2] + rotZ];
}

export const useWarehouseStore = create<WarehouseState>((set) => ({
  shelves: [],
  pallets: [],
  boxes: [],
  items: [],
  layerAddTargetByPallet: {},
  selectedTool: 'shelf',
  cameraViewMode: 'overview',
  setCameraViewMode: (mode) => set({ cameraViewMode: mode }),
  objectRotationDragging: false,
  setObjectRotationDragging: (dragging) => set({ objectRotationDragging: dragging }),
  selectedShelfId: null,
  selectedItemId: null,
  selectedObjectType: null,
  itemInfoOpen: false,
  highlightedItemId: null,
  highlightedObjectType: null,
  mobileInfoPanelOpen: false,
  addItemTargetPalletId: null,
  pendingItemDims: getDefaultPendingItemDims(),
  userLocationPickMode: false,
  navigationUserPosition: null,
  navigationTargetPosition: null,
  floorZones: [],
  floorPlan: DEFAULT_FLOOR_PLAN,
  rooms: [DEFAULT_ROOM],
  activeRoomId: DEFAULT_ROOM.id,
  activeFloorIndex: 0,
  sceneObjects: [],
  selectedSceneObjectKind: 'wall',
  selectedZoneKind: 'free',
  zoneDrawFirstCorner: null,
  zoneDrawCurrentPoint: null,
  gpsHome: null,
  gpsCurrent: null,

  setMobileInfoPanelOpen: (open) => set({ mobileInfoPanelOpen: open }),

  setGpsHome: (lat, lng) =>
    set({ gpsHome: lat !== null && lng !== null ? [lat, lng] : null }),

  setGpsCurrent: (lat, lng, accuracy) =>
    set({ gpsCurrent: { lat, lng, accuracy } }),

  openAddItemDialog: (palletId) =>
    set({ addItemTargetPalletId: palletId, selectedItemId: null, selectedObjectType: null, itemInfoOpen: false }),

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

  setSelectedSceneObjectKind: (kind) => set({ selectedSceneObjectKind: kind }),

  addWarehouseRoom: () =>
    set((state) => {
      const id = genId();
      const room = { id, name: `Помещение ${state.rooms.length + 1}`, floors: 1 };
      return { rooms: [...state.rooms, room], activeRoomId: id, activeFloorIndex: 0 };
    }),

  updateWarehouseRoom: (id, fields) =>
    set((state) => {
      const rooms = state.rooms.map((room) => {
        if (room.id !== id) return room;
        return {
          ...room,
          name: fields.name !== undefined ? String(fields.name).slice(0, 80) : room.name,
          floors: fields.floors !== undefined ? clamp(Math.floor(Number(fields.floors) || 1), 1, 12) : room.floors,
        };
      });
      const active = rooms.find((room) => room.id === state.activeRoomId) ?? rooms[0] ?? DEFAULT_ROOM;
      return {
        rooms,
        activeRoomId: active.id,
        activeFloorIndex: clamp(state.activeFloorIndex, 0, active.floors - 1),
      };
    }),

  setActiveWarehouseRoom: (id) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === id);
      if (!room) return state;
      return { activeRoomId: room.id, activeFloorIndex: clamp(state.activeFloorIndex, 0, room.floors - 1) };
    }),

  setActiveFloorIndex: (floorIndex) =>
    set((state) => {
      const room = state.rooms.find((r) => r.id === state.activeRoomId) ?? state.rooms[0] ?? DEFAULT_ROOM;
      return { activeFloorIndex: clamp(Math.floor(Number(floorIndex) || 0), 0, room.floors - 1) };
    }),

  addSceneObject: (position) => {
    const id = genId();
    set((state) => ({
      sceneObjects: [
        ...state.sceneObjects,
        {
          id,
          kind: state.selectedSceneObjectKind,
          name: SCENE_OBJECT_LABELS[state.selectedSceneObjectKind],
          ...scopePatch(state),
          position: [position[0], state.activeFloorIndex * 3.2, position[1]],
          rotation: 0,
          scale: [1, 1, 1],
        },
      ],
    }));
    return id;
  },

  removeSceneObject: (id) =>
    set((state) => {
      if (!state.sceneObjects.some((object) => object.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      return { sceneObjects: state.sceneObjects.filter((object) => object.id !== id) };
    }),

  expandFloor: (direction) =>
    set((state) => {
      const current = normalizeFloorPlan(state.floorPlan);
      if ((direction === 'left' || direction === 'right') && current.width >= MAX_FLOOR_SIZE_M) return state;
      if ((direction === 'top' || direction === 'bottom') && current.depth >= MAX_FLOOR_SIZE_M) return state;
      const stepX = direction === 'left' || direction === 'right' ? FLOOR_EXPAND_STEP_M : 0;
      const stepZ = direction === 'top' || direction === 'bottom' ? FLOOR_EXPAND_STEP_M : 0;
      return {
        floorPlan: {
          width: clamp(current.width + stepX, MIN_FLOOR_SIZE_M, MAX_FLOOR_SIZE_M),
          depth: clamp(current.depth + stepZ, MIN_FLOOR_SIZE_M, MAX_FLOOR_SIZE_M),
          centerX:
            current.centerX +
            (direction === 'right' ? FLOOR_EXPAND_STEP_M / 2 : direction === 'left' ? -FLOOR_EXPAND_STEP_M / 2 : 0),
          centerZ:
            current.centerZ +
            (direction === 'top' ? FLOOR_EXPAND_STEP_M / 2 : direction === 'bottom' ? -FLOOR_EXPAND_STEP_M / 2 : 0),
        },
      };
    }),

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
            ...scopePatch(state),
            position,
            rotation: 0,
            beamTiers: 4,
            levelHeight: 1.8,
            levelHeights: [1.8, 1.8, 1.8, 1.8],
            rackType: 'r1300',
            levelLoadLimitsKg: [1300, 1300, 1300, 1300],
            width: BEAM_LENGTH_M,
            depth: PALLET_DEPTH_M,
          },
        ],
      };
    }),

  removeShelf: (id) =>
    set((state) => {
      if (!state.shelves.some((s) => s.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      const palletIds = new Set(state.pallets.filter((p) => p.shelfId === id).map((p) => p.id));
      const boxIds = new Set(state.boxes.filter((b) => b.shelfId === id).map((b) => b.id));
      const layerAddTargetByPallet = { ...state.layerAddTargetByPallet };
      palletIds.forEach((pid) => {
        delete layerAddTargetByPallet[pid];
      });
      return {
        shelves: state.shelves.filter((s) => s.id !== id),
        pallets: state.pallets.filter((p) => p.shelfId !== id),
        boxes: state.boxes.filter((b) => b.shelfId !== id),
        items: state.items.filter((i) => {
          if (i.palletId && palletIds.has(i.palletId)) return false;
          if (i.boxId && boxIds.has(i.boxId)) return false;
          if (!i.palletId && !i.boxId && i.shelfId === id) return false;
          return true;
        }),
        layerAddTargetByPallet,
        selectedShelfId: state.selectedShelfId === id ? null : state.selectedShelfId,
        selectedItemId: null,
        selectedObjectType: null,
      };
    }),

  updateShelfFields: (id, fields) =>
    set((state) => ({
      shelves: state.shelves.map((s) => (s.id === id ? { ...s, ...fields } : s)),
    })),

  setShelfBeamTiers: (id, beamTiers) =>
    set((state) => {
      const n = clamp(Math.floor(beamTiers), 1, 14);
      const palletIds = new Set(
        state.pallets.filter((p) => p.shelfId === id && p.shelfLevel >= n).map((p) => p.id),
      );
      const boxIds = new Set(
        state.boxes.filter((b) => b.shelfId === id && b.shelfLevel >= n).map((b) => b.id),
      );
      return {
        shelves: state.shelves.map((s) =>
          s.id === id
            ? {
                ...s,
                beamTiers: n,
                levelHeights: normalizeShelfLevelHeights({ ...s, beamTiers: n }),
                levelLoadLimitsKg: normalizeShelfLevelLoads({ ...s, beamTiers: n }),
              }
            : s,
        ),
        pallets: state.pallets.filter((p) => !(p.shelfId === id && p.shelfLevel >= n)),
        boxes: state.boxes.filter((b) => !(b.shelfId === id && b.shelfLevel >= n)),
        items: state.items.filter((i) => {
          if (i.palletId && palletIds.has(i.palletId)) return false;
          if (i.boxId && boxIds.has(i.boxId)) return false;
          if (!i.palletId && !i.boxId && i.shelfId === id && (i.shelfLevel ?? 0) >= n) return false;
          return true;
        }),
        selectedItemId: null,
        selectedObjectType: null,
      };
    }),

  setShelfLevelHeight: (id, levelHeightM) =>
    set((state) => ({
      shelves: state.shelves.map((s) =>
        s.id === id
          ? {
              ...s,
              levelHeight: clamp(levelHeightM, 0.55, 3.5),
              levelHeights: Array.from({ length: s.beamTiers }, () => clamp(levelHeightM, 0.55, 3.5)),
            }
          : s,
      ),
    })),

  setShelfTierHeight: (id, tierIndex, levelHeightM) =>
    set((state) => ({
      shelves: state.shelves.map((s) => {
        if (s.id !== id) return s;
        const levelHeights = normalizeShelfLevelHeights(s);
        const index = Math.max(0, Math.min(Math.floor(tierIndex), levelHeights.length - 1));
        levelHeights[index] = clamp(levelHeightM, 0.55, 3.5);
        return {
          ...s,
          levelHeights,
          levelHeight: levelHeights.reduce((sum, h) => sum + h, 0) / Math.max(1, levelHeights.length),
        };
      }),
    })),

  setShelfTierLoadLimit: (id, tierIndex, loadKg) =>
    set((state) => ({
      shelves: state.shelves.map((s) => {
        if (s.id !== id) return s;
        const levelLoadLimitsKg = normalizeShelfLevelLoads(s);
        const index = Math.max(0, Math.min(Math.floor(tierIndex), levelLoadLimitsKg.length - 1));
        levelLoadLimitsKg[index] = clamp(Math.round(Number(loadKg) || RACK_SPECS[s.rackType].maxLoadKg), 100, 10000);
        return { ...s, levelLoadLimitsKg };
      }),
    })),

  setShelfWidth: (id, widthM) =>
    set((state) => {
      const nextWidth = clamp(widthM, MIN_SHELF_LENGTH_M, MAX_SHELF_LENGTH_M);
      const shelf = state.shelves.find((s) => s.id === id);
      if (!shelf) return state;
      const nextSlots = getShelfSlotCount({ width: nextWidth, depth: shelf.depth });
      const removedPalletIds = new Set(
        state.pallets.filter((p) => p.shelfId === id && p.position >= nextSlots).map((p) => p.id),
      );
      const removedBoxIds = new Set(
        state.boxes
          .filter((b) => b.shelfId === id && !b.parentPalletId && b.position >= nextSlots)
          .map((b) => b.id),
      );
      const layerAddTargetByPallet = { ...state.layerAddTargetByPallet };
      removedPalletIds.forEach((pid) => {
        delete layerAddTargetByPallet[pid];
      });
      return {
        shelves: state.shelves.map((s) => (s.id === id ? { ...s, width: nextWidth } : s)),
        pallets: state.pallets.filter((p) => !removedPalletIds.has(p.id)),
        boxes: state.boxes.filter((b) => !removedBoxIds.has(b.id) && (!b.parentPalletId || !removedPalletIds.has(b.parentPalletId))),
        items: state.items.filter((i) => {
          if (i.palletId && removedPalletIds.has(i.palletId)) return false;
          if (i.boxId && removedBoxIds.has(i.boxId)) return false;
          if (!i.palletId && !i.boxId && i.shelfId === id && (i.shelfSlot ?? 0) >= nextSlots) return false;
          return true;
        }),
        layerAddTargetByPallet,
        selectedItemId: null,
        selectedObjectType: null,
      };
    }),

  setShelfDepth: (id, depthM) =>
    set((state) => {
      const nextDepth = clamp(depthM, MIN_SHELF_DEPTH_M, MAX_SHELF_DEPTH_M);
      const shelf = state.shelves.find((s) => s.id === id);
      if (!shelf) return state;
      const nextSlots = getShelfSlotCount({ width: shelf.width, depth: nextDepth });
      const removedPalletIds = new Set(
        state.pallets.filter((p) => p.shelfId === id && p.position >= nextSlots).map((p) => p.id),
      );
      const removedBoxIds = new Set(
        state.boxes
          .filter((b) => b.shelfId === id && !b.parentPalletId && b.position >= nextSlots)
          .map((b) => b.id),
      );
      const layerAddTargetByPallet = { ...state.layerAddTargetByPallet };
      removedPalletIds.forEach((pid) => {
        delete layerAddTargetByPallet[pid];
      });
      return {
        shelves: state.shelves.map((s) => (s.id === id ? { ...s, depth: nextDepth } : s)),
        pallets: state.pallets.filter((p) => !removedPalletIds.has(p.id)),
        boxes: state.boxes.filter((b) => !removedBoxIds.has(b.id) && (!b.parentPalletId || !removedPalletIds.has(b.parentPalletId))),
        items: state.items.filter((i) => {
          if (i.palletId && removedPalletIds.has(i.palletId)) return false;
          if (i.boxId && removedBoxIds.has(i.boxId)) return false;
          if (!i.palletId && !i.boxId && i.shelfId === id && (i.shelfSlot ?? 0) >= nextSlots) return false;
          return true;
        }),
        layerAddTargetByPallet,
        selectedItemId: null,
        selectedObjectType: null,
      };
    }),

  setShelfTotalHeight: (id, totalHeightM) =>
    set((state) => ({
      shelves: state.shelves.map((s) => {
        if (s.id !== id) return s;
        const total = clamp(totalHeightM, MIN_SHELF_TOTAL_HEIGHT_M, MAX_SHELF_TOTAL_HEIGHT_M);
        const perLevel = clamp(total / Math.max(1, s.beamTiers), 0.55, 3.5);
        return { ...s, levelHeight: perLevel, levelHeights: Array.from({ length: s.beamTiers }, () => perLevel) };
      }),
    })),

  setShelfRackType: (id, rackType) =>
    set((state) => ({
      shelves: state.shelves.map((s) =>
        s.id === id
          ? {
              ...s,
              rackType,
              levelLoadLimitsKg: Array.from({ length: s.beamTiers }, () => RACK_SPECS[rackType].maxLoadKg),
            }
          : s,
      ),
    })),

  setPalletCondition: (id, condition) =>
    set((state) => ({
      pallets: state.pallets.map((p) => (p.id === id ? { ...p, condition } : p)),
    })),

  setBoxCondition: (id, condition) =>
    set((state) => ({
      boxes: state.boxes.map((b) => (b.id === id ? { ...b, condition } : b)),
    })),

  updateBoxFields: (id, fields) =>
    set((state) => ({
      boxes: state.boxes.map((b) => {
        if (b.id !== id) return b;
        return {
          ...b,
          ...fields,
          sizeW: fields.sizeW !== undefined ? clamp(Number(fields.sizeW) || b.sizeW, MIN_ITEM_DIM_M, 2.5) : b.sizeW,
          sizeD: fields.sizeD !== undefined ? clamp(Number(fields.sizeD) || b.sizeD, MIN_ITEM_DIM_M, 2.5) : b.sizeD,
          sizeH: fields.sizeH !== undefined ? clamp(Number(fields.sizeH) || b.sizeH, MIN_ITEM_DIM_M, 2.5) : b.sizeH,
        };
      }),
    })),

  addPallet: (shelfId, level) =>
    set((state) => {
      const shelf = state.shelves.find((s) => s.id === shelfId);
      if (!shelf || level < 0 || level >= shelf.beamTiers) return state;

      const onLevel = state.pallets.filter((p) => p.shelfId === shelfId && p.shelfLevel === level);
      if (onLevel.length >= getShelfSlotCount(shelf)) return state;
      return {
        pallets: [
          ...state.pallets,
          {
            id: genId(),
            name: `������ ${state.pallets.length + 1}`,
            roomId: shelf.roomId ?? state.activeRoomId,
            floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
            shelfId,
            shelfLevel: level,
            position: onLevel.length,
            condition: 'normal',
            sizeW: getShelfPalletSlotWidth(shelf),
            sizeD: Math.min(PALLET_DEPTH_M, getShelfPalletSlotDepth(shelf) * 0.94),
            sizeH: PALLET_H,
            deckCount: DEFAULT_PALLET_DECK_COUNT,
            weightKg: 10,
            rotation: 0,
          },
        ],
      };
    }),

  addGroundPallet: (position) => {
    let createdId: string | null = null;
    set((state) => {
      const [x, z] = position;
      const zone = getStorageZoneAtPosition(
        state.floorZones.filter((z) => (z.roomId ?? state.activeRoomId) === state.activeRoomId && (z.floorIndex ?? 0) === state.activeFloorIndex),
        position,
      );
      if (!zone) return state;

      pushWarehouseUndoSnapshot(state);
      const id = genId();
      createdId = id;
      return {
        pallets: [
          ...state.pallets,
          {
            id,
            name: `������ ${state.pallets.length + 1}`,
            ...scopePatch(state),
            shelfId: null,
            shelfLevel: 0,
            position: 0,
            groundPosition: [x, z],
            floorZoneId: zone.id,
            condition: 'normal',
            sizeW: PALLET_SLOT_X,
            sizeD: PALLET_DEPTH_M,
            sizeH: PALLET_H,
            deckCount: DEFAULT_PALLET_DECK_COUNT,
            weightKg: 10,
            rotation: 0,
          },
        ],
        selectedItemId: id,
        selectedObjectType: 'pallet',
        itemInfoOpen: false,
        highlightedItemId: id,
        highlightedObjectType: 'pallet',
      };
    });
    return createdId;
  },

  updatePalletFields: (id, fields) =>
    set((state) => ({
      pallets: state.pallets.map((p) => {
        if (p.id !== id) return p;
        const next = { ...p, ...fields };
        if (fields.weightKg !== undefined) {
          const weightKg = Number(fields.weightKg);
          next.weightKg = Number.isFinite(weightKg) ? Math.max(0, weightKg) : 10;
        }
        if (fields.deckCount !== undefined) {
          const deckCount = Math.round(Number(fields.deckCount));
          next.deckCount = Number.isFinite(deckCount)
            ? clamp(deckCount, MIN_PALLET_DECK_COUNT, MAX_PALLET_DECK_COUNT)
            : DEFAULT_PALLET_DECK_COUNT;
        }
        return next;
      }),
    })),

  removePallet: (id) =>
    set((state) => {
      if (!state.pallets.some((p) => p.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      const { [id]: _, ...restTargets } = state.layerAddTargetByPallet;
      const boxIdsOnPallet = new Set(state.boxes.filter(b => b.parentPalletId === id).map(b => b.id));
      return {
        pallets: state.pallets.filter((p) => p.id !== id),
        boxes: state.boxes.filter((b) => b.parentPalletId !== id),
        items: state.items.filter((i) => i.palletId !== id && (!i.boxId || !boxIdsOnPallet.has(i.boxId))),
        layerAddTargetByPallet: restTargets,
        selectedItemId: null,
        selectedObjectType: null,
      };
    }),

  setPalletSize: (id, dims) =>
    set((state) => ({
      pallets: state.pallets.map((p) => {
        if (p.id !== id) return p;
        const shelf = state.shelves.find((s) => s.id === p.shelfId);
        const slotWidth = shelf ? getShelfPalletSlotWidth(shelf) : PALLET_SLOT_X;
        const current = getPalletRenderSize(p, shelf, slotWidth);
        const next = getPalletRenderSize({ ...current, ...dims }, shelf, slotWidth);
        return { ...p, sizeW: next.sizeW, sizeD: next.sizeD, sizeH: next.sizeH };
      }),
    })),

  addBox: (shelfId, level, parentPalletId) =>
    set((state) => {
      const shelf = state.shelves.find((s) => s.id === shelfId);
      if (!shelf || level < 0 || level >= shelf.beamTiers) return state;

      const onLevel = state.boxes.filter((b) => b.shelfId === shelfId && b.shelfLevel === level);
      return {
        boxes: [
          ...state.boxes,
          {
            id: genId(),
            name: `Коробка ${state.boxes.length + 1}`,
            roomId: shelf.roomId ?? state.activeRoomId,
            floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
            shelfId,
            shelfLevel: level,
            position: onLevel.length,
            sizeW: 0.5,
            sizeD: 0.5,
            sizeH: 0.4,
            color: '#d97706',
            condition: 'normal',
            rotation: 0,
            parentPalletId: parentPalletId || null,
          }
        ]
      };
    }),

  addGroundBox: (position) => {
    let createdId: string | null = null;
    set((state) => {
      const [x, z] = position;
      const zone = getStorageZoneAtPosition(
        state.floorZones.filter((z) => (z.roomId ?? state.activeRoomId) === state.activeRoomId && (z.floorIndex ?? 0) === state.activeFloorIndex),
        position,
      );
      if (!zone) return state;
      const id = genId();
      createdId = id;
      return {
        boxes: [
          ...state.boxes,
          {
            id,
            name: `Коробка ${state.boxes.length + 1}`,
            ...scopePatch(state),
            shelfId: null,
            shelfLevel: 0,
            position: 0,
            groundPosition: [x, z],
            sizeW: 0.5,
            sizeD: 0.5,
            sizeH: 0.4,
            color: '#d97706',
            condition: 'normal',
            rotation: 0,
            parentPalletId: null,
          },
        ],
      };
    });
    return createdId;
  },

  addGroundItem: (position, kind = 'product') => {
    let createdId: string | null = null;
    set((state) => {
      const [x, z] = position;
      const zone = getStorageZoneAtPosition(
        state.floorZones.filter((z) => (z.roomId ?? state.activeRoomId) === state.activeRoomId && (z.floorIndex ?? 0) === state.activeFloorIndex),
        position,
      );
      if (!zone) return state;
      const id = genId();
      createdId = id;
      const isCoil = kind === 'coil';
      const dims = isCoil ? getDefaultCoilDims() : clampItemDims(state.pendingItemDims);
      const nearbyCoils = state.items.filter((item) => {
        if (item.kind !== 'coil' || !item.coilStackId || !item.groundPosition) return false;
        const [ix, iz] = item.groundPosition;
        return (
          ix >= zone.minX &&
          ix <= zone.maxX &&
          iz >= zone.minZ &&
          iz <= zone.maxZ
        );
      });
      const stackId = isCoil
        ? nearbyCoils[0]?.coilStackId ?? id
        : null;
      const existingStackBottom = isCoil && stackId
        ? state.items.filter((item) => item.kind === 'coil' && item.coilStackId === stackId && item.layer === 0 && item.groundPosition)
        : [];
      const stackAnchor: [number, number] | null =
        existingStackBottom.length > 0
          ? [
              existingStackBottom.reduce((sum, item) => sum + (item.groundPosition?.[0] ?? 0), 0) / existingStackBottom.length,
              existingStackBottom.reduce((sum, item) => sum + (item.groundPosition?.[1] ?? 0), 0) / existingStackBottom.length,
            ]
          : null;
      const slot = isCoil ? getNextCoilStackSlot(state.items.filter((item) => item.coilStackId === stackId)) : { layer: 0, position: 0 };
      const nextItems: WarehouseItem[] = [
        ...state.items,
        {
          id,
          name: '',
          ...scopePatch(state),
          description: isCoil
            ? 'Бублик из накатанного металла: верхний ряд кладется в промежутки между нижними бубликами.'
            : '',
          color: isCoil ? '#94a3b8' : ITEM_COLORS[state.items.length % ITEM_COLORS.length],
          kind,
          coilStackId: stackId,
          sizeW: dims.sizeW,
          sizeD: dims.sizeD,
          sizeH: dims.sizeH,
          weightKg: 0,
          rotation: 0,
          quantity: 1,
          createdAt: new Date().toISOString(),
          palletId: null,
          boxId: null,
          groundPosition: stackAnchor ?? [x, z],
          layer: slot.layer,
          position: slot.position,
        },
      ];
      const items = isCoil && stackId ? layoutCoilStack(nextItems, stackId) : nextItems;
      return {
        items,
        selectedItemId: id,
        selectedObjectType: 'item',
        itemInfoOpen: true,
        highlightedItemId: id,
        highlightedObjectType: 'item',
      };
    });
    return createdId;
  },

  convertTechnicalGroundBoxToItem: (boxId) => {
    let itemId: string | null = null;
    set((state) => {
      const box = state.boxes.find((b) => b.id === boxId);
      if (!box?.groundPosition) return state;
      const existing = state.items.find((i) => i.boxId === boxId);
      if (existing) {
        itemId = existing.id;
        return {
          boxes: state.boxes.filter((b) => b.id !== boxId),
          items: state.items.map((i) =>
            i.id === existing.id
              ? {
                  ...i,
                  boxId: null,
                  palletId: null,
                  roomId: box.roomId ?? state.activeRoomId,
                  floorIndex: box.floorIndex ?? state.activeFloorIndex,
                  groundPosition: box.groundPosition,
                  layer: 0,
                  position: 0,
                }
              : i,
          ),
          addItemTargetPalletId: null,
          selectedItemId: existing.id,
          selectedObjectType: 'item',
          itemInfoOpen: true,
          highlightedItemId: existing.id,
          highlightedObjectType: 'item',
        };
      }

      const id = genId();
      itemId = id;
      const dims = clampItemDims(state.pendingItemDims);
      return {
        boxes: state.boxes.filter((b) => b.id !== boxId),
        items: [
          ...state.items,
          {
            id,
            name: '',
            roomId: box.roomId ?? state.activeRoomId,
            floorIndex: box.floorIndex ?? state.activeFloorIndex,
            description: '',
            color: ITEM_COLORS[state.items.length % ITEM_COLORS.length],
            kind: 'product',
            coilStackId: null,
            sizeW: dims.sizeW,
            sizeD: dims.sizeD,
            sizeH: dims.sizeH,
            weightKg: 0,
            rotation: 0,
            quantity: 1,
            createdAt: new Date().toISOString(),
            palletId: null,
            boxId: null,
            groundPosition: box.groundPosition,
            layer: 0,
            position: 0,
          },
        ],
        addItemTargetPalletId: null,
        selectedItemId: id,
        selectedObjectType: 'item',
        itemInfoOpen: true,
        highlightedItemId: id,
        highlightedObjectType: 'item',
      };
    });
    return itemId;
  },

  removeBox: (id) =>
    set((state) => {
      if (!state.boxes.some((b) => b.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      return {
        boxes: state.boxes.filter((b) => b.id !== id),
        items: state.items.filter((i) => i.boxId !== id),
        selectedItemId: null,
        selectedObjectType: null,
        highlightedItemId: null,
        highlightedObjectType: null,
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

  addItem: (targetId, name, color, description = '', dimsOverride, isBox = false, weightKg = 0) => {
    let newId: string | null = null;
    set((state) => {
      const shelfTarget = !isBox ? parseShelfItemTargetId(targetId) : null;
      const target = shelfTarget
        ? state.shelves.find((s) => s.id === shelfTarget.shelfId)
        : isBox
          ? state.boxes.find(b => b.id === targetId)
          : state.pallets.find((p) => p.id === targetId);
      if (!target) return state;
      const shelf = shelfTarget
        ? target as Shelf
        : 'shelfId' in target && target.shelfId
          ? state.shelves.find((s) => s.id === target.shelfId)
          : undefined;
      if (!isBox && !shelf) return state;
      if (shelfTarget && (shelfTarget.level >= (target as Shelf).beamTiers || shelfTarget.slot >= getShelfSlotCount(target as Shelf))) return state;

      const existing = state.items.filter((i) => shelfTarget
        ? !i.palletId && !i.boxId && i.shelfId === shelfTarget.shelfId && (i.shelfLevel ?? 0) === shelfTarget.level && (i.shelfSlot ?? 0) === shelfTarget.slot
        : isBox ? i.boxId === targetId : i.palletId === targetId);
      const forced = state.layerAddTargetByPallet[targetId];
      let nextTargets = { ...state.layerAddTargetByPallet };

      let slot: { layer: number; position: number } | null = null;

      if (forced !== undefined) {
        if (forced >= 0 && forced < MAX_LAYERS_PER_PALLET) {
          const onForced = existing.filter((i) => i.layer === forced);
          if (onForced.length < MAX_ITEMS_PER_LAYER) {
            slot = { layer: forced, position: onForced.length };
          } else {
            const { [targetId]: __, ...rest } = nextTargets;
            nextTargets = rest;
            slot = findSlot(existing);
          }
        } else {
          const { [targetId]: __, ...rest } = nextTargets;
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

      // Simple fit check updated for box/pallet
      if (!isBox && !shelfTarget) {
        const pallet = target as Pallet;
        if (!shelf || !canFitItemUnderUpperBeam(pallet, shelf, existing, slot, dims.sizeH)) {
           const { [targetId]: __, ...rest } = nextTargets;
           return { layerAddTargetByPallet: rest };
        }
      }
      if (shelfTarget && shelf && slot.layer * (dims.sizeH + ITEM_LAYER_GAP_M) + dims.sizeH > Math.max(MIN_ITEM_DIM_M, getShelfLevelHeight(shelf, shelfTarget.level) - SHELF_BEAM_H_M)) {
        return state;
      }

      const id = genId();
      newId = id;
      const targetRoomId = shelfTarget
        ? (target as Shelf).roomId
        : target.roomId;
      const targetFloorIndex = shelfTarget
        ? (target as Shelf).floorIndex
        : target.floorIndex;

      return {
        layerAddTargetByPallet: nextTargets,
        items: [
          ...state.items,
          {
            id,
            name,
            roomId: target.roomId ?? state.activeRoomId,
            floorIndex: target.floorIndex ?? state.activeFloorIndex,
            description: description ?? '',
            color: color || ITEM_COLORS[state.items.length % ITEM_COLORS.length],
            kind: 'product',
            coilStackId: null,
            sizeW: dims.sizeW,
            sizeD: dims.sizeD,
            sizeH: dims.sizeH,
            weightKg: Number.isFinite(Number(weightKg)) ? Math.max(0, Number(weightKg)) : 0,
            rotation: 0,
            quantity: 1,
            createdAt: new Date().toISOString(),
            palletId: isBox || shelfTarget ? null : targetId,
            boxId: isBox ? targetId : null,
            shelfId: shelfTarget ? shelfTarget.shelfId : null,
            shelfLevel: shelfTarget ? shelfTarget.level : 0,
            shelfSlot: shelfTarget ? shelfTarget.slot : 0,
            groundPosition: null,
            layer: slot.layer,
            position: slot.position,
          },
        ],
      };
    });
    return newId;
  },

  updateItemFields: (id, fields) =>
    set((state) => {
      const updated = state.items.map((i) => {
        if (i.id !== id) return i;
        let merged = { ...i, ...fields };
        if (
          fields.sizeW !== undefined ||
          fields.sizeD !== undefined ||
          fields.sizeH !== undefined
        ) {
          const c = i.kind === 'coil' ? clampCoilDims({
            sizeW: merged.sizeW,
            sizeD: merged.sizeD,
            sizeH: merged.sizeH,
          }) : clampItemDims({
            sizeW: merged.sizeW,
            sizeD: merged.sizeD,
            sizeH: merged.sizeH,
          });
          merged = { ...merged, sizeW: c.sizeW, sizeD: c.sizeD, sizeH: c.sizeH };
        }
        if (fields.weightKg !== undefined) {
          const w = Number(merged.weightKg);
          return { ...merged, weightKg: Number.isFinite(w) ? Math.max(0, w) : 0 };
        }
        return merged;
      });
      const changed = updated.find((item) => item.id === id);
      if (changed?.kind === 'coil' && changed.coilStackId) {
        return { items: layoutCoilStack(updated, changed.coilStackId) };
      }
      return { items: updated };
    }),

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
            roomId: pallet.roomId ?? shelf.roomId ?? state.activeRoomId,
            floorIndex: pallet.floorIndex ?? shelf.floorIndex ?? state.activeFloorIndex,
            description: '',
            color: ITEM_COLORS[(state.items.length + newItems.length) % ITEM_COLORS.length],
            kind: 'product',
            coilStackId: null,
            sizeW: dims.sizeW,
          sizeD: dims.sizeD,
          sizeH: dims.sizeH,
          weightKg: 0,
          rotation: 0,
          boxId: null,
          quantity: 1,
          createdAt: new Date().toISOString(),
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
    set((state) => {
      const removed = state.items.find((i) => i.id === id);
      if (!removed) return state;
      pushWarehouseUndoSnapshot(state);
      let items = state.items.filter((i) => i.id !== id);
      if (removed?.kind === 'coil' && removed.coilStackId) {
        items = layoutCoilStack(items, removed.coilStackId);
      }
      return {
        items,
        selectedItemId: state.selectedItemId === id ? null : state.selectedItemId,
        selectedObjectType: state.selectedItemId === id ? null : state.selectedObjectType,
        itemInfoOpen: state.selectedItemId === id ? false : state.itemInfoOpen,
        highlightedItemId: state.highlightedItemId === id ? null : state.highlightedItemId,
        highlightedObjectType: state.highlightedItemId === id ? null : state.highlightedObjectType,
      };
    }),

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
            ? {
                ...i,
                palletId: targetPalletId,
                boxId: null,
                shelfId: null,
                shelfLevel: 0,
                shelfSlot: 0,
                groundPosition: null,
                floorZoneId: null,
                roomId: targetPallet.roomId ?? shelf.roomId ?? state.activeRoomId,
                floorIndex: targetPallet.floorIndex ?? shelf.floorIndex ?? state.activeFloorIndex,
                layer: slot.layer,
                position: slot.position,
              }
            : i,
        ),
      };
    });
    return success;
  },

  moveItemToBox: (itemId, targetBoxId) => {
    let success = false;
    set((state) => {
      const item = state.items.find((i) => i.id === itemId);
      const targetBox = state.boxes.find((b) => b.id === targetBoxId);
      if (!item || !targetBox) return state;
      if (item.boxId === targetBoxId) {
        success = true;
        return state;
      }

      const existingOnTarget = state.items.filter((i) => i.boxId === targetBoxId && i.id !== itemId);
      const slot = findSlot(existingOnTarget);
      if (!slot) return state;

      success = true;
      return {
        items: state.items.map((i) =>
          i.id === itemId
            ? {
                ...i,
                palletId: null,
                boxId: targetBoxId,
                shelfId: null,
                shelfLevel: 0,
                shelfSlot: 0,
                groundPosition: null,
                floorZoneId: null,
                roomId: targetBox.roomId ?? state.activeRoomId,
                floorIndex: targetBox.floorIndex ?? state.activeFloorIndex,
                layer: slot.layer,
                position: slot.position,
              }
            : i,
        ),
        selectedItemId: itemId,
        selectedObjectType: 'item',
        itemInfoOpen: false,
        highlightedItemId: itemId,
        highlightedObjectType: 'item',
      };
    });
    return success;
  },

  moveItemToShelf: (itemId, targetShelfId, targetShelfLevel) => {
    let success = false;
    set((state) => {
      const item = state.items.find((i) => i.id === itemId);
      const shelf = state.shelves.find((s) => s.id === targetShelfId);
      if (!item || !shelf) return state;
      const preferredLevel =
        typeof targetShelfLevel === 'number'
          ? Math.max(0, Math.min(shelf.beamTiers - 1, Math.floor(targetShelfLevel)))
          : null;

      const stackName = normalizeStackName(item.name);
      const stackTarget = stackName
        ? state.items.find(
            (i) =>
              i.id !== item.id &&
              normalizeStackName(i.name) === stackName &&
              (i.kind ?? 'product') === (item.kind ?? 'product') &&
              !i.palletId &&
              !i.boxId &&
              i.shelfId === shelf.id &&
              (preferredLevel === null || (i.shelfLevel ?? 0) === preferredLevel),
          )
        : null;

      if (stackTarget) {
        success = true;
        const addedQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
        return {
          items: state.items
            .filter((i) => i.id !== item.id)
            .map((i) =>
              i.id === stackTarget.id
                ? { ...i, quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)) + addedQuantity }
                : i,
            ),
          selectedItemId: stackTarget.id,
          selectedObjectType: 'item',
          itemInfoOpen: false,
          highlightedItemId: stackTarget.id,
          highlightedObjectType: 'item',
        };
      }

      const slotCount = getShelfSlotCount(shelf);
      const levelsToTry =
        preferredLevel === null
          ? Array.from({ length: shelf.beamTiers }, (_, index) => index)
          : [preferredLevel];
      for (const level of levelsToTry) {
        for (let shelfSlot = 0; shelfSlot < slotCount; shelfSlot += 1) {
          const existing = state.items.filter(
            (i) =>
              i.id !== itemId &&
              !i.palletId &&
              !i.boxId &&
              i.shelfId === shelf.id &&
              (i.shelfLevel ?? 0) === level &&
              (i.shelfSlot ?? 0) === shelfSlot,
          );
          const slot = findSlot(existing);
          if (!slot) continue;
          if (
            slot.layer * (item.sizeH + ITEM_LAYER_GAP_M) + item.sizeH >
            Math.max(MIN_ITEM_DIM_M, getShelfLevelHeight(shelf, level) - SHELF_BEAM_H_M)
          ) {
            continue;
          }

          success = true;
          return {
            items: state.items.map((i) =>
              i.id === itemId
                ? {
                    ...i,
                    palletId: null,
                    boxId: null,
                    shelfId: shelf.id,
                    shelfLevel: level,
                    shelfSlot,
                    groundPosition: null,
                    floorZoneId: null,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    layer: slot.layer,
                    position: slot.position,
                  }
                : i,
            ),
            selectedItemId: itemId,
            selectedObjectType: 'item',
            itemInfoOpen: false,
            highlightedItemId: itemId,
            highlightedObjectType: 'item',
          };
        }
      }

      return state;
    });
    return success;
  },

  moveBoxToShelf: (boxId, targetShelfId, targetShelfLevel) => {
    let success = false;
    set((state) => {
      const box = state.boxes.find((b) => b.id === boxId);
      const shelf = state.shelves.find((s) => s.id === targetShelfId);
      if (!box || !shelf) return state;

      const preferredLevel =
        typeof targetShelfLevel === 'number'
          ? Math.max(0, Math.min(shelf.beamTiers - 1, Math.floor(targetShelfLevel)))
          : null;
      const slotCount = getShelfSlotCount(shelf);
      const levelsToTry =
        preferredLevel === null
          ? Array.from({ length: shelf.beamTiers }, (_, index) => index)
          : [preferredLevel];

      for (const level of levelsToTry) {
        for (let shelfSlot = 0; shelfSlot < slotCount; shelfSlot += 1) {
          const slotHasPallet = state.pallets.some(
            (p) => p.shelfId === shelf.id && p.shelfLevel === level && p.position === shelfSlot,
          );
          const slotHasDirectBox = state.boxes.some(
            (b) =>
              b.id !== box.id &&
              !b.parentPalletId &&
              b.shelfId === shelf.id &&
              b.shelfLevel === level &&
              b.position === shelfSlot,
          );
          const slotHasDirectItem = state.items.some(
            (i) =>
              !i.palletId &&
              !i.boxId &&
              i.shelfId === shelf.id &&
              (i.shelfLevel ?? 0) === level &&
              (i.shelfSlot ?? 0) === shelfSlot,
          );
          if (slotHasPallet || slotHasDirectBox || slotHasDirectItem) continue;

          pushWarehouseUndoSnapshot(state);
          success = true;
          return {
            boxes: state.boxes.map((b) =>
              b.id === box.id
                ? {
                    ...b,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    shelfId: shelf.id,
                    shelfLevel: level,
                    position: shelfSlot,
                    parentPalletId: null,
                    groundPosition: null,
                  }
                : b,
            ),
            items: state.items.map((i) =>
              i.boxId === box.id
                ? {
                    ...i,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    groundPosition: null,
                    floorZoneId: null,
                  }
                : i,
            ),
            selectedItemId: box.id,
            selectedObjectType: 'box',
            itemInfoOpen: false,
            highlightedItemId: box.id,
            highlightedObjectType: 'box',
          };
        }
      }

      return state;
    });
    return success;
  },

  movePalletToShelf: (palletId, targetShelfId, targetShelfLevel) => {
    let success = false;
    set((state) => {
      const pallet = state.pallets.find((p) => p.id === palletId || p.name === palletId);
      const shelf = state.shelves.find((s) => s.id === targetShelfId);
      if (!pallet || !shelf) return state;

      const preferredLevel =
        typeof targetShelfLevel === 'number'
          ? Math.max(0, Math.min(shelf.beamTiers - 1, Math.floor(targetShelfLevel)))
          : null;
      const slotCount = getShelfSlotCount(shelf);
      const levelsToTry =
        preferredLevel === null
          ? Array.from({ length: shelf.beamTiers }, (_, index) => index)
          : [preferredLevel];

      for (const level of levelsToTry) {
        for (let shelfSlot = 0; shelfSlot < slotCount; shelfSlot += 1) {
          const slotHasPallet = state.pallets.some(
            (p) => p.id !== pallet.id && p.shelfId === shelf.id && p.shelfLevel === level && p.position === shelfSlot,
          );
          const slotHasDirectBox = state.boxes.some(
            (b) =>
              !b.parentPalletId &&
              b.shelfId === shelf.id &&
              b.shelfLevel === level &&
              b.position === shelfSlot,
          );
          const slotHasDirectItem = state.items.some(
            (i) =>
              !i.palletId &&
              !i.boxId &&
              i.shelfId === shelf.id &&
              (i.shelfLevel ?? 0) === level &&
              (i.shelfSlot ?? 0) === shelfSlot,
          );
          if (slotHasPallet || slotHasDirectBox || slotHasDirectItem) continue;

          pushWarehouseUndoSnapshot(state);
          success = true;
          return {
            pallets: state.pallets.map((p) =>
              p.id === pallet.id
                ? {
                    ...p,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    shelfId: shelf.id,
                    shelfLevel: level,
                    position: shelfSlot,
                    groundPosition: null,
                    floorZoneId: null,
                    sizeW: getShelfPalletSlotWidth(shelf),
                    sizeD: Math.min(PALLET_DEPTH_M, getShelfPalletSlotDepth(shelf) * 0.94),
                  }
                : p,
            ),
            boxes: state.boxes.map((b) =>
              b.parentPalletId === pallet.id
                ? {
                    ...b,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    shelfId: shelf.id,
                    shelfLevel: level,
                    groundPosition: null,
                  }
                : b,
            ),
            items: state.items.map((i) =>
              i.palletId === pallet.id
                ? {
                    ...i,
                    roomId: shelf.roomId ?? state.activeRoomId,
                    floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                    groundPosition: null,
                    floorZoneId: null,
                  }
                : i,
            ),
            selectedItemId: pallet.id,
            selectedObjectType: 'pallet',
            itemInfoOpen: false,
            highlightedItemId: pallet.id,
            highlightedObjectType: 'pallet',
          };
        }
      }

      return state;
    });
    return success;
  },

  moveItemToFloorZone: (itemId, targetZoneId) => {
    let success = false;
    set((state) => {
      const item = state.items.find((i) => i.id === itemId);
      const zone = state.floorZones.find((z) => z.id === targetZoneId || z.name === targetZoneId);
      if (!item || !zone) return state;

      const stackName = normalizeStackName(item.name);
      const stackTarget = stackName
        ? state.items.find(
            (i) =>
              i.id !== item.id &&
              normalizeStackName(i.name) === stackName &&
              (i.kind ?? 'product') === (item.kind ?? 'product') &&
              isItemOnFloorInsideZone(i, zone, state.activeRoomId, state.activeFloorIndex),
          )
        : null;

      if (stackTarget) {
        success = true;
        const addedQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
        return {
          items: state.items
            .filter((i) => i.id !== item.id)
            .map((i) =>
              i.id === stackTarget.id
                ? {
                    ...i,
                    quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)) + addedQuantity,
                    floorZoneId: zone.id,
                  }
                : i,
            ),
          selectedItemId: stackTarget.id,
          selectedObjectType: 'item',
          itemInfoOpen: false,
          highlightedItemId: stackTarget.id,
          highlightedObjectType: 'item',
        };
      }

      const zoneItems = state.items.filter(
        (i) =>
          i.id !== itemId &&
          !i.palletId &&
          !i.boxId &&
          !i.shelfId &&
          i.groundPosition &&
          i.groundPosition[0] >= zone.minX &&
          i.groundPosition[0] <= zone.maxX &&
          i.groundPosition[1] >= zone.minZ &&
          i.groundPosition[1] <= zone.maxZ,
      );
      const zoneBoxes = state.boxes.filter(
        (box) =>
          !box.shelfId &&
          box.groundPosition &&
          box.groundPosition[0] >= zone.minX &&
          box.groundPosition[0] <= zone.maxX &&
          box.groundPosition[1] >= zone.minZ &&
          box.groundPosition[1] <= zone.maxZ,
      );
      const zonePallets = state.pallets.filter(
        (pallet) =>
          !pallet.shelfId &&
          pallet.groundPosition &&
          pallet.groundPosition[0] >= zone.minX &&
          pallet.groundPosition[0] <= zone.maxX &&
          pallet.groundPosition[1] >= zone.minZ &&
          pallet.groundPosition[1] <= zone.maxZ,
      );
      const [x, z] = nextFloorPositionInZone(zone, zoneItems.length + zoneBoxes.length + zonePallets.length);

      success = true;
      const movedItems = state.items.map((i) =>
        i.id === itemId
          ? {
              ...i,
              palletId: null,
              boxId: null,
              shelfId: null,
              shelfLevel: 0,
              shelfSlot: 0,
              groundPosition: [x, z] as [number, number],
              floorZoneId: zone.id,
              roomId: zone.roomId ?? state.activeRoomId,
              floorIndex: zone.floorIndex ?? state.activeFloorIndex,
              layer: 0,
              position: 0,
            }
          : i,
      );
      const moved = movedItems.find((i) => i.id === itemId);
      return {
        items: moved?.kind === 'coil' && moved.coilStackId ? layoutCoilStack(movedItems, moved.coilStackId) : movedItems,
        selectedItemId: itemId,
        selectedObjectType: 'item',
        itemInfoOpen: false,
        highlightedItemId: itemId,
        highlightedObjectType: 'item',
      };
    });
    return success;
  },

  movePalletToFloorZone: (palletId, targetZoneId) => {
    let success = false;
    set((state) => {
      const pallet = state.pallets.find((p) => p.id === palletId || p.name === palletId);
      const zone = state.floorZones.find((z) => z.id === targetZoneId || z.name === targetZoneId);
      if (!pallet || !zone) return state;

      const zoneItems = state.items.filter(
        (item) =>
          !item.palletId &&
          !item.boxId &&
          !item.shelfId &&
          item.groundPosition &&
          item.groundPosition[0] >= zone.minX &&
          item.groundPosition[0] <= zone.maxX &&
          item.groundPosition[1] >= zone.minZ &&
          item.groundPosition[1] <= zone.maxZ,
      );
      const zoneBoxes = state.boxes.filter(
        (box) =>
          !box.shelfId &&
          box.groundPosition &&
          box.groundPosition[0] >= zone.minX &&
          box.groundPosition[0] <= zone.maxX &&
          box.groundPosition[1] >= zone.minZ &&
          box.groundPosition[1] <= zone.maxZ,
      );
      const zonePallets = state.pallets.filter(
        (p) =>
          p.id !== pallet.id &&
          !p.shelfId &&
          p.groundPosition &&
          p.groundPosition[0] >= zone.minX &&
          p.groundPosition[0] <= zone.maxX &&
          p.groundPosition[1] >= zone.minZ &&
          p.groundPosition[1] <= zone.maxZ,
      );
      const [x, z] = nextFloorPositionInZone(zone, zoneItems.length + zoneBoxes.length + zonePallets.length);

      success = true;
      return {
        pallets: state.pallets.map((p) =>
          p.id === pallet.id
            ? {
                ...p,
                shelfId: null,
                shelfLevel: 0,
                position: 0,
                groundPosition: [x, z] as [number, number],
                floorZoneId: zone.id,
                roomId: zone.roomId ?? state.activeRoomId,
                floorIndex: zone.floorIndex ?? state.activeFloorIndex,
              }
            : p,
        ),
        boxes: state.boxes.map((box) =>
          box.parentPalletId === pallet.id
            ? {
                ...box,
                shelfId: null,
                roomId: zone.roomId ?? state.activeRoomId,
                floorIndex: zone.floorIndex ?? state.activeFloorIndex,
              }
            : box,
        ),
        items: state.items.map((item) =>
          item.palletId === pallet.id
            ? {
                ...item,
                shelfId: null,
                groundPosition: null,
                floorZoneId: null,
                roomId: zone.roomId ?? state.activeRoomId,
                floorIndex: zone.floorIndex ?? state.activeFloorIndex,
              }
            : item,
        ),
        selectedItemId: pallet.id,
        selectedObjectType: 'pallet',
        itemInfoOpen: false,
        highlightedItemId: pallet.id,
        highlightedObjectType: 'pallet',
      };
    });
    return success;
  },

  moveSelectedObjectToPosition: (position) => {
    let result: 'ok' | 'no-selection' | 'not-ground' | 'not-storage-zone' = 'no-selection';
    set((state) => {
      const scopedZones = state.floorZones.filter(
        (zone) => (zone.roomId ?? state.activeRoomId) === state.activeRoomId && (zone.floorIndex ?? 0) === state.activeFloorIndex,
      );
      const zone = getStorageZoneAtPosition(scopedZones, position);
      const selectedId = state.selectedItemId;
      const selectedType = state.selectedObjectType;

      if (state.selectedShelfId) {
        if (!zone) {
          result = 'not-storage-zone';
          return state;
        }
        const shelf = state.shelves.find((s) => s.id === state.selectedShelfId);
        if (!shelf) return state;
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          shelves: state.shelves.map((s) =>
            s.id === shelf.id
              ? {
                  ...s,
                  ...scopePatch(state),
                  position: [position[0], s.position[1], position[1]] as [number, number, number],
                }
              : s,
          ),
        };
      }

      if (!selectedId || !selectedType) return state;

      if (selectedType === 'sceneObject') {
        const sceneObject = state.sceneObjects.find((object) => object.id === selectedId);
        if (!sceneObject) return state;
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          sceneObjects: state.sceneObjects.map((object) =>
            object.id === sceneObject.id
              ? {
                  ...object,
                  ...scopePatch(state),
                  position: [position[0], state.activeFloorIndex * 3.2, position[1]] as [number, number, number],
                }
              : object,
          ),
        };
      }

      if (selectedType === 'zone') {
        const floorZone = state.floorZones.find((z) => z.id === selectedId);
        if (!floorZone) return state;
        const width = floorZone.maxX - floorZone.minX;
        const depth = floorZone.maxZ - floorZone.minZ;
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          floorZones: state.floorZones.map((z) =>
            z.id === floorZone.id
              ? {
                  ...z,
                  ...scopePatch(state),
                  minX: position[0] - width / 2,
                  maxX: position[0] + width / 2,
                  minZ: position[1] - depth / 2,
                  maxZ: position[1] + depth / 2,
                }
              : z,
          ),
        };
      }

      if (!zone) {
        result = 'not-storage-zone';
        return state;
      }

      if (selectedType === 'pallet') {
        const pallet = state.pallets.find((p) => p.id === selectedId);
        if (!pallet) return state;
        if (pallet.shelfId || !pallet.groundPosition) {
          result = 'not-ground';
          return state;
        }
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          pallets: state.pallets.map((p) =>
            p.id === pallet.id
              ? {
                  ...p,
                  ...scopePatch(state),
                  shelfId: null,
                  groundPosition: position,
                  floorZoneId: zone.id,
                }
              : p,
          ),
        };
      }

      if (selectedType === 'box') {
        const box = state.boxes.find((b) => b.id === selectedId);
        if (!box) return state;
        if (box.shelfId || box.parentPalletId || !box.groundPosition) {
          result = 'not-ground';
          return state;
        }
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          boxes: state.boxes.map((b) =>
            b.id === box.id
              ? {
                  ...b,
                  ...scopePatch(state),
                  shelfId: null,
                  parentPalletId: null,
                  groundPosition: position,
                }
              : b,
          ),
        };
      }

      if (selectedType === 'item') {
        const item = state.items.find((i) => i.id === selectedId);
        if (!item) return state;
        if (item.palletId || item.boxId || item.shelfId || !item.groundPosition) {
          result = 'not-ground';
          return state;
        }
        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        const movedItems = state.items.map((i) => {
          if (item.kind === 'coil' && item.coilStackId && i.coilStackId === item.coilStackId && i.groundPosition) {
            const dx = position[0] - item.groundPosition![0];
            const dz = position[1] - item.groundPosition![1];
            return {
              ...i,
              ...scopePatch(state),
              floorZoneId: zone.id,
              groundPosition: [i.groundPosition[0] + dx, i.groundPosition[1] + dz] as [number, number],
            };
          }
          return i.id === item.id
            ? {
                ...i,
                ...scopePatch(state),
                palletId: null,
                boxId: null,
                shelfId: null,
                groundPosition: position,
                floorZoneId: zone.id,
              }
            : i;
        });
        return {
          items: item.kind === 'coil' && item.coilStackId ? layoutCoilStack(movedItems, item.coilStackId) : movedItems,
        };
      }

      return state;
    });
    return result;
  },

  moveSelectedObjectToShelfSlot: (targetShelfId, level, shelfSlot) => {
    let result: 'ok' | 'no-selection' | 'not-supported' | 'not-found' | 'occupied' | 'no-space' | 'too-tall' = 'no-selection';
    set((state) => {
      const shelf = state.shelves.find((s) => s.id === targetShelfId);
      if (!shelf || level < 0 || level >= shelf.beamTiers || shelfSlot < 0 || shelfSlot >= getShelfSlotCount(shelf)) {
        result = 'not-found';
        return state;
      }

      const selectedId = state.selectedItemId;
      const selectedType = state.selectedObjectType;
      if (!selectedId || !selectedType) return state;
      if (selectedType === 'shelf' || selectedType === 'zone') {
        result = 'not-supported';
        return state;
      }

      const slotHasPallet = state.pallets.some(
        (p) => p.id !== selectedId && p.shelfId === shelf.id && p.shelfLevel === level && p.position === shelfSlot,
      );
      const slotHasDirectBox = state.boxes.some(
        (b) =>
          b.id !== selectedId &&
          !b.parentPalletId &&
          b.shelfId === shelf.id &&
          b.shelfLevel === level &&
          b.position === shelfSlot,
      );
      const directItemsInSlot = state.items.filter(
        (i) =>
          i.id !== selectedId &&
          !i.palletId &&
          !i.boxId &&
          i.shelfId === shelf.id &&
          (i.shelfLevel ?? 0) === level &&
          (i.shelfSlot ?? 0) === shelfSlot,
      );

      if (selectedType === 'pallet') {
        const pallet = state.pallets.find((p) => p.id === selectedId);
        if (!pallet) {
          result = 'not-found';
          return state;
        }
        if (slotHasPallet || slotHasDirectBox || directItemsInSlot.length > 0) {
          result = 'occupied';
          return state;
        }

        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          pallets: state.pallets.map((p) =>
            p.id === pallet.id
              ? {
                  ...p,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  shelfId: shelf.id,
                  shelfLevel: level,
                  position: shelfSlot,
                  groundPosition: null,
                  floorZoneId: null,
                  sizeW: getShelfPalletSlotWidth(shelf),
                  sizeD: Math.min(PALLET_DEPTH_M, getShelfPalletSlotDepth(shelf) * 0.94),
                }
              : p,
          ),
          boxes: state.boxes.map((b) =>
            b.parentPalletId === pallet.id
              ? {
                  ...b,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  shelfId: shelf.id,
                  shelfLevel: level,
                  groundPosition: null,
                }
              : b,
          ),
          items: state.items.map((i) =>
            i.palletId === pallet.id
              ? {
                  ...i,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  groundPosition: null,
                  floorZoneId: null,
                }
              : i,
          ),
          selectedItemId: pallet.id,
          selectedObjectType: 'pallet',
          itemInfoOpen: false,
          highlightedItemId: pallet.id,
          highlightedObjectType: 'pallet',
        };
      }

      if (selectedType === 'box') {
        const box = state.boxes.find((b) => b.id === selectedId);
        if (!box) {
          result = 'not-found';
          return state;
        }
        if (slotHasPallet || slotHasDirectBox || directItemsInSlot.length > 0) {
          result = 'occupied';
          return state;
        }

        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          boxes: state.boxes.map((b) =>
            b.id === box.id
              ? {
                  ...b,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  shelfId: shelf.id,
                  shelfLevel: level,
                  position: shelfSlot,
                  parentPalletId: null,
                  groundPosition: null,
                }
              : b,
          ),
          items: state.items.map((i) =>
            i.boxId === box.id
              ? {
                  ...i,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  groundPosition: null,
                  floorZoneId: null,
                }
              : i,
          ),
          selectedItemId: box.id,
          selectedObjectType: 'box',
          itemInfoOpen: false,
          highlightedItemId: box.id,
          highlightedObjectType: 'box',
        };
      }

      if (selectedType === 'item') {
        const item = state.items.find((i) => i.id === selectedId);
        if (!item) {
          result = 'not-found';
          return state;
        }
        if (slotHasPallet || slotHasDirectBox) {
          result = 'occupied';
          return state;
        }

        const stackName = normalizeStackName(item.name);
        const stackTarget = stackName
          ? directItemsInSlot.find(
              (i) => normalizeStackName(i.name) === stackName && (i.kind ?? 'product') === (item.kind ?? 'product'),
            )
          : null;

        if (stackTarget) {
          pushWarehouseUndoSnapshot(state);
          result = 'ok';
          const addedQuantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
          return {
            items: state.items
              .filter((i) => i.id !== item.id)
              .map((i) =>
                i.id === stackTarget.id
                  ? { ...i, quantity: Math.max(1, Math.floor(Number(i.quantity) || 1)) + addedQuantity }
                  : i,
              ),
            selectedItemId: stackTarget.id,
            selectedObjectType: 'item',
            itemInfoOpen: false,
            highlightedItemId: stackTarget.id,
            highlightedObjectType: 'item',
          };
        }

        const slot = findSlot(directItemsInSlot);
        if (!slot) {
          result = 'no-space';
          return state;
        }
        if (
          slot.layer * (item.sizeH + ITEM_LAYER_GAP_M) + item.sizeH >
          Math.max(MIN_ITEM_DIM_M, getShelfLevelHeight(shelf, level) - SHELF_BEAM_H_M)
        ) {
          result = 'too-tall';
          return state;
        }

        pushWarehouseUndoSnapshot(state);
        result = 'ok';
        return {
          items: state.items.map((i) =>
            i.id === item.id
              ? {
                  ...i,
                  palletId: null,
                  boxId: null,
                  shelfId: shelf.id,
                  shelfLevel: level,
                  shelfSlot,
                  roomId: shelf.roomId ?? state.activeRoomId,
                  floorIndex: shelf.floorIndex ?? state.activeFloorIndex,
                  groundPosition: null,
                  floorZoneId: null,
                  layer: slot.layer,
                  position: slot.position,
                }
              : i,
          ),
          selectedItemId: item.id,
          selectedObjectType: 'item',
          itemInfoOpen: false,
          highlightedItemId: item.id,
          highlightedObjectType: 'item',
        };
      }

      result = 'not-supported';
      return state;
    });
    return result;
  },

  setTool: (tool) =>
    set((state) => ({
      selectedTool: tool,
      selectedShelfId: tool === 'move' ? state.selectedShelfId : null,
      selectedItemId: tool === 'move' ? state.selectedItemId : null,
      selectedObjectType: tool === 'move' ? state.selectedObjectType : null,
      itemInfoOpen: tool === 'move' ? state.itemInfoOpen : false,
      addItemTargetPalletId: null,
      highlightedItemId: null,
      highlightedObjectType: null,
      userLocationPickMode: false,
      zoneDrawFirstCorner: null,
      zoneDrawCurrentPoint: null,
    })),

  setSelectedZoneKind: (k) => set({ selectedZoneKind: k }),

  addFloorZoneFromCorners: (a, b) =>
    set((state) => {
      const minX = Math.min(a[0], b[0]);
      const maxX = Math.max(a[0], b[0]);
      const minZ = Math.min(a[1], b[1]);
      const maxZ = Math.max(a[1], b[1]);
      if (maxX - minX < 0.35 || maxZ - minZ < 0.35) return { zoneDrawFirstCorner: null };
      pushWarehouseUndoSnapshot(state);
      return {
        floorZones: [
          ...state.floorZones,
          {
            id: genId(),
            kind: state.selectedZoneKind,
            ...scopePatch(state),
            minX,
            maxX,
            minZ,
            maxZ,
          },
        ],
        zoneDrawFirstCorner: null,
        zoneDrawCurrentPoint: null,
      };
    }),

  removeFloorZone: (id) =>
    set((state) => {
      if (!state.floorZones.some((z) => z.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      return {
        floorZones: state.floorZones.filter((z) => z.id !== id),
        selectedItemId: state.selectedItemId === id ? null : state.selectedItemId,
        selectedObjectType: state.selectedItemId === id ? null : state.selectedObjectType,
        itemInfoOpen: state.selectedItemId === id ? false : state.itemInfoOpen,
        highlightedItemId: state.highlightedItemId === id ? null : state.highlightedItemId,
        highlightedObjectType: state.highlightedItemId === id ? null : state.highlightedObjectType,
      };
    }),

  undoLastChange: () => {
    const snapshot = undoStack.pop();
    if (!snapshot) return false;
    setNextIdCounter(snapshot.nextId);
    set({
      shelves: snapshot.shelves,
      pallets: snapshot.pallets,
      boxes: snapshot.boxes,
      items: snapshot.items,
      layerAddTargetByPallet: snapshot.layerAddTargetByPallet,
      pendingItemDims: snapshot.pendingItemDims ?? getDefaultPendingItemDims(),
      floorZones: snapshot.floorZones ?? [],
      floorPlan: normalizeFloorPlan(snapshot.floorPlan),
      rooms: snapshot.rooms && snapshot.rooms.length > 0 ? snapshot.rooms : [DEFAULT_ROOM],
      activeRoomId: snapshot.activeRoomId || DEFAULT_ROOM.id,
      activeFloorIndex: Math.max(0, Math.floor(Number(snapshot.activeFloorIndex) || 0)),
      sceneObjects: snapshot.sceneObjects ?? [],
      gpsHome: snapshot.gpsHome ?? null,
      selectedShelfId: null,
      selectedItemId: null,
      selectedObjectType: null,
      itemInfoOpen: false,
      highlightedItemId: null,
      highlightedObjectType: null,
      mobileInfoPanelOpen: false,
      addItemTargetPalletId: null,
      userLocationPickMode: false,
      navigationUserPosition: null,
      navigationTargetPosition: null,
      zoneDrawFirstCorner: null,
      zoneDrawCurrentPoint: null,
    });
    return true;
  },

  updateFloorZoneFields: (id, fields) =>
    set((state) => ({
      floorZones: state.floorZones.map((z) => (z.id === id ? { ...z, ...fields } : z)),
    })),

  setZoneDrawFirstCorner: (corner) => set({ zoneDrawFirstCorner: corner, zoneDrawCurrentPoint: corner }),
  setZoneDrawCurrentPoint: (point) => set({ zoneDrawCurrentPoint: point }),
  selectShelf: (id) => set({ selectedShelfId: id, selectedItemId: null, selectedObjectType: null, itemInfoOpen: false }),
  selectItem: (id, type = 'item', openInfo) =>
    set((state) => ({
      selectedShelfId: null,
      selectedItemId: id,
      selectedObjectType: id ? type : null,
      itemInfoOpen:
        state.selectedTool === 'move' || state.selectedTool === 'rotate' || type === 'sceneObject'
          ? false
          : (openInfo ?? type === 'item')
            ? Boolean(id)
            : false,
      highlightedItemId: id,
      highlightedObjectType: id ? type : null,
    })),
  highlightItem: (id, type = 'item') => set({ highlightedItemId: id, highlightedObjectType: id ? type : null }),

  setUserLocationPickMode: (v) => set({ userLocationPickMode: v }),

  setNavigationUserPosition: (pos) =>
    set({ navigationUserPosition: pos, userLocationPickMode: false }),

  setNavigationTargetFromItem: (itemId, type = 'item') =>
    set((state) => {
      if (!itemId) return { navigationTargetPosition: null };
      if (type === 'zone') {
        const zone = state.floorZones.find((z) => z.id === itemId || z.name === itemId);
        if (!zone) return { navigationTargetPosition: null };
        return { navigationTargetPosition: [(zone.minX + zone.maxX) / 2, (zone.minZ + zone.maxZ) / 2] as [number, number] };
      }
      if (type === 'shelf') {
        const shelf = state.shelves.find((s) => s.id === itemId || s.name === itemId);
        if (!shelf) return { navigationTargetPosition: null };
        return { navigationTargetPosition: [shelf.position[0], shelf.position[2]] as [number, number] };
      }
      if (type === 'pallet') {
        const pallet = state.pallets.find((p) => p.id === itemId || p.name === itemId);
        if (pallet && !pallet.shelfId && pallet.groundPosition) {
          return { navigationTargetPosition: [pallet.groundPosition[0], pallet.groundPosition[1]] as [number, number] };
        }
        const shelf = pallet ? state.shelves.find((s) => s.id === pallet.shelfId) : null;
        if (!pallet || !shelf) return { navigationTargetPosition: null };
        const localX = getShelfPalletSlotX(shelf, pallet.position);
        const localZ = getShelfPalletSlotZ(shelf, pallet.position);
        const c = Math.cos(shelf.rotation);
        const s = Math.sin(shelf.rotation);
        return {
          navigationTargetPosition: [
            shelf.position[0] + localX * c + localZ * s,
            shelf.position[2] - localX * s + localZ * c,
          ] as [number, number],
        };
      }
      if (type === 'box') {
        const box = state.boxes.find((b) => b.id === itemId);
        const xz = box ? getBoxWorldXZ(box, state.shelves, state.pallets) : null;
        if (!xz) return { navigationTargetPosition: null };
        return { navigationTargetPosition: [xz[0], xz[1]] as [number, number] };
      }
      const item = state.items.find((i) => i.id === itemId);
      if (!item) return { navigationTargetPosition: null };
      const box = item.boxId ? state.boxes.find((b) => b.id === item.boxId) : undefined;
      const xz = box
        ? getBoxWorldXZ(box, state.shelves, state.pallets)
        : getItemWorldXZ(item, state.shelves, state.pallets, state.items);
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
    set((state) => {
      if (!state.shelves.some((s) => s.id === id)) return state;
      pushWarehouseUndoSnapshot(state);
      return {
        shelves: state.shelves.map((s) => (s.id === id ? { ...s, rotation: s.rotation + Math.PI / 2 } : s)),
      };
    }),

  rotateObject: (id, type) =>
    set((state) => {
      const nextRotation = (rotation?: number) => (Number(rotation) || 0) + Math.PI / 2;
      if (type === 'shelf') {
        if (!state.shelves.some((s) => s.id === id)) return state;
        pushWarehouseUndoSnapshot(state);
        return {
          shelves: state.shelves.map((s) => (s.id === id ? { ...s, rotation: nextRotation(s.rotation) } : s)),
        };
      }
      if (type === 'pallet') {
        if (!state.pallets.some((p) => p.id === id)) return state;
        pushWarehouseUndoSnapshot(state);
        return {
          pallets: state.pallets.map((p) => (p.id === id ? { ...p, rotation: nextRotation(p.rotation) } : p)),
        };
      }
      if (type === 'box') {
        if (!state.boxes.some((b) => b.id === id)) return state;
        pushWarehouseUndoSnapshot(state);
        return {
          boxes: state.boxes.map((b) => (b.id === id ? { ...b, rotation: nextRotation(b.rotation) } : b)),
        };
      }
      if (type === 'item') {
        if (!state.items.some((i) => i.id === id)) return state;
        pushWarehouseUndoSnapshot(state);
        return {
          items: state.items.map((i) => (i.id === id ? { ...i, rotation: nextRotation(i.rotation) } : i)),
        };
      }
      if (type === 'sceneObject') {
        if (!state.sceneObjects.some((object) => object.id === id)) return state;
        pushWarehouseUndoSnapshot(state);
        return {
          sceneObjects: state.sceneObjects.map((object) =>
            object.id === id ? { ...object, rotation: nextRotation(object.rotation) } : object,
          ),
        };
      }
      return state;
    }),

  setObjectRotation: (id, type, rotation, saveUndo = false) =>
    set((state) => {
      const nextRotation = Number.isFinite(rotation) ? rotation : 0;
      const maybePushUndo = () => {
        if (saveUndo) pushWarehouseUndoSnapshot(state);
      };
      if (type === 'shelf') {
        if (!state.shelves.some((s) => s.id === id)) return state;
        maybePushUndo();
        return {
          shelves: state.shelves.map((s) => (s.id === id ? { ...s, rotation: nextRotation } : s)),
        };
      }
      if (type === 'pallet') {
        if (!state.pallets.some((p) => p.id === id)) return state;
        maybePushUndo();
        return {
          pallets: state.pallets.map((p) => (p.id === id ? { ...p, rotation: nextRotation } : p)),
        };
      }
      if (type === 'box') {
        if (!state.boxes.some((b) => b.id === id)) return state;
        maybePushUndo();
        return {
          boxes: state.boxes.map((b) => (b.id === id ? { ...b, rotation: nextRotation } : b)),
        };
      }
      if (type === 'item') {
        if (!state.items.some((i) => i.id === id)) return state;
        maybePushUndo();
        return {
          items: state.items.map((i) => (i.id === id ? { ...i, rotation: nextRotation } : i)),
        };
      }
      if (type === 'sceneObject') {
        if (!state.sceneObjects.some((object) => object.id === id)) return state;
        maybePushUndo();
        return {
          sceneObjects: state.sceneObjects.map((object) =>
            object.id === id ? { ...object, rotation: nextRotation } : object,
          ),
        };
      }
      return state;
    }),

  applyServerSnapshot: (snap) => {
    undoStack.length = 0;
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
            name: typeof z.name === 'string' ? z.name : undefined,
            kind: z.kind as FloorZoneKind,
            roomId: typeof z.roomId === 'string' ? z.roomId : DEFAULT_ROOM.id,
            floorIndex: Math.max(0, Math.floor(Number(z.floorIndex) || 0)),
            minX: Number(z.minX),
            maxX: Number(z.maxX),
            minZ: Number(z.minZ),
            maxZ: Number(z.maxZ),
          }))
          .filter((z) => [z.minX, z.maxX, z.minZ, z.maxZ].every((n) => Number.isFinite(n)))
      : [];

    const normalizedShelves = Array.isArray(snap.shelves)
      ? snap.shelves.map((s) => {
          const beamTiers = clamp(Math.floor(Number(s.beamTiers) || 1), 1, 14);
          const levelHeight = clamp(Number(s.levelHeight) || 1.8, 0.55, 3.5);
          const rackType = (RACK_TYPE_ORDER.includes(s.rackType) ? s.rackType : 'r1300') as RackType;
          return {
            ...s,
            roomId: typeof s.roomId === 'string' ? s.roomId : DEFAULT_ROOM.id,
            floorIndex: Math.max(0, Math.floor(Number(s.floorIndex) || 0)),
            beamTiers,
            levelHeight,
            rackType,
            levelHeights: normalizeShelfLevelHeights({
              beamTiers,
              levelHeight,
              levelHeights: Array.isArray(s.levelHeights) ? s.levelHeights : undefined,
            }),
            levelLoadLimitsKg: normalizeShelfLevelLoads({
              beamTiers,
              rackType,
              levelLoadLimitsKg: Array.isArray(s.levelLoadLimitsKg) ? s.levelLoadLimitsKg : undefined,
            }),
            rotation: Number(s.rotation) || 0,
            width: clamp(Number(s.width) || BEAM_LENGTH_M, MIN_SHELF_LENGTH_M, MAX_SHELF_LENGTH_M),
            depth: clamp(Number(s.depth) || PALLET_DEPTH_M, MIN_SHELF_DEPTH_M, MAX_SHELF_DEPTH_M),
          };
        })
      : [];
    const normalizedPallets: Pallet[] = Array.isArray(snap.pallets)
      ? snap.pallets.map((p, index): Pallet => ({
          ...p,
          name: normalizePalletName(p.name, index),
          shelfId: typeof p.shelfId === 'string' ? p.shelfId : null,
          roomId: typeof p.roomId === 'string' ? p.roomId : normalizedShelves.find((s) => s.id === p.shelfId)?.roomId ?? DEFAULT_ROOM.id,
          floorIndex: Math.max(0, Math.floor(Number(p.floorIndex ?? normalizedShelves.find((s) => s.id === p.shelfId)?.floorIndex) || 0)),
          groundPosition: Array.isArray(p.groundPosition) ? p.groundPosition : null,
          floorZoneId: typeof p.floorZoneId === 'string' ? p.floorZoneId : null,
          condition: p.condition === 'damaged' ? 'damaged' : 'normal',
          sizeW: Number(p.sizeW) || PALLET_SLOT_X,
          sizeD: Number(p.sizeD) || PALLET_DEPTH_M,
          sizeH: Number(p.sizeH) || PALLET_H,
          deckCount: clamp(
            Math.round(Number(p.deckCount) || DEFAULT_PALLET_DECK_COUNT),
            MIN_PALLET_DECK_COUNT,
            MAX_PALLET_DECK_COUNT,
          ),
          weightKg: Number.isFinite(Number(p.weightKg)) ? Math.max(0, Number(p.weightKg)) : 10,
          rotation: Number(p.rotation) || 0,
        }))
      : [];
    const rawBoxes: Box[] = Array.isArray(snap.boxes)
      ? snap.boxes.map((b): Box => ({
          ...b,
          shelfId: b.shelfId ?? null,
          roomId: typeof b.roomId === 'string' ? b.roomId : (b.shelfId ? normalizedShelves.find((s) => s.id === b.shelfId)?.roomId : DEFAULT_ROOM.id) ?? DEFAULT_ROOM.id,
          floorIndex: Math.max(0, Math.floor(Number(b.floorIndex ?? (b.shelfId ? normalizedShelves.find((s) => s.id === b.shelfId)?.floorIndex : 0)) || 0)),
          groundPosition: Array.isArray(b.groundPosition) ? b.groundPosition : null,
          condition: b.condition === 'damaged' ? 'damaged' : 'normal',
          rotation: Number(b.rotation) || 0,
        }))
      : [];
    const rawItems = Array.isArray(snap.items) ? snap.items : [];
    const itemCountsByBoxId = new Map<string, number>();
    rawItems.forEach((i) => {
      if (!i.boxId) return;
      itemCountsByBoxId.set(i.boxId, (itemCountsByBoxId.get(i.boxId) ?? 0) + 1);
    });
    const technicalGroundBoxIds = new Set(
      rawBoxes
        .filter(
          (b) =>
            !b.shelfId &&
            b.groundPosition &&
            /^Коробка\s+\d+$/i.test(String(b.name).trim()) &&
            (itemCountsByBoxId.get(b.id) ?? 0) > 0,
        )
        .map((b) => b.id),
    );
    const boxesById = new Map(rawBoxes.map((b) => [b.id, b]));
    const shelvesById = new Map(normalizedShelves.map((s) => [s.id, s]));
    const normalizedItems: WarehouseItem[] = rawItems
      ? rawItems.map((i): WarehouseItem => ({
          ...i,
          name: ONE_C_ID_PLACEHOLDER_RE.test(String(i.name ?? '').trim()) ? '' : i.name,
          roomId:
            typeof i.roomId === 'string'
              ? i.roomId
              : i.boxId
                ? boxesById.get(i.boxId)?.roomId ?? DEFAULT_ROOM.id
                : i.palletId
                  ? normalizedPallets.find((p) => p.id === i.palletId)?.roomId ?? DEFAULT_ROOM.id
                  : i.shelfId
                    ? shelvesById.get(i.shelfId)?.roomId ?? DEFAULT_ROOM.id
                  : DEFAULT_ROOM.id,
          floorIndex: Math.max(
            0,
            Math.floor(
              Number(
                i.floorIndex ??
                  (i.boxId
                    ? boxesById.get(i.boxId)?.floorIndex
                    : i.palletId
                      ? normalizedPallets.find((p) => p.id === i.palletId)?.floorIndex
                      : i.shelfId
                        ? shelvesById.get(i.shelfId)?.floorIndex
                      : 0),
              ) || 0,
            ),
          ),
          kind: i.kind === 'coil' ? 'coil' : 'product',
          coilStackId: i.kind === 'coil' ? i.coilStackId ?? i.id : null,
          boxId: i.boxId && technicalGroundBoxIds.has(i.boxId) ? null : i.boxId,
          shelfId: i.shelfId ?? null,
          shelfLevel: Math.max(0, Math.floor(Number(i.shelfLevel) || 0)),
          shelfSlot: Math.max(0, Math.floor(Number(i.shelfSlot) || 0)),
          groundPosition:
            Array.isArray(i.groundPosition)
              ? i.groundPosition
              : i.boxId && technicalGroundBoxIds.has(i.boxId)
                ? boxesById.get(i.boxId)?.groundPosition ?? null
                : null,
          floorZoneId: typeof i.floorZoneId === 'string' ? i.floorZoneId : null,
          rotation: Number(i.rotation) || 0,
        }))
      : [];
    const normalizedBoxes = rawBoxes.filter((b) => !technicalGroundBoxIds.has(b.id));
    const rooms: WarehouseRoom[] = Array.isArray(snap.rooms) && snap.rooms.length > 0
      ? snap.rooms
          .filter((room) => room && typeof room.id === 'string')
          .map((room) => ({
            id: String(room.id),
            name: String(room.name || 'Помещение').slice(0, 80),
            floors: clamp(Math.floor(Number(room.floors) || 1), 1, 12),
          }))
      : [DEFAULT_ROOM];
    const activeRoom = rooms.find((room) => room.id === snap.activeRoomId) ?? rooms[0];
    const activeFloorIndex = clamp(Math.floor(Number(snap.activeFloorIndex) || 0), 0, activeRoom.floors - 1);
    const sceneObjects: WarehouseSceneObject[] = Array.isArray(snap.sceneObjects)
      ? snap.sceneObjects
          .filter((object) => object && typeof object.id === 'string' && SCENE_OBJECT_KINDS.includes(object.kind))
          .map((object) => ({
            id: String(object.id),
            kind: object.kind,
            name: String(object.name || SCENE_OBJECT_LABELS[object.kind]).slice(0, 80),
            roomId: rooms.some((room) => room.id === object.roomId) ? object.roomId : activeRoom.id,
            floorIndex: clamp(Math.floor(Number(object.floorIndex) || 0), 0, (rooms.find((room) => room.id === object.roomId)?.floors ?? activeRoom.floors) - 1),
            position: Array.isArray(object.position)
              ? [Number(object.position[0]) || 0, Number(object.position[1]) || 0, Number(object.position[2]) || 0]
              : [0, 0, 0],
            rotation: Number(object.rotation) || 0,
            scale: Array.isArray(object.scale)
              ? [Number(object.scale[0]) || 1, Number(object.scale[1]) || 1, Number(object.scale[2]) || 1]
              : [1, 1, 1],
          }))
      : [];

    set({
      shelves: normalizedShelves,
      pallets: normalizedPallets,
      boxes: normalizedBoxes,
      items: normalizedItems,
      layerAddTargetByPallet:
        snap.layerAddTargetByPallet && typeof snap.layerAddTargetByPallet === 'object'
          ? snap.layerAddTargetByPallet
          : {},
      pendingItemDims: pending,
      floorZones,
      floorPlan: normalizeFloorPlan(snap.floorPlan),
      rooms,
      activeRoomId: activeRoom.id,
      activeFloorIndex,
      sceneObjects,
      gpsHome: Array.isArray(snap.gpsHome) ? snap.gpsHome : null,
      selectedShelfId: null,
      selectedItemId: null,
      selectedObjectType: null,
      itemInfoOpen: false,
      highlightedItemId: null,
      highlightedObjectType: null,
      addItemTargetPalletId: null,
      mobileInfoPanelOpen: false,
      userLocationPickMode: false,
      navigationUserPosition: null,
      navigationTargetPosition: null,
      zoneDrawFirstCorner: null,
      zoneDrawCurrentPoint: null,
    });
  },

  resetWarehouse: () => {
    undoStack.length = 0;
    setNextIdCounter(1);
    set({
      shelves: [],
      pallets: [],
      boxes: [],
      items: [],
      layerAddTargetByPallet: {},
      pendingItemDims: getDefaultPendingItemDims(),
      selectedTool: 'select',
      cameraViewMode: 'overview',
      selectedShelfId: null,
      selectedItemId: null,
      selectedObjectType: null,
      itemInfoOpen: false,
      highlightedItemId: null,
      highlightedObjectType: null,
      addItemTargetPalletId: null,
      mobileInfoPanelOpen: false,
      userLocationPickMode: false,
      navigationUserPosition: null,
      navigationTargetPosition: null,
      gpsHome: null,
      gpsCurrent: null,
      floorZones: [],
      floorPlan: DEFAULT_FLOOR_PLAN,
      rooms: [DEFAULT_ROOM],
      activeRoomId: DEFAULT_ROOM.id,
      activeFloorIndex: 0,
      sceneObjects: [],
      selectedSceneObjectKind: 'wall',
      zoneDrawFirstCorner: null,
      zoneDrawCurrentPoint: null,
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

/** Вытащить id товара из URL (путь или query) */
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
    const publicItemMatch = u.pathname.match(/\/public\/item\/([^/?#]+)/i);
    if (publicItemMatch) {
      const id = normalizeQrId(decodeURIComponent(publicItemMatch[1]));
      if (id) {
        return {
          kind: 'item',
          id,
          embedded: {
            id,
            name: id,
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
  item: { id: string; name?: string },
  companyId?: number | null,
): string {
  const name = String(item.name || item.id).trim();
  if (!name || ONE_C_ID_PLACEHOLDER_RE.test(name)) return '';
  if (typeof window === 'undefined') return name;
  const companyQuery = companyId ? `?companyId=${encodeURIComponent(String(companyId))}` : '';
  return `${window.location.origin}/public/item/${encodeURIComponent(name)}${companyQuery}`;
}

/** Предпросмотр QR до сохранения товара на палету */
export function buildDraftItemQrPayload(p: {
  name: string;
}): string {
  return p.name.trim();
}
