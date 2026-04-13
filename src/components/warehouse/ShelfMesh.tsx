import { useRef, useMemo } from 'react';
import {
  Pallet,
  Shelf,
  WarehouseItem,
  useWarehouseStore,
  BEAM_SIDE_MARGIN_M,
  PALLET_SLOT_X,
  PALLET_DEPTH_M,
  PALLET_H,
  getItemGridPos,
  RACK_SPECS,
  MIN_ITEM_DIM_M,
} from '@/store/warehouseStore';
import { useIsAdmin } from '@/store/authStore';
import { ThreeEvent } from '@react-three/fiber';
import { Group } from 'three';

interface ShelfMeshProps {
  shelf: Shelf;
  pallets: Pallet[];
  items: WarehouseItem[];
}

const SHELF_BEAM_H = 0.06;
const SHELF_DEPTH = 1.28;
const POST_SIZE = 0.08;
const ITEM_RENDER_GAP = 0.002;

const PALLET_COLOR = '#a67c52';
const PALLET_SLAT_COLOR = '#c4935a';

export const ShelfMesh = ({ shelf, pallets, items }: ShelfMeshProps) => {
  const groupRef = useRef<Group>(null);
  const isAdmin = useIsAdmin();
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const removePallet = useWarehouseStore((s) => s.removePallet);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const addPallet = useWarehouseStore((s) => s.addPallet);
  const openAddItemDialog = useWarehouseStore((s) => s.openAddItemDialog);
  const isSelected = selectedShelfId === shelf.id;

  const rack = RACK_SPECS[shelf.rackType];
  const levelH = shelf.levelHeight;
  const tiers = shelf.beamTiers;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'select') selectShelf(shelf.id);
    else if (selectedTool === 'delete' && isAdmin) removeShelf(shelf.id);
  };

  const handleShelfClick = (level: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'pallet') addPallet(shelf.id, level);
    else if (selectedTool === 'select') selectShelf(shelf.id);
  };

  const handlePalletClick = (palletId: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'item') openAddItemDialog(palletId);
    else if (selectedTool === 'delete') removePallet(palletId);
    else if (selectedTool === 'select') selectShelf(shelf.id);
  };

  const handleItemClick = (id: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'select') selectItem(id);
    else if (selectedTool === 'delete') removeItem(id);
    else if (selectedTool === 'item') {
      const found = items.find((i) => i.id === id);
      if (found) openAddItemDialog(found.palletId);
    }
  };

  const postColor = isSelected ? '#3b82f6' : rack.postColor;
  const shelfColor = isSelected ? '#2563eb' : rack.beamAccent;

  const palletsByLevel = useMemo(() => {
    const map = new Map<number, Pallet[]>();
    pallets.forEach((p) => {
      const arr = map.get(p.shelfLevel) || [];
      arr.push(p);
      map.set(p.shelfLevel, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => a.position - b.position));
    return map;
  }, [pallets]);

  const totalHeight = tiers * levelH;
  const firstSlotCenterX = -shelf.width / 2 + BEAM_SIDE_MARGIN_M + PALLET_SLOT_X / 2;

  return (
    <group
      ref={groupRef}
      position={shelf.position}
      rotation={[0, shelf.rotation, 0]}
      onClick={handleClick}
    >
      {/* Posts */}
      {[
        [-shelf.width / 2, SHELF_DEPTH / 2],
        [shelf.width / 2, SHELF_DEPTH / 2],
        [-shelf.width / 2, -SHELF_DEPTH / 2],
        [shelf.width / 2, -SHELF_DEPTH / 2],
      ].map(([x, z], i) => (
        <mesh key={`post-${i}`} position={[x, totalHeight / 2, z]} castShadow>
          <boxGeometry args={[POST_SIZE, totalHeight, POST_SIZE]} />
          <meshStandardMaterial color={postColor} metalness={0.12} roughness={0.42} />
        </mesh>
      ))}

      {/* Beams (ярусы) */}
      {Array.from({ length: tiers }).map((_, level) => (
        <mesh
          key={`beam-${level}`}
          position={[0, level * levelH, 0]}
          castShadow
          receiveShadow
          onClick={handleShelfClick(level)}
        >
          <boxGeometry args={[shelf.width + POST_SIZE, SHELF_BEAM_H, SHELF_DEPTH + POST_SIZE]} />
          <meshStandardMaterial color={shelfColor} metalness={0.08} roughness={0.52} />
        </mesh>
      ))}

      {/* Палеты + товары */}
      {Array.from({ length: tiers }).map((_, level) => {
        const levelPallets = palletsByLevel.get(level);
        if (!levelPallets || levelPallets.length === 0) return null;

        const beamTopY = level * levelH + SHELF_BEAM_H / 2;
        const palletBottomY = beamTopY + 0.004;

        return levelPallets.map((pallet, idx) => {
          const px = firstSlotCenterX + idx * PALLET_SLOT_X;
          const py = palletBottomY + PALLET_H / 2;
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

          return (
            <group key={pallet.id} position={[px, py, 0]}>
              <mesh castShadow receiveShadow onClick={handlePalletClick(pallet.id)}>
                <boxGeometry args={[PALLET_SLOT_X, PALLET_H, PALLET_DEPTH_M]} />
                <meshStandardMaterial color={PALLET_COLOR} roughness={0.85} metalness={0.05} />
              </mesh>

              {[-1, 0, 1].map((si) => (
                <mesh
                  key={`slat-${si}`}
                  position={[0, PALLET_H / 2 + 0.006, si * (PALLET_DEPTH_M * 0.32)]}
                >
                  <boxGeometry args={[PALLET_SLOT_X - 0.015, 0.008, PALLET_DEPTH_M * 0.22]} />
                  <meshStandardMaterial color={PALLET_SLAT_COLOR} roughness={0.95} metalness={0} />
                </mesh>
              ))}

              {sortedLayers.map((layerIdx) => {
                const layerItems = palletItems
                  .filter((i) => i.layer === layerIdx)
                  .sort((a, b) => a.position - b.position);

                const baseY = layerBottomY.get(layerIdx) ?? PALLET_H;

                return layerItems.map((item, i) => {
                  const { x, z } = getItemGridPos(
                    i,
                    layerItems.length,
                    PALLET_SLOT_X,
                    PALLET_DEPTH_M,
                  );
                  const yCenter = baseY + item.sizeH / 2;
                  return (
                    <mesh
                      key={item.id}
                      position={[x, yCenter, z]}
                      onClick={handleItemClick(item.id)}
                    >
                      <boxGeometry
                        args={[
                          Math.max(MIN_ITEM_DIM_M, item.sizeW - ITEM_RENDER_GAP),
                          Math.max(MIN_ITEM_DIM_M, item.sizeH - ITEM_RENDER_GAP),
                          Math.max(MIN_ITEM_DIM_M, item.sizeD - ITEM_RENDER_GAP),
                        ]}
                      />
                      <meshStandardMaterial color={item.color} roughness={0.35} metalness={0.1} />
                    </mesh>
                  );
                });
              })}
            </group>
          );
        });
      })}

      {/* Выделение стеллажа оставляем через цвет стоек/балок, без прозрачной оболочки.
          Она давала артефакты рендера на товарах при движении камеры. */}
    </group>
  );
};
