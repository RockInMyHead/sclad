import Database from 'better-sqlite3';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { initWarehouseSchema, saveWarehouseState } from '../src/warehouse.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const defaultDbPath = resolve(__dirname, '../data/warehouse.db');

function argValue(name, fallback = '') {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

const dbPath = resolve(argValue('db', process.env.WAREHOUSE_DB || defaultDbPath));
const requestedCompanyId = Number(argValue('company-id', process.env.COMPANY_ID || '1'));
const createCompanyName = argValue('create-company-name', process.env.CREATE_COMPANY_NAME || '');

if (!existsSync(dbPath)) {
  console.error(`Database not found: ${dbPath}`);
  process.exit(1);
}

const db = new Database(dbPath);
initWarehouseSchema(db);

let company =
  db.prepare('SELECT id, name FROM companies WHERE id = ?').get(requestedCompanyId) ||
  db.prepare("SELECT id, name FROM companies WHERE name = 'Умный склад' ORDER BY id LIMIT 1").get();

if (!company) {
  if (!createCompanyName.trim()) {
    console.error('Company not found. Pass --company-id=<id> or --create-company-name=<name>.');
    process.exit(1);
  }
  const existingByName = db.prepare('SELECT id, name FROM companies WHERE name = ? ORDER BY id LIMIT 1').get(createCompanyName.trim());
  if (existingByName) {
    company = existingByName;
  } else {
    const cols = db.prepare("PRAGMA table_info('companies')").all().map((col) => col.name);
    const features = JSON.stringify({
      shelves: true,
      zones: true,
      pallets: true,
      boxes: true,
      items: true,
      coils: true,
      scanner: true,
      navigation: true,
      aiChat: true,
      aiAssessment: true,
      openclawAgent: true,
      oneCIntegration: false,
    });
    if (cols.includes('profile') && cols.includes('description') && cols.includes('manager') && cols.includes('features')) {
      const result = db
        .prepare('INSERT INTO companies (name, profile, description, manager, features) VALUES (?, ?, ?, ?, ?)')
        .run(createCompanyName.trim(), 'Демонстрация', 'Витринный склад администратора с заполненной 3D-сценой', 'Администратор', features);
      company = { id: result.lastInsertRowid, name: createCompanyName.trim() };
    } else {
      const result = db.prepare('INSERT INTO companies (name) VALUES (?)').run(createCompanyName.trim());
      company = { id: result.lastInsertRowid, name: createCompanyName.trim() };
    }
  }
}

const roomId = 'demo_room_main';
const secondRoomId = 'demo_room_yard';
const now = new Date().toISOString();
let idSeq = 1000;
const id = (prefix) => `demo_${prefix}_${idSeq++}`;

const shelves = [
  { id: id('shelf'), name: 'Стеллаж A1 - приемка', roomId, floorIndex: 0, position: [-11, 0, -8], rotation: 0, beamTiers: 4, levelHeight: 1.55, rackType: 'r1850', width: 5.8, depth: 1.25 },
  { id: id('shelf'), name: 'Стеллаж A2 - приемка', roomId, floorIndex: 0, position: [-11, 0, -3], rotation: 0, beamTiers: 4, levelHeight: 1.55, rackType: 'r1850', width: 5.8, depth: 1.25 },
  { id: id('shelf'), name: 'Стеллаж B1 - основное хранение', roomId, floorIndex: 0, position: [0, 0, -8], rotation: 0, beamTiers: 5, levelHeight: 1.45, rackType: 'r2200', width: 7.2, depth: 1.35 },
  { id: id('shelf'), name: 'Стеллаж B2 - основное хранение', roomId, floorIndex: 0, position: [0, 0, -3], rotation: 0, beamTiers: 5, levelHeight: 1.45, rackType: 'r2200', width: 7.2, depth: 1.35 },
  { id: id('shelf'), name: 'Стеллаж C1 - мелкоштучка', roomId, floorIndex: 0, position: [10.5, 0, -7], rotation: Math.PI / 2, beamTiers: 6, levelHeight: 1.05, rackType: 'r1300', width: 4.4, depth: 1.0 },
  { id: id('shelf'), name: 'Стеллаж C2 - резерв', roomId, floorIndex: 1, position: [-6, 0, -5], rotation: 0, beamTiers: 4, levelHeight: 1.35, rackType: 'r1550', width: 5.0, depth: 1.15 },
];

const pallets = [];
for (const shelf of shelves.slice(0, 5)) {
  const perShelf = shelf.id === shelves[4].id ? 4 : 6;
  for (let index = 0; index < perShelf; index += 1) {
    pallets.push({
      id: id('pallet'),
      name: `Палета ${shelf.name.split(' ')[1]}-${index + 1}`,
      roomId: shelf.roomId,
      floorIndex: shelf.floorIndex,
      shelfId: shelf.id,
      shelfLevel: index % Math.min(3, shelf.beamTiers),
      position: Math.floor(index / Math.min(3, shelf.beamTiers)),
      condition: index === 4 && shelf.id === shelves[2].id ? 'damaged' : 'normal',
      sizeW: 0.78,
      sizeD: Math.min(1.2, shelf.depth * 0.94),
      sizeH: 0.145,
    });
  }
}

const boxes = [
  { id: id('box'), name: 'BOX-ACC-001', roomId, floorIndex: 0, shelfId: shelves[4].id, shelfLevel: 1, position: 1, groundPosition: null, sizeW: 0.48, sizeD: 0.42, sizeH: 0.36, color: '#d97706', condition: 'normal', parentPalletId: null },
  { id: id('box'), name: 'BOX-RETURN-017', roomId, floorIndex: 0, shelfId: shelves[1].id, shelfLevel: 2, position: 1, groundPosition: null, sizeW: 0.52, sizeD: 0.48, sizeH: 0.38, color: '#ea580c', condition: 'damaged', parentPalletId: null },
  { id: id('box'), name: 'Коробка: расходники', roomId, floorIndex: 0, shelfId: null, shelfLevel: 0, position: 0, groundPosition: [7.5, 4.8], sizeW: 0.8, sizeD: 0.65, sizeH: 0.55, color: '#ca8a04', condition: 'normal', parentPalletId: null },
  { id: id('box'), name: 'Коробка: карантин', roomId, floorIndex: 0, shelfId: null, shelfLevel: 0, position: 0, groundPosition: [10.2, 4.6], sizeW: 0.75, sizeD: 0.65, sizeH: 0.5, color: '#b91c1c', condition: 'damaged', parentPalletId: null },
];

const items = [
  ['00-1001', 'Гидравлический насос', pallets[0]?.id, null, 0, 0, '#2563eb', 0.36, 0.52, 0.28, 18],
  ['00-1002', 'Редуктор сборочный', pallets[0]?.id, null, 0, 1, '#0f766e', 0.42, 0.55, 0.3, 24],
  ['00-1003', 'Электродвигатель 5.5 кВт', pallets[1]?.id, null, 0, 0, '#7c3aed', 0.5, 0.58, 0.34, 38],
  ['00-1004', 'Комплект крепежа M12', null, boxes[0].id, 0, 0, '#f97316', 0.18, 0.24, 0.16, 4],
  ['00-1005', 'Возврат поставщику', null, boxes[1].id, 0, 0, '#ef4444', 0.32, 0.4, 0.25, 8],
  ['00-1006', 'Датчик давления', null, boxes[2].id, 0, 0, '#0ea5e9', 0.16, 0.18, 0.12, 1],
  ['00-1007', 'Панель управления', pallets[5]?.id, null, 1, 0, '#334155', 0.62, 0.55, 0.2, 12],
  ['00-1008', 'Кабель силовой бухта', null, null, 0, 0, '#16a34a', 0.7, 0.7, 0.28, 32, [-3.8, 5.4]],
  ['00-1009', 'Упаковочная пленка', null, null, 0, 0, '#eab308', 0.58, 0.58, 0.9, 16, [-2.5, 5.5]],
  ['00-1010', 'Набор инструмента', pallets[8]?.id, null, 0, 0, '#0284c7', 0.42, 0.5, 0.22, 9],
].map(([name, description, palletId, boxId, layer, position, color, sizeW, sizeD, sizeH, weightKg, groundPosition]) => ({
  id: id('item'),
  name,
  description,
  color,
  kind: 'product',
  coilStackId: null,
  roomId,
  floorIndex: 0,
  sizeW,
  sizeD,
  sizeH,
  weightKg,
  quantity: 1,
  createdAt: now,
  palletId: palletId || null,
  boxId: boxId || null,
  groundPosition: groundPosition || null,
  layer,
  position,
}));

const coilStackId = id('coil_stack');
[
  [-7.4, 7.3, 0, 0],
  [-5.8, 7.3, 0, 1],
  [-4.2, 7.3, 0, 2],
  [-6.6, 7.3, 1, 0],
  [-5.0, 7.3, 1, 1],
].forEach(([x, z, layer, position], index) => {
  items.push({
    id: id('coil'),
    name: `РУЛОН-${index + 1}`,
    description: 'Бублик накатанного металла',
    color: '#64748b',
    kind: 'coil',
    coilStackId,
    roomId,
    floorIndex: 0,
    sizeW: 1.35,
    sizeD: 1.35,
    sizeH: 0.62,
    weightKg: 520,
    quantity: 1,
    createdAt: now,
    palletId: null,
    boxId: null,
    groundPosition: [x, z],
    layer,
    position,
  });
});

const floorZones = [
  { id: id('zone'), name: 'Приемка', kind: 'loading', roomId, floorIndex: 0, minX: -18, maxX: -8, minZ: 1.8, maxZ: 9 },
  { id: id('zone'), name: 'Хранение A', kind: 'storage', roomId, floorIndex: 0, minX: -8, maxX: 3, minZ: 2, maxZ: 9.5 },
  { id: id('zone'), name: 'Хранение B', kind: 'storage', roomId, floorIndex: 0, minX: 3.5, maxX: 13, minZ: 2, maxZ: 8.5 },
  { id: id('zone'), name: 'Проход центральный', kind: 'free', roomId, floorIndex: 0, minX: -18, maxX: 14, minZ: -1.2, maxZ: 1.2 },
  { id: id('zone'), name: 'Сборка заказов', kind: 'packing', roomId, floorIndex: 0, minX: 13.5, maxX: 19, minZ: -6, maxZ: 3 },
  { id: id('zone'), name: '2 этаж: резерв', kind: 'storage', roomId, floorIndex: 1, minX: -10, maxX: 2, minZ: 1.5, maxZ: 8 },
];

const sceneObjects = [
  { kind: 'entrance', name: 'Вход персонала', roomId, floorIndex: 0, position: [-19, 0, 0], rotation: Math.PI / 2 },
  { kind: 'exit', name: 'Аварийный выход', roomId, floorIndex: 0, position: [19, 0, 0], rotation: -Math.PI / 2 },
  { kind: 'gate', name: 'Ворота приемки', roomId, floorIndex: 0, position: [-18, 0, 7.5], rotation: Math.PI / 2 },
  { kind: 'office', name: 'Офис кладовщика', roomId, floorIndex: 0, position: [15.7, 0, -5.8], rotation: 0 },
  { kind: 'checkpoint', name: 'КПП', roomId, floorIndex: 0, position: [-16.2, 0, -4.8], rotation: 0 },
  { kind: 'charging_station', name: 'Зарядка ТСД', roomId, floorIndex: 0, position: [14.8, 0, 5.8], rotation: 0 },
  { kind: 'fire_extinguisher', name: 'Огнетушитель', roomId, floorIndex: 0, position: [1.2, 0, 1.8], rotation: 0 },
  { kind: 'stairs', name: 'Лестница на 2 этаж', roomId, floorIndex: 0, position: [-2, 0, -13], rotation: Math.PI / 2 },
  { kind: 'ramp', name: 'Пандус отгрузки', roomId, floorIndex: 0, position: [-14, 0, 9.5], rotation: 0 },
  { kind: 'wall', name: 'Перегородка офиса', roomId, floorIndex: 0, position: [13.2, 0, -5.8], rotation: 0 },
  { kind: 'sign', name: 'Знак: зона сборки', roomId, floorIndex: 0, position: [12.7, 0, 2.8], rotation: 0 },
].map((object) => ({
  id: id('scene'),
  ...object,
  scale: [1, 1, 1],
}));

const snapshot = {
  shelves,
  pallets,
  boxes,
  items,
  layerAddTargetByPallet: {},
  nextId: idSeq + 100,
  pendingItemDims: { sizeW: 0.358, sizeD: 0.57, sizeH: 0.25 },
  floorZones,
  floorPlan: { width: 42, depth: 34, centerX: 0, centerZ: -2 },
  rooms: [
    { id: roomId, name: 'Демо-склад администратора', floors: 2 },
    { id: secondRoomId, name: 'Открытая площадка', floors: 1 },
  ],
  activeRoomId: roomId,
  activeFloorIndex: 0,
  sceneObjects,
  gpsHome: null,
};

saveWarehouseState(db, company.id, snapshot);

console.log(`Demo warehouse saved for company #${company.id} (${company.name})`);
console.log(`Objects: ${shelves.length} shelves, ${pallets.length} pallets, ${boxes.length} boxes, ${items.length} items, ${floorZones.length} zones, ${sceneObjects.length} scene objects`);
