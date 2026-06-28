import type { FloorZone, Shelf } from '@/store/warehouseStore';

/** Совпадает с глубиной стеллажа в ShelfMesh */
export const SHELF_DEPTH_M = 1.28;

const CELL = 0.25;
const SHELF_PAD = 0.08;

const WALKABLE_KINDS = new Set<FloorZone['kind']>(['free', 'packing', 'loading', 'storage']);

export function getShelfFootprintAABB(shelf: Shelf): {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
} {
  const w = shelf.width;
  const d = SHELF_DEPTH_M;
  const corners: [number, number][] = [
    [-w / 2, -d / 2],
    [w / 2, -d / 2],
    [w / 2, d / 2],
    [-w / 2, d / 2],
  ];
  const co = Math.cos(shelf.rotation);
  const si = Math.sin(shelf.rotation);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [lx, lz] of corners) {
    const wx = shelf.position[0] + lx * co + lz * si;
    const wz = shelf.position[2] + (-lx * si + lz * co);
    minX = Math.min(minX, wx);
    maxX = Math.max(maxX, wx);
    minZ = Math.min(minZ, wz);
    maxZ = Math.max(maxZ, wz);
  }
  return {
    minX: minX - SHELF_PAD,
    maxX: maxX + SHELF_PAD,
    minZ: minZ - SHELF_PAD,
    maxZ: maxZ + SHELF_PAD,
  };
}

function pointInAABB(
  x: number,
  z: number,
  box: { minX: number; maxX: number; minZ: number; maxZ: number },
): boolean {
  return x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
}

function inWalkableZone(x: number, z: number, zones: FloorZone[]): boolean {
  if (zones.length === 0) return true;
  return zones.some(
    (zone) => WALKABLE_KINDS.has(zone.kind) && pointInAABB(x, z, zone),
  );
}

function cellBlocked(
  wx: number,
  wz: number,
  shelfBoxes: { minX: number; maxX: number; minZ: number; maxZ: number }[],
  zones: FloorZone[],
): boolean {
  for (const b of shelfBoxes) {
    if (pointInAABB(wx, wz, b)) return true;
  }
  if (!inWalkableZone(wx, wz, zones)) return true;
  return false;
}

function buildBounds(
  shelves: Shelf[],
  start: [number, number],
  end: [number, number],
  zones: FloorZone[],
): { minX: number; maxX: number; minZ: number; maxZ: number } {
  const pad = 3;
  let minX = Math.min(start[0], end[0], -20);
  let maxX = Math.max(start[0], end[0], 20);
  let minZ = Math.min(start[1], end[1], -20);
  let maxZ = Math.max(start[1], end[1], 20);
  for (const s of shelves) {
    const b = getShelfFootprintAABB(s);
    minX = Math.min(minX, b.minX);
    maxX = Math.max(maxX, b.maxX);
    minZ = Math.min(minZ, b.minZ);
    maxZ = Math.max(maxZ, b.maxZ);
  }
  for (const z of zones) {
    minX = Math.min(minX, z.minX);
    maxX = Math.max(maxX, z.maxX);
    minZ = Math.min(minZ, z.minZ);
    maxZ = Math.max(maxZ, z.maxZ);
  }
  return {
    minX: minX - pad,
    maxX: maxX + pad,
    minZ: minZ - pad,
    maxZ: maxZ + pad,
  };
}

function worldToGrid(
  x: number,
  z: number,
  bounds: { minX: number; minZ: number },
): [number, number] {
  const ix = Math.floor((x - bounds.minX) / CELL);
  const iz = Math.floor((z - bounds.minZ) / CELL);
  return [ix, iz];
}

function gridToWorld(
  ix: number,
  iz: number,
  bounds: { minX: number; minZ: number },
): [number, number] {
  return [bounds.minX + (ix + 0.5) * CELL, bounds.minZ + (iz + 0.5) * CELL];
}

function findNearestWalkableCell(
  wx: number,
  wz: number,
  walkable: boolean[][],
  nx: number,
  nz: number,
  bounds: { minX: number; minZ: number },
): [number, number] | null {
  let best: [number, number] | null = null;
  let bestD = Infinity;
  for (let iz = 0; iz < nz; iz++) {
    for (let ix = 0; ix < nx; ix++) {
      if (!walkable[iz][ix]) continue;
      const [cx, cz] = gridToWorld(ix, iz, bounds);
      const d = (cx - wx) ** 2 + (cz - wz) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [ix, iz];
      }
    }
  }
  return best;
}

