import { useLayoutEffect, useRef } from 'react';
import { Html } from '@react-three/drei';
import { Mesh } from 'three';
import { ThreeEvent } from '@react-three/fiber';
import {
  useWarehouseStore,
  FLOOR_ZONE_COLORS,
  FLOOR_ZONE_LABELS,
  type FloorZone,
} from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';
import { toast } from 'sonner';

const ZONE_Y = 0.021;
const PREVIEW_Y = 0.026;

function ZoneMesh({
  zone,
  interactive,
  onDelete,
  onCreatePallet,
  onCreateBox,
  onCreateItem,
  onCreateCoil,
  onMoveSelected,
  onSelect,
}: {
  zone: FloorZone;
  interactive: boolean;
  onDelete: (id: string) => void;
  onCreatePallet: (position: [number, number]) => void;
  onCreateBox: (position: [number, number]) => void;
  onCreateItem: (position: [number, number]) => void;
  onCreateCoil: (position: [number, number]) => void;
  onMoveSelected: (position: [number, number]) => void;
  onSelect: (id: string) => void;
}) {
  const ref = useRef<Mesh>(null);
  const borderRef = useRef<Mesh>(null);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const userLocationPickMode = useWarehouseStore((s) => s.userLocationPickMode);
  const setNavigationUserPosition = useWarehouseStore((s) => s.setNavigationUserPosition);
  const w = zone.maxX - zone.minX;
  const d = zone.maxZ - zone.minZ;
  const cx = (zone.minX + zone.maxX) / 2;
  const cz = (zone.minZ + zone.maxZ) / 2;
  const color = FLOOR_ZONE_COLORS[zone.kind];
  const label = FLOOR_ZONE_LABELS[zone.kind];

  useLayoutEffect(() => {
    for (const m of [ref.current, borderRef.current]) {
      if (!m) continue;
      if (interactive) {
        m.raycast = Mesh.prototype.raycast.bind(m);
      } else {
        m.raycast = () => {};
      }
    }
  }, [interactive]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (userLocationPickMode) {
      setNavigationUserPosition([e.point.x, e.point.z]);
      toast.success('Точка «где я» сохранена');
      return;
    }
    if (selectedTool === 'delete') {
      onDelete(zone.id);
      return;
    }
    if (selectedTool === 'select') {
      onSelect(zone.id);
      return;
    }
    if (selectedTool === 'move') {
      onMoveSelected([e.point.x, e.point.z]);
      return;
    }
    if (zone.kind !== 'storage') {
      toast.error(selectedTool === 'coil' ? 'Бублик можно поставить только в зоне хранения' : 'Товар на пол можно поставить только в зоне хранения');
      return;
    }
    if (selectedTool === 'pallet') {
      onCreatePallet([e.point.x, e.point.z]);
      return;
    }
    if (selectedTool === 'box') {
      onCreateBox([e.point.x, e.point.z]);
      return;
    }
    if (selectedTool === 'item') {
      onCreateItem([e.point.x, e.point.z]);
      return;
    }
    if (selectedTool === 'coil') {
      onCreateCoil([e.point.x, e.point.z]);
    }
  };

  return (
    <group>
      <mesh
        ref={ref}
        position={[cx, ZONE_Y, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={handleClick}
        renderOrder={1}
      >
        <planeGeometry args={[w, d]} />
        <meshStandardMaterial
          color={color}
          transparent
          opacity={0.34}
          depthWrite={false}
          roughness={0.9}
          metalness={0.05}
        />
      </mesh>
      <mesh
        ref={borderRef}
        position={[cx, ZONE_Y + 0.006, cz]}
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={handleClick}
        renderOrder={2}
      >
        <planeGeometry args={[w, d]} />
        <meshBasicMaterial color={color} transparent opacity={0.72} wireframe depthWrite={false} />
      </mesh>
      <Html
        position={[cx, 0.14, cz]}
        center
        transform={false}
        zIndexRange={[20, 0]}
        style={{ pointerEvents: 'none' }}
      >
        <div
          className="whitespace-nowrap border border-white/90 bg-white/95 text-center font-['Inter'] font-black text-slate-950 shadow-[0_16px_36px_rgba(15,23,42,0.18)] backdrop-blur-md"
          style={{
            minWidth: 48,
            borderRadius: 8,
            padding: '3px 7px',
            fontSize: 11,
            lineHeight: 1,
            transform: 'scale(1)',
            transformOrigin: 'center',
          }}
        >
          {label}
        </div>
      </Html>
    </group>
  );
}

export const FloorZones = () => {
  const floorZones = useWarehouseStore((s) => s.floorZones);
  const activeRoomId = useWarehouseStore((s) => s.activeRoomId);
  const activeFloorIndex = useWarehouseStore((s) => s.activeFloorIndex);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const removeFloorZone = useWarehouseStore((s) => s.removeFloorZone);
  const addGroundPallet = useWarehouseStore((s) => s.addGroundPallet);
  const addGroundBox = useWarehouseStore((s) => s.addGroundBox);
  const addGroundItem = useWarehouseStore((s) => s.addGroundItem);
  const moveSelectedObjectToPosition = useWarehouseStore((s) => s.moveSelectedObjectToPosition);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const zoneDrawFirstCorner = useWarehouseStore((s) => s.zoneDrawFirstCorner);
  const zoneDrawCurrentPoint = useWarehouseStore((s) => s.zoneDrawCurrentPoint);
  const selectedZoneKind = useWarehouseStore((s) => s.selectedZoneKind);
  const canEditWarehouse = useCanEditWarehouse();
  const interactive = selectedTool === 'select' || (canEditWarehouse && ['delete', 'move', 'pallet', 'box', 'item', 'coil'].includes(selectedTool));
  const handleCreatePallet = (position: [number, number]) => {
    const createdId = addGroundPallet(position);
    if (createdId) {
      toast.success('Палета поставлена в зоне хранения');
    } else {
      toast.error('Палету на пол можно поставить только в зоне хранения');
    }
  };
  const handleCreateBox = (position: [number, number]) => {
    const createdId = addGroundBox(position);
    if (createdId) {
      toast.success('Коробка поставлена в зоне хранения');
    } else {
      toast.error('Коробку на пол можно поставить только в зоне хранения');
    }
  };
  const handleCreateItem = (position: [number, number]) => {
    const createdId = addGroundItem(position, 'product');
    if (createdId) {
      toast.success('Товар поставлен в зоне хранения');
    } else {
      toast.error('Товар на пол можно поставить только в зоне хранения');
    }
  };
  const handleCreateCoil = (position: [number, number]) => {
    const createdId = addGroundItem(position, 'coil');
    if (createdId) {
      toast.success('Бублик поставлен в зоне хранения');
    } else {
      toast.error('Бублик можно поставить только в зоне хранения');
    }
  };
  const handleMoveSelected = (position: [number, number]) => {
    const result = moveSelectedObjectToPosition(position);
    if (result === 'ok') toast.success('Объект перемещён');
    else if (result === 'no-selection') toast.error('Сначала выберите объект');
    else if (result === 'not-ground') toast.error('Этот объект пока можно перемещать только через QR или ячейки стеллажа');
    else toast.error('Перемещать можно только внутри зоны хранения');
  };
  const preview =
    selectedTool === 'zone' && canEditWarehouse && zoneDrawFirstCorner && zoneDrawCurrentPoint
      ? {
          minX: Math.min(zoneDrawFirstCorner[0], zoneDrawCurrentPoint[0]),
          maxX: Math.max(zoneDrawFirstCorner[0], zoneDrawCurrentPoint[0]),
          minZ: Math.min(zoneDrawFirstCorner[1], zoneDrawCurrentPoint[1]),
          maxZ: Math.max(zoneDrawFirstCorner[1], zoneDrawCurrentPoint[1]),
        }
      : null;
  const previewW = preview ? preview.maxX - preview.minX : 0;
  const previewD = preview ? preview.maxZ - preview.minZ : 0;
  const previewColor = FLOOR_ZONE_COLORS[selectedZoneKind];

  return (
    <group>
      {floorZones
        .filter((zone) => (zone.roomId ?? activeRoomId) === activeRoomId && (zone.floorIndex ?? 0) === activeFloorIndex)
        .map((zone) => (
        <ZoneMesh
          key={zone.id}
          zone={zone}
          interactive={interactive}
          onDelete={removeFloorZone}
          onCreatePallet={handleCreatePallet}
          onCreateBox={handleCreateBox}
          onCreateItem={handleCreateItem}
          onCreateCoil={handleCreateCoil}
          onMoveSelected={handleMoveSelected}
          onSelect={(id) => selectItem(id, 'zone')}
        />
      ))}
      {preview && previewW > 0.05 && previewD > 0.05 && (
        <mesh
          position={[(preview.minX + preview.maxX) / 2, PREVIEW_Y, (preview.minZ + preview.maxZ) / 2]}
          rotation={[-Math.PI / 2, 0, 0]}
          renderOrder={3}
        >
          <planeGeometry args={[previewW, previewD]} />
          <meshStandardMaterial color={previewColor} transparent opacity={0.18} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
};
