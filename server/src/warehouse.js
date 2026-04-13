/**
 * Склад в SQLite: стеллажи, палеты, товары, метаданные (счётчик id, слои, пресет).
 */

export function initWarehouseSchema(db) {
  db.pragma('foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS shelves (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      pos_x REAL NOT NULL,
      pos_y REAL NOT NULL,
      pos_z REAL NOT NULL,
      rotation REAL NOT NULL,
      beam_tiers INTEGER NOT NULL,
      level_height REAL NOT NULL,
      rack_type TEXT NOT NULL,
      width REAL NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pallets (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      shelf_id TEXT NOT NULL,
      shelf_level INTEGER NOT NULL,
      position INTEGER NOT NULL,
      FOREIGN KEY (shelf_id) REFERENCES shelves(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT '',
      color TEXT NOT NULL,
      pallet_id TEXT NOT NULL,
      layer INTEGER NOT NULL,
      position INTEGER NOT NULL,
      size_w REAL NOT NULL,
      size_d REAL NOT NULL,
      size_h REAL NOT NULL,
      weight_kg REAL NOT NULL DEFAULT 0,
      FOREIGN KEY (pallet_id) REFERENCES pallets(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS warehouse_meta (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_items_name ON items(name);
    CREATE INDEX IF NOT EXISTS idx_items_pallet ON items(pallet_id);
  `);

  // migration for older DBs
  const cols = db.prepare("PRAGMA table_info('items')").all().map((r) => r.name);
  if (!cols.includes('weight_kg')) {
    db.exec("ALTER TABLE items ADD COLUMN weight_kg REAL NOT NULL DEFAULT 0");
  }
}

function rowToShelf(row) {
  return {
    id: row.id,
    name: row.name,
    position: [row.pos_x, row.pos_y, row.pos_z],
    rotation: row.rotation,
    beamTiers: row.beam_tiers,
    levelHeight: row.level_height,
    rackType: row.rack_type,
    width: row.width,
  };
}

function rowToPallet(row) {
  return {
    id: row.id,
    name: row.name,
    shelfId: row.shelf_id,
    shelfLevel: row.shelf_level,
    position: row.position,
  };
}

function rowToItem(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description ?? '',
    color: row.color,
    palletId: row.pallet_id,
    layer: row.layer,
    position: row.position,
    sizeW: row.size_w,
    sizeD: row.size_d,
    sizeH: row.size_h,
    weightKg: row.weight_kg ?? 0,
  };
}

function nextIdFromIds(rows) {
  let m = 0;
  for (const row of rows) {
    const id = row.id;
    if (typeof id !== 'string') continue;
    const match = /^obj_(\d+)$/.exec(id);
    if (match) m = Math.max(m, parseInt(match[1], 10));
  }
  return m + 1;
}

export function getWarehouseState(db) {
  const shelfRows = db.prepare('SELECT * FROM shelves ORDER BY id').all();
  const palletRows = db.prepare('SELECT * FROM pallets ORDER BY id').all();
  const itemRows = db.prepare('SELECT * FROM items ORDER BY id').all();

  const shelves = shelfRows.map(rowToShelf);
  const pallets = palletRows.map(rowToPallet);
  const items = itemRows.map(rowToItem);

  const metaRows = db.prepare('SELECT key, value FROM warehouse_meta').all();
  const meta = Object.fromEntries(metaRows.map((r) => [r.key, r.value]));

  let layerAddTargetByPallet = {};
  try {
    layerAddTargetByPallet = JSON.parse(meta.layer_add_targets || '{}');
  } catch {
    layerAddTargetByPallet = {};
  }

  let pendingItemDims = null;
  try {
    pendingItemDims = meta.pending_item_dims ? JSON.parse(meta.pending_item_dims) : null;
  } catch {
    pendingItemDims = null;
  }

  let floorZones = [];
  try {
    floorZones = meta.floor_zones ? JSON.parse(meta.floor_zones) : [];
    if (!Array.isArray(floorZones)) floorZones = [];
  } catch {
    floorZones = [];
  }

  const inferredNext = nextIdFromIds([...shelfRows, ...palletRows, ...itemRows]);
  const storedNext = Math.max(1, parseInt(meta.next_obj_id || '1', 10) || 1);
  const nextId = Math.max(storedNext, inferredNext);

  return {
    shelves,
    pallets,
    items,
    layerAddTargetByPallet,
    nextId,
    pendingItemDims,
    floorZones,
  };
}

export function saveWarehouseState(db, body) {
  const shelves = Array.isArray(body.shelves) ? body.shelves : [];
  const pallets = Array.isArray(body.pallets) ? body.pallets : [];
  const items = Array.isArray(body.items) ? body.items : [];
  const layerAddTargetByPallet =
    body.layerAddTargetByPallet && typeof body.layerAddTargetByPallet === 'object'
      ? body.layerAddTargetByPallet
      : {};
  const nextId = Number(body.nextId) >= 1 ? Math.floor(body.nextId) : 1;
  const pendingItemDims =
    body.pendingItemDims &&
    typeof body.pendingItemDims === 'object' &&
    typeof body.pendingItemDims.sizeW === 'number'
      ? body.pendingItemDims
      : { sizeW: 0.2, sizeD: 0.2, sizeH: 0.25 };

  const floorZones = Array.isArray(body.floorZones) ? body.floorZones : [];

  const insShelf = db.prepare(`
    INSERT INTO shelves (id, name, pos_x, pos_y, pos_z, rotation, beam_tiers, level_height, rack_type, width)
    VALUES (@id, @name, @pos_x, @pos_y, @pos_z, @rotation, @beam_tiers, @level_height, @rack_type, @width)
  `);
  const insPallet = db.prepare(`
    INSERT INTO pallets (id, name, shelf_id, shelf_level, position)
    VALUES (@id, @name, @shelf_id, @shelf_level, @position)
  `);
  const insItem = db.prepare(`
    INSERT INTO items (id, name, description, color, pallet_id, layer, position, size_w, size_d, size_h, weight_kg)
    VALUES (@id, @name, @description, @color, @pallet_id, @layer, @position, @size_w, @size_d, @size_h, @weight_kg)
  `);
  const upsertMeta = db.prepare(`
    INSERT INTO warehouse_meta (key, value) VALUES (?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value
  `);

  const tx = db.transaction(() => {
    db.prepare('DELETE FROM items').run();
    db.prepare('DELETE FROM pallets').run();
    db.prepare('DELETE FROM shelves').run();
    db.prepare('DELETE FROM warehouse_meta').run();

    for (const s of shelves) {
      const pos = Array.isArray(s.position) ? s.position : [0, 0, 0];
      insShelf.run({
        id: String(s.id),
        name: String(s.name ?? ''),
        pos_x: Number(pos[0]) || 0,
        pos_y: Number(pos[1]) || 0,
        pos_z: Number(pos[2]) || 0,
        rotation: Number(s.rotation) || 0,
        beam_tiers: Math.floor(Number(s.beamTiers) || 1),
        level_height: Number(s.levelHeight) || 1.8,
        rack_type: String(s.rackType || 'r1300'),
        width: Number(s.width) || 3.5,
      });
    }

    for (const p of pallets) {
      insPallet.run({
        id: String(p.id),
        name: String(p.name ?? ''),
        shelf_id: String(p.shelfId),
        shelf_level: Math.floor(Number(p.shelfLevel) || 0),
        position: Math.floor(Number(p.position) || 0),
      });
    }

    for (const it of items) {
      insItem.run({
        id: String(it.id),
        name: String(it.name ?? ''),
        description: String(it.description ?? ''),
        color: String(it.color ?? '#3b82f6'),
        pallet_id: String(it.palletId),
        layer: Math.floor(Number(it.layer) || 0),
        position: Math.floor(Number(it.position) || 0),
        size_w: Number(it.sizeW) || 0.2,
        size_d: Number(it.sizeD) || 0.2,
        size_h: Number(it.sizeH) || 0.25,
        weight_kg: Math.max(0, Number(it.weightKg) || 0),
      });
    }

    upsertMeta.run('next_obj_id', String(nextId));
    upsertMeta.run('layer_add_targets', JSON.stringify(layerAddTargetByPallet));
    upsertMeta.run('pending_item_dims', JSON.stringify(pendingItemDims));
    upsertMeta.run('floor_zones', JSON.stringify(floorZones));
  });

  tx();
}

function escapeLike(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/%/g, '\\%').replace(/_/g, '\\_');
}

export function searchItems(db, queryRaw) {
  const q = String(queryRaw || '').trim();
  if (q.length < 1) return [];

  const needle = `%${escapeLike(q)}%`;

  const rows = db
    .prepare(
      `
    SELECT
      i.id AS item_id,
      i.name AS item_name,
      i.description AS item_description,
      i.layer AS item_layer,
      i.position AS item_position,
      p.id AS pallet_id,
      p.name AS pallet_name,
      p.shelf_level AS shelf_level,
      p.position AS pallet_slot,
      s.id AS shelf_id,
      s.name AS shelf_name
    FROM items i
    INNER JOIN pallets p ON p.id = i.pallet_id
    INNER JOIN shelves s ON s.id = p.shelf_id
    WHERE i.name LIKE ? ESCAPE '\\'
       OR i.description LIKE ? ESCAPE '\\'
       OR i.id LIKE ? ESCAPE '\\'
    ORDER BY s.name, p.name, i.layer, i.name
    LIMIT 80
  `,
    )
    .all(needle, needle, needle);

  return rows.map((r) => ({
    itemId: r.item_id,
    itemName: r.item_name,
    itemDescription: r.item_description,
    layer: r.item_layer,
    positionInLayer: r.item_position,
    palletId: r.pallet_id,
    palletName: r.pallet_name,
    shelfLevel: r.shelf_level,
    palletSlot: r.pallet_slot,
    shelfId: r.shelf_id,
    shelfName: r.shelf_name,
  }));
}