function findPath(
  walkable: boolean[][],
  nx: number,
  nz: number,
  sx: number,
  sz: number,
  ex: number,
  ez: number,
): [number, number][] | null {
  if (sx === ex && sz === ez) return [[sx, sz]];
  const key = (x: number, z: number) => `${x},${z}`;
  const heuristic = (x: number, z: number) => Math.hypot(ex - x, ez - z);
  const open: [number, number][] = [[sx, sz]];
  const prev = new Map<string, [number, number] | null>();
  const cost = new Map<string, number>();
  prev.set(key(sx, sz), null);
  cost.set(key(sx, sz), 0);

  const neigh: [number, number, number][] = [
    [1, 0, 1],
    [-1, 0, 1],
    [0, 1, 1],
    [0, -1, 1],
    [1, 1, Math.SQRT2],
    [1, -1, Math.SQRT2],
    [-1, 1, Math.SQRT2],
    [-1, -1, Math.SQRT2],
  ];

  while (open.length > 0) {
    let bestIdx = 0;
    let bestScore = Infinity;
    for (let i = 0; i < open.length; i += 1) {
      const [x, z] = open[i];
      const score = (cost.get(key(x, z)) ?? Infinity) + heuristic(x, z);
      if (score < bestScore) {
        bestScore = score;
        bestIdx = i;
      }
    }
    const [ix, iz] = open.splice(bestIdx, 1)[0];

    if (ix === ex && iz === ez) {
      const out: [number, number][] = [];
      let cur: [number, number] | null = [ix, iz];
      while (cur) {
        out.push(cur);
        const p = prev.get(key(cur[0], cur[1]));
        cur = p ?? null;
      }
      out.reverse();
      return out;
    }
    for (const [dx, dz, stepCost] of neigh) {
      const nx_ = ix + dx;
      const nz_ = iz + dz;
      if (nx_ < 0 || nx_ >= nx || nz_ < 0 || nz_ >= nz) continue;
      if (!walkable[nz_][nx_]) continue;
      if (dx !== 0 && dz !== 0 && (!walkable[iz][nx_] || !walkable[nz_][ix])) continue;
      const nk = key(nx_, nz_);
      const nextCost = (cost.get(key(ix, iz)) ?? Infinity) + stepCost;
      if (nextCost >= (cost.get(nk) ?? Infinity)) continue;
      cost.set(nk, nextCost);
      prev.set(nk, [ix, iz]);
      if (!open.some(([x, z]) => x === nx_ && z === nz_)) {
        open.push([nx_, nz_]);
      }
    }
  }

  return null;
}

export interface NavigationPathResult {
  /** Точки [x,z] в метрах по полу, первая — старт, последняя — цель товара */
  points: [number, number][];
  /** Не удалось найти путь по сетке — показана прямая линия */
  fallbackStraight: boolean;
}

/**
 * Маршрут от старта к цели: обход стеллажей (A* по сетке) и при наличии зон — только по клеткам внутри зон.
 * Если зон нет, проходимы все клетки кроме проекций стеллажей.
 */
export function computeNavigationPath(
  start: [number, number],
  end: [number, number],
  shelves: Shelf[],
  zones: FloorZone[],
): NavigationPathResult {
  const shelfBoxes = shelves.map(getShelfFootprintAABB);
  const bounds = buildBounds(shelves, start, end, zones);
  const w = bounds.maxX - bounds.minX;
  const d = bounds.maxZ - bounds.minZ;
  const nx = Math.max(1, Math.ceil(w / CELL));
  const nz = Math.max(1, Math.ceil(d / CELL));

  const walkable: boolean[][] = [];
  for (let iz = 0; iz < nz; iz++) {
    const row: boolean[] = [];
    for (let ix = 0; ix < nx; ix++) {
      const [wx, wz] = gridToWorld(ix, iz, bounds);
      row.push(!cellBlocked(wx, wz, shelfBoxes, zones));
    }
    walkable.push(row);
  }

  const startCell = findNearestWalkableCell(start[0], start[1], walkable, nx, nz, bounds);
  const endCell = findNearestWalkableCell(end[0], end[1], walkable, nx, nz, bounds);

  if (!startCell || !endCell) {
    return { points: [start, end], fallbackStraight: true };
  }

  const pathCells = findPath(
    walkable,
    nx,
    nz,
    startCell[0],
    startCell[1],
    endCell[0],
    endCell[1],
  );

  if (!pathCells || pathCells.length === 0) {
    return { points: [start, end], fallbackStraight: true };
  }

  const points: [number, number][] = pathCells.map(([ix, iz]) => gridToWorld(ix, iz, bounds));
  points[0] = [start[0], start[1]];
  points[points.length - 1] = [end[0], end[1]];

  return { points, fallbackStraight: false };
}
