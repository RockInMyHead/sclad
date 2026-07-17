import { useRef, useMemo } from 'react';
import {
  Box,
  Pallet,
  Shelf,
  WarehouseItem,
  useWarehouseStore,
  BEAM_SIDE_MARGIN_M,
  PALLET_SLOT_X,
  PALLET_DEPTH_M,
  PALLET_H,
  getItemGridPos,
  getShelfPalletSlotWidth,
  getShelfPalletSlotDepth,
  getShelfPalletSlotX,
  getShelfPalletSlotZ,
  getShelfSlotCount,
  getPalletRenderSize,
  RACK_SPECS,
  MIN_ITEM_DIM_M,
  buildShelfItemTargetId,
  getShelfLevelY,
  getShelfTotalHeight,
  DEFAULT_PALLET_DECK_COUNT,
  MIN_PALLET_DECK_COUNT,
  MAX_PALLET_DECK_COUNT,
} from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';
import { ThreeEvent } from '@react-three/fiber';
import { Group } from 'three';
import { toast } from 'sonner';
import { BoxMesh } from './BoxMesh';

interface ShelfMeshProps {
  shelf: Shelf;
  pallets: Pallet[];
  boxes: Box[];
  items: WarehouseItem[];
}

const SHELF_BEAM_H = 0.06;
const POST_SIZE = 0.08;
const ITEM_RENDER_GAP = 0.002;

const PALLET_COLOR = '#a67c52';
const PALLET_SLAT_COLOR = '#c4935a';

