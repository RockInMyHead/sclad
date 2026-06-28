import { beforeEach, describe, expect, it } from 'vitest';
import { useWarehouseStore, type WarehouseItem } from '@/store/warehouseStore';

const shelfItem: WarehouseItem = {
  id: 'item_on_shelf',
  name: '00-SHELF',
  description: '',
  color: '#3b82f6',
  sizeW: 0.3,
  sizeD: 0.3,
  sizeH: 0.25,
  weightKg: 0,
  palletId: 'pallet_1',
  boxId: null,
  groundPosition: null,
  layer: 0,
  position: 0,
  quantity: 1,
};

const groundItem: WarehouseItem = {
  id: 'item_on_floor',
  name: '00-FLOOR',
  description: '',
  color: '#22c55e',
  sizeW: 0.4,
  sizeD: 0.5,
  sizeH: 0.25,
  weightKg: 0,
  palletId: null,
  boxId: null,
  groundPosition: [4, 2],
  layer: 0,
  position: 0,
  quantity: 1,
};

describe('warehouse store', () => {
  beforeEach(() => {
    useWarehouseStore.getState().resetWarehouse();
  });

  it('removes only shelf-linked objects and keeps floor storage items', () => {
    useWarehouseStore.setState({
      shelves: [
        {
          id: 'shelf_1',
          name: 'Стеллаж 1',
          position: [0, 0, 0],
          rotation: 0,
          beamTiers: 2,
          levelHeight: 1.8,
          rackType: 'r1300',
          width: 3.5,
          depth: 1.2,
        },
      ],
      pallets: [
        {
          id: 'pallet_1',
          name: 'Палета 1',
          shelfId: 'shelf_1',
          shelfLevel: 0,
          position: 0,
        },
      ],
      boxes: [
        {
          id: 'box_on_shelf',
          name: 'Коробка на стеллаже',
          shelfId: 'shelf_1',
          shelfLevel: 0,
          position: 0,
          groundPosition: null,
          sizeW: 0.5,
          sizeD: 0.5,
          sizeH: 0.4,
          color: '#d97706',
          parentPalletId: null,
        },
        {
          id: 'box_on_floor',
          name: 'Коробка на полу',
          shelfId: null,
          shelfLevel: 0,
          position: 0,
          groundPosition: [2, 3],
          sizeW: 0.5,
          sizeD: 0.5,
          sizeH: 0.4,
          color: '#d97706',
          parentPalletId: null,
        },
      ],
      items: [shelfItem, groundItem],
      layerAddTargetByPallet: { pallet_1: 1 },
    });

    useWarehouseStore.getState().removeShelf('shelf_1');

    const state = useWarehouseStore.getState();
    expect(state.shelves).toHaveLength(0);
    expect(state.pallets).toHaveLength(0);
    expect(state.boxes.map((box) => box.id)).toEqual(['box_on_floor']);
    expect(state.items.map((item) => item.id)).toEqual(['item_on_floor']);
    expect(state.items[0].groundPosition).toEqual([4, 2]);
    expect(state.layerAddTargetByPallet).toEqual({});
  });

  it('builds a navigation target for a standalone floor item', () => {
    useWarehouseStore.setState({ items: [groundItem] });

    useWarehouseStore.getState().setNavigationTargetFromItem('item_on_floor');

    expect(useWarehouseStore.getState().navigationTargetPosition).toEqual([4, 2]);
  });

  it('allows floor item placement only inside a storage zone and opens its QR card', () => {
    useWarehouseStore.setState({
      floorZones: [{ id: 'zone_storage', kind: 'storage', minX: 0, maxX: 3, minZ: 0, maxZ: 3 }],
    });

    const outsideId = useWarehouseStore.getState().addGroundItem([5, 5]);
    const insideId = useWarehouseStore.getState().addGroundItem([2, 1]);
    const state = useWarehouseStore.getState();

    expect(outsideId).toBeNull();
    expect(insideId).toBeTruthy();
    expect(state.items).toHaveLength(1);
    expect(state.items[0]).toMatchObject({
      id: insideId,
      name: '',
      palletId: null,
      boxId: null,
      groundPosition: [2, 1],
      quantity: 1,
    });
    expect(state.selectedItemId).toBe(insideId);
    expect(state.selectedObjectType).toBe('item');
    expect(state.itemInfoOpen).toBe(true);
  });

  it('places metal donut coils into gap-based stack rows', () => {
    useWarehouseStore.setState({
      floorZones: [{ id: 'zone_storage', kind: 'storage', minX: -5, maxX: 5, minZ: -5, maxZ: 5 }],
    });

    const clicks: [number, number][] = [
      [-2, 0],
      [2, 0],
      [0, 0],
      [1.5, 0],
      [-1.5, 0],
    ];
    const ids = clicks.map((pos) => useWarehouseStore.getState().addGroundItem(pos, 'coil'));
    const coils = useWarehouseStore
      .getState()
      .items.filter((item) => item.kind === 'coil')
      .sort((a, b) => a.layer - b.layer || a.position - b.position);

    expect(ids.every(Boolean)).toBe(true);
    expect(coils).toHaveLength(5);
    expect(coils.map((item) => `${item.layer}:${item.position}`)).toEqual([
      '0:0',
      '0:1',
      '0:2',
      '1:0',
      '1:1',
    ]);
    expect(new Set(coils.map((item) => item.coilStackId)).size).toBe(1);
    const bottomXs = coils
      .filter((item) => item.layer === 0)
      .map((item) => item.groundPosition?.[0] ?? 0)
      .sort((a, b) => a - b);
    const topXs = coils
      .filter((item) => item.layer === 1)
      .map((item) => item.groundPosition?.[0] ?? 0)
      .sort((a, b) => a - b);
    const bottomCenter = bottomXs.reduce((sum, x) => sum + x, 0) / bottomXs.length;
    const firstClickX = clicks[0][0];

    expect(Math.abs(bottomCenter - firstClickX)).toBeLessThan(0.0001);
    expect(topXs[0]).toBeGreaterThan(bottomXs[0]);
    expect(topXs[0]).toBeLessThan(bottomXs[1]);
    expect(topXs[1]).toBeGreaterThan(bottomXs[1]);
    expect(topXs[1]).toBeLessThan(bottomXs[2]);
  });

  it('creates and removes floor zones from drawn corners', () => {
    useWarehouseStore.getState().setSelectedZoneKind('storage');
    useWarehouseStore.getState().addFloorZoneFromCorners([4, 1], [1, 5]);

    const created = useWarehouseStore.getState().floorZones[0];
    expect(created).toMatchObject({
      kind: 'storage',
      minX: 1,
      maxX: 4,
      minZ: 1,
      maxZ: 5,
    });

    useWarehouseStore.getState().removeFloorZone(created.id);

    expect(useWarehouseStore.getState().floorZones).toEqual([]);
  });

  it('clamps item dimensions and negative weight during item updates', () => {
    useWarehouseStore.setState({ items: [groundItem] });

    useWarehouseStore.getState().updateItemFields('item_on_floor', {
      name: '00:CLAMPED',
      sizeW: 999,
      sizeD: 999,
      sizeH: 999,
      weightKg: -20,
    });

    const updated = useWarehouseStore.getState().items[0];
    expect(updated.name).toBe('00:CLAMPED');
    expect(updated.sizeW).toBeLessThan(999);
    expect(updated.sizeD).toBeLessThan(999);
    expect(updated.sizeH).toBeLessThanOrEqual(2.2);
    expect(updated.weightKg).toBe(0);
  });

  it('moves an item from the floor onto a pallet and clears standalone placement', () => {
    useWarehouseStore.setState({
      shelves: [
        {
          id: 'shelf_1',
          name: 'Стеллаж 1',
          position: [0, 0, 0],
          rotation: 0,
          beamTiers: 2,
          levelHeight: 1.8,
          rackType: 'r1300',
          width: 3.5,
          depth: 1.2,
        },
      ],
      pallets: [
        {
          id: 'pallet_1',
          name: 'Палета 1',
          shelfId: 'shelf_1',
          shelfLevel: 0,
          position: 0,
          sizeW: 0.775,
          sizeD: 1.2,
          sizeH: 0.145,
        },
      ],
      items: [groundItem],
    });

    const moved = useWarehouseStore.getState().moveItemToPallet('item_on_floor', 'pallet_1');

    const item = useWarehouseStore.getState().items[0];
    expect(moved).toBe(true);
    expect(item.palletId).toBe('pallet_1');
    expect(item.boxId).toBeNull();
    expect(item.layer).toBe(0);
    expect(item.position).toBe(0);
  });
});