export const ShelfMesh = ({ shelf, pallets, boxes, items }: ShelfMeshProps) => {
  const groupRef = useRef<Group>(null);
  const canEditWarehouse = useCanEditWarehouse();
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectedObjectType = useWarehouseStore((s) => s.selectedObjectType);
  const highlightedItemId = useWarehouseStore((s) => s.highlightedItemId);
  const highlightedObjectType = useWarehouseStore((s) => s.highlightedObjectType);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const removePallet = useWarehouseStore((s) => s.removePallet);
  const removeBox = useWarehouseStore((s) => s.removeBox);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const addPallet = useWarehouseStore((s) => s.addPallet);
  const addBox = useWarehouseStore((s) => s.addBox);
  const openAddItemDialog = useWarehouseStore((s) => s.openAddItemDialog);
  const moveSelectedObjectToShelfSlot = useWarehouseStore((s) => s.moveSelectedObjectToShelfSlot);
  const isSelected = selectedShelfId === shelf.id;
  const focusedObjectType = selectedObjectType || highlightedObjectType;
  const focusedItemId = focusedObjectType === 'item' ? selectedItemId || highlightedItemId : null;
  const focusMode = Boolean(focusedItemId);

  const rack = RACK_SPECS[shelf.rackType];
  const tiers = shelf.beamTiers;
  const shelfDepth = shelf.depth ?? PALLET_DEPTH_M;
  const slotCount = getShelfSlotCount(shelf);
  const slotW = getShelfPalletSlotWidth(shelf);
  const slotD = getShelfPalletSlotDepth(shelf);

  const confirmRemoveShelf = () => {
    const shelfPalletIds = new Set(pallets.map((pallet) => pallet.id));
    const shelfBoxIds = new Set(boxes.map((box) => box.id));
    const shelfItems = items.filter(
      (item) =>
        item.shelfId === shelf.id ||
        (item.palletId && shelfPalletIds.has(item.palletId)) ||
        (item.boxId && shelfBoxIds.has(item.boxId)),
    );
    const confirmed = window.confirm(
      `Удалить ${shelf.name || 'стеллаж'}?\n\nВместе со стеллажом удалятся:\n- палеты: ${pallets.length}\n- коробки: ${boxes.length}\n- товары: ${shelfItems.length}`,
    );
    if (confirmed) removeShelf(shelf.id);
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'select' || selectedTool === 'move' || selectedTool === 'rotate') selectShelf(shelf.id);
    else if (selectedTool === 'delete' && canEditWarehouse) confirmRemoveShelf();
  };

  const handleShelfClick = (level: number, slot?: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'delete' && canEditWarehouse) { confirmRemoveShelf(); return; }
    if (!canEditWarehouse) {
      if (selectedTool === 'select' || selectedTool === 'move' || selectedTool === 'rotate') selectShelf(shelf.id);
      return;
    }
    if (selectedTool === 'rotate') {
      selectShelf(shelf.id);
      return;
    }
    if (selectedTool === 'move') {
      if (slot === undefined) {
        selectShelf(shelf.id);
        return;
      }
      const result = moveSelectedObjectToShelfSlot(shelf.id, level, slot);
      if (result === 'ok') toast.success('Объект перемещён в ячейку стеллажа');
      else if (result === 'no-selection') toast.error('Сначала выберите объект');
      else if (result === 'occupied') toast.error('Ячейка занята');
      else if (result === 'too-tall') toast.error('Объект не помещается по высоте');
      else if (result === 'not-supported') toast.error('Этот объект нельзя переместить в ячейку');
      else toast.error('Не удалось переместить объект');
      return;
    }
    if (selectedTool === 'pallet') addPallet(shelf.id, level);
    else if (selectedTool === 'box') addBox(shelf.id, level);
    else if (selectedTool === 'item') openAddItemDialog(buildShelfItemTargetId(shelf.id, level, slot ?? 0));
    else if (selectedTool === 'select') selectShelf(shelf.id);
  };

  const handlePalletClick = (palletId: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'item' && canEditWarehouse) openAddItemDialog(palletId);
    else if (selectedTool === 'delete' && canEditWarehouse) removePallet(palletId);
    else if (selectedTool === 'select' || selectedTool === 'move' || selectedTool === 'rotate') selectItem(palletId, 'pallet');
  };

  const handleItemClick = (id: string) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'select' || selectedTool === 'move' || selectedTool === 'rotate') selectItem(id);
    else if (selectedTool === 'delete' && canEditWarehouse) removeItem(id);
    else if (selectedTool === 'item' && canEditWarehouse) {
      const found = items.find((i) => i.id === id);
      if (found?.shelfId && !found.boxId && !found.palletId) {
        openAddItemDialog(buildShelfItemTargetId(found.shelfId, found.shelfLevel ?? 0, found.shelfSlot ?? 0));
      } else if (found) openAddItemDialog(found.boxId || found.palletId!);
    }
  };

  const postColor = focusMode ? '#94a3b8' : isSelected ? '#3b82f6' : rack.postColor;
  const shelfColor = focusMode ? '#cbd5e1' : isSelected ? '#2563eb' : rack.beamAccent;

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

  const boxesByLevel = useMemo(() => {
    const map = new Map<number, Box[]>();
    boxes.forEach((b) => {
      const arr = map.get(b.shelfLevel) || [];
      arr.push(b);
      map.set(b.shelfLevel, arr);
    });
    map.forEach((arr) => arr.sort((a, b) => a.position - b.position));
    return map;
  }, [boxes]);

  const directItemsByLevel = useMemo(() => {
    const map = new Map<number, WarehouseItem[]>();
    items
      .filter((item) => !item.palletId && !item.boxId && item.shelfId === shelf.id)
      .forEach((item) => {
        const level = item.shelfLevel ?? 0;
        const arr = map.get(level) || [];
        arr.push(item);
        map.set(level, arr);
      });
    map.forEach((arr) => arr.sort((a, b) => (a.shelfSlot ?? 0) - (b.shelfSlot ?? 0) || a.layer - b.layer || a.position - b.position));
    return map;
  }, [items, shelf.id]);

  const totalHeight = getShelfTotalHeight(shelf);

  return (
    <group
      ref={groupRef}
      position={shelf.position}
      rotation={[0, shelf.rotation, 0]}
      onClick={handleClick}
    >
      {/* Posts */}
      {[
        [-shelf.width / 2, shelfDepth / 2],
        [shelf.width / 2, shelfDepth / 2],
        [-shelf.width / 2, -shelfDepth / 2],
        [shelf.width / 2, -shelfDepth / 2],
      ].map(([x, z], i) => (
        <mesh
          key={`post-${i}`}
          position={[x, totalHeight / 2, z]}
          castShadow
          onClick={(e) => { e.stopPropagation(); if (selectedTool === 'delete' && canEditWarehouse) confirmRemoveShelf(); else if (selectedTool === 'select' || selectedTool === 'move' || selectedTool === 'rotate') selectShelf(shelf.id); }}
        >
          <boxGeometry args={[POST_SIZE, totalHeight, POST_SIZE]} />
          <meshStandardMaterial color={selectedTool === 'delete' ? '#ef4444' : postColor} metalness={0.12} roughness={0.42} />
        </mesh>
      ))}

      {/* Beams (ярусы) */}
      {Array.from({ length: tiers }).map((_, level) => (
        <mesh
          key={`beam-${level}`}
          position={[0, getShelfLevelY(shelf, level), 0]}
          castShadow
          receiveShadow
          onClick={handleShelfClick(level)}
        >
          <boxGeometry args={[shelf.width + POST_SIZE, SHELF_BEAM_H, shelfDepth + POST_SIZE]} />
          <meshStandardMaterial color={shelfColor} metalness={0.08} roughness={0.52} />
        </mesh>
      ))}

      {/* Палеты + товары */}
      {Array.from({ length: tiers }).map((_, level) => {
        const levelPallets = palletsByLevel.get(level);
        const levelBoxes = boxesByLevel.get(level) || [];
        const levelDirectItems = directItemsByLevel.get(level) || [];

        // Палеты стоят на верхней грани балки текущего уровня
        const palletBottomY = getShelfLevelY(shelf, level) + SHELF_BEAM_H / 2 + 0.002;
        const boxesDirectlyOnBeam = levelBoxes.filter(b => !b.parentPalletId);
        
        return (
          <group key={`level-${level}`}>
            {Array.from({ length: slotCount }).map((_, slotIdx) => {
              const occupied = (levelPallets || []).some((p) => p.position === slotIdx) ||
                levelBoxes.some((b) => !b.parentPalletId && b.position === slotIdx) ||
                levelDirectItems.some((item) => (item.shelfSlot ?? 0) === slotIdx);
              if (occupied) return null;
              return (
                <mesh
                  key={`slot-${level}-${slotIdx}`}
                  position={[getShelfPalletSlotX(shelf, slotIdx), palletBottomY + 0.012, getShelfPalletSlotZ(shelf, slotIdx)]}
                  onClick={handleShelfClick(level, slotIdx)}
                >
                  <boxGeometry args={[slotW * 0.92, 0.012, slotD * 0.84]} />
                  <meshBasicMaterial
                    color={focusMode ? '#cbd5e1' : '#38bdf8'}
                    transparent
                    opacity={focusMode ? 0.035 : selectedTool === 'pallet' || selectedTool === 'box' || selectedTool === 'move' ? 0.22 : 0.08}
                  />
                </mesh>
              );
            })}

            {levelPallets && levelPallets.map((pallet, idx) => {
              const px = getShelfPalletSlotX(shelf, pallet.position ?? idx);
              const pz = getShelfPalletSlotZ(shelf, pallet.position ?? idx);
              const palletSize = getPalletRenderSize(pallet, shelf, slotW);
              const py = palletBottomY + palletSize.sizeH / 2;
              const palletItems = items.filter((i) => i.palletId === pallet.id);
              const palletBoxes = levelBoxes.filter(b => b.parentPalletId === pallet.id);
              const deckCount = Math.min(
                MAX_PALLET_DECK_COUNT,
                Math.max(MIN_PALLET_DECK_COUNT, Math.round(pallet.deckCount ?? DEFAULT_PALLET_DECK_COUNT)),
              );
              const deckPositions = Array.from({ length: deckCount }, (_, deckIndex) => {
                if (deckCount === 1) return 0;
                return -0.39 + (deckIndex * 0.78) / (deckCount - 1);
              });

              const sortedLayers = [...new Set(palletItems.map((i) => i.layer))].sort((a, b) => a - b);
              const layerBottomY = new Map<number, number>();
              let deckTop = palletSize.sizeH;
              for (const L of sortedLayers) {
                layerBottomY.set(L, deckTop);
                const heights = palletItems.filter((i) => i.layer === L).map((i) => i.sizeH);
                const maxH = heights.length > 0 ? Math.max(...heights) : MIN_ITEM_DIM_M;
                deckTop += maxH + 0.005;
              }

              return (
                <group key={pallet.id} position={[px, py, pz]} rotation={[0, pallet.rotation ?? 0, 0]}>
                  <mesh castShadow receiveShadow onClick={handlePalletClick(pallet.id)}>
                    <boxGeometry
                      key={`pallet-${palletSize.sizeW}-${palletSize.sizeH}-${palletSize.sizeD}`}
                      args={[palletSize.sizeW, palletSize.sizeH, palletSize.sizeD]}
                    />
                    <meshStandardMaterial
                      color={focusMode ? '#a8b1bf' : pallet.condition === 'damaged' ? '#7f1d1d' : PALLET_COLOR}
                      roughness={0.85}
                      metalness={0.05}
                    />
                  </mesh>
                  {pallet.condition === 'damaged' && (
                    <mesh position={[palletSize.sizeW * 0.16, palletSize.sizeH / 2 + 0.012, 0]} rotation={[0, 0, -0.16]}>
                      <boxGeometry key={`damage-${palletSize.sizeW}`} args={[palletSize.sizeW * 0.52, 0.018, 0.08]} />
                      <meshStandardMaterial color="#fecaca" roughness={0.6} />
                    </mesh>
                  )}

                  {palletBoxes.map((box) => (
                    <BoxMesh key={box.id} box={box} shelf={shelf} pallets={pallets} />
                  ))}

                  {deckPositions.map((zRatio, deckIndex) => (
                    <mesh
                      key={`slat-${deckIndex}`}
                      position={[0, palletSize.sizeH / 2 + 0.006, zRatio * palletSize.sizeD]}
                    >
                      <boxGeometry key={`slat-${palletSize.sizeW}-${palletSize.sizeD}-${deckCount}`} args={[palletSize.sizeW - 0.015, 0.008, Math.max(0.035, palletSize.sizeD * 0.18)]} />
                      <meshStandardMaterial color={focusMode ? '#d1d5db' : PALLET_SLAT_COLOR} roughness={0.95} metalness={0} />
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
                        palletSize.sizeW,
                        palletSize.sizeD,
                      );
                      const yCenter = baseY + item.sizeH / 2;
                      const isItemSelected = focusedItemId === item.id;
                      const renderW = Math.max(MIN_ITEM_DIM_M, item.sizeW - ITEM_RENDER_GAP);
                      const renderH = Math.max(MIN_ITEM_DIM_M, item.sizeH - ITEM_RENDER_GAP);
                      const renderD = Math.max(MIN_ITEM_DIM_M, item.sizeD - ITEM_RENDER_GAP);
                      return (
                        <group key={item.id} position={[x, yCenter, z]} rotation={[0, item.rotation ?? 0, 0]}>
                          {isItemSelected && (
                            <mesh>
                              <boxGeometry args={[renderW + 0.05, renderH + 0.05, renderD + 0.05]} />
                              <meshBasicMaterial color="#f59e0b" transparent opacity={0.34} wireframe depthWrite={false} />
                            </mesh>
                          )}
                          <mesh onClick={handleItemClick(item.id)}>
                            <boxGeometry args={[renderW, renderH, renderD]} />
                            <meshStandardMaterial
                              color={isItemSelected ? '#f97316' : focusMode ? '#cbd5e1' : item.color}
                              roughness={isItemSelected ? 0.28 : focusMode ? 0.72 : 0.35}
                              metalness={isItemSelected ? 0.12 : 0.04}
                              emissive={isItemSelected ? '#f59e0b' : '#000000'}
                              emissiveIntensity={isItemSelected ? 0.75 : 0}
                            />
                          </mesh>
                        </group>
                      );
                    });
                  })}
                </group>
              );
            })}
            
            {boxesDirectlyOnBeam.map((box) => (
                <BoxMesh key={box.id} box={box} shelf={shelf} pallets={pallets} />
            ))}

            {Array.from({ length: slotCount }).map((_, slotIdx) => {
              const slotItems = levelDirectItems.filter((item) => (item.shelfSlot ?? 0) === slotIdx);
              if (slotItems.length === 0) return null;
              const sortedLayers = [...new Set(slotItems.map((item) => item.layer))].sort((a, b) => a - b);
              const layerBottomY = new Map<number, number>();
              let stackTop = 0;
              for (const layerIdx of sortedLayers) {
                layerBottomY.set(layerIdx, stackTop);
                const maxH = Math.max(...slotItems.filter((item) => item.layer === layerIdx).map((item) => item.sizeH), MIN_ITEM_DIM_M);
                stackTop += maxH + 0.005;
              }
              return (
                <group key={`direct-items-${level}-${slotIdx}`} position={[getShelfPalletSlotX(shelf, slotIdx), palletBottomY, getShelfPalletSlotZ(shelf, slotIdx)]}>
                  {sortedLayers.flatMap((layerIdx) => {
                    const layerItems = slotItems
                      .filter((item) => item.layer === layerIdx)
                      .sort((a, b) => a.position - b.position);
                    const baseY = layerBottomY.get(layerIdx) ?? 0;
                    return layerItems.map((item, itemIdx) => {
                      const { x, z } = getItemGridPos(itemIdx, layerItems.length, slotW * 0.92, slotD * 0.84);
                      const isItemSelected = focusedItemId === item.id;
                      const renderW = Math.max(MIN_ITEM_DIM_M, item.sizeW - ITEM_RENDER_GAP);
                      const renderH = Math.max(MIN_ITEM_DIM_M, item.sizeH - ITEM_RENDER_GAP);
                      const renderD = Math.max(MIN_ITEM_DIM_M, item.sizeD - ITEM_RENDER_GAP);
                      return (
                        <group key={item.id} position={[x, baseY + item.sizeH / 2, z]} rotation={[0, item.rotation ?? 0, 0]}>
                          {isItemSelected && (
                            <mesh>
                              <boxGeometry args={[renderW + 0.05, renderH + 0.05, renderD + 0.05]} />
                              <meshBasicMaterial color="#f59e0b" transparent opacity={0.34} wireframe depthWrite={false} />
                            </mesh>
                          )}
                          <mesh onClick={handleItemClick(item.id)} castShadow receiveShadow>
                            <boxGeometry args={[renderW, renderH, renderD]} />
                            <meshStandardMaterial
                              color={isItemSelected ? '#f97316' : focusMode ? '#cbd5e1' : item.color}
                              roughness={isItemSelected ? 0.28 : focusMode ? 0.72 : 0.35}
                              metalness={isItemSelected ? 0.12 : 0.04}
                              emissive={isItemSelected ? '#f59e0b' : '#000000'}
                              emissiveIntensity={isItemSelected ? 0.75 : 0}
                            />
                          </mesh>
                        </group>
                      );
                    });
                  })}
                </group>
              );
            })}
          </group>
        );
      })}

      {/* Выделение стеллажа оставляем через цвет стоек/балок, без прозрачной оболочки.
          Она давала артефакты рендера на товарах при движении камеры. */}
    </group>
  );
};
