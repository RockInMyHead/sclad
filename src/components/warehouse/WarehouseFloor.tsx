import { useWarehouseStore } from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';
import { ThreeEvent } from '@react-three/fiber';
import { toast } from 'sonner';
import { EW_SCENE } from '@/lib/editorialWarehouse';
import { Html } from '@react-three/drei';

const HANDLE_INSET_M = 1.2;

function FloorExpandButton({
  position,
  label,
  onClick,
}: {
  position: [number, number, number];
  label: string;
  onClick: (e: ThreeEvent<MouseEvent>) => void;
}) {
  return (
    <group position={position}>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        onClick={onClick}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = '';
        }}
      >
        <circleGeometry args={[0.34, 40]} />
        <meshBasicMaterial color="#020617" transparent opacity={0.92} depthWrite={false} />
      </mesh>
      <Html center distanceFactor={18} style={{ pointerEvents: 'none' }}>
        <div className="flex h-9 w-9 items-center justify-center rounded-full border border-white/70 bg-slate-950 text-xl font-black leading-none text-white shadow-[0_10px_30px_rgba(15,23,42,0.22)]">
          {label}
        </div>
      </Html>
    </group>
  );
}

export const WarehouseFloor = () => {
  const addShelf = useWarehouseStore((s) => s.addShelf);
  const addGroundPallet = useWarehouseStore((s) => s.addGroundPallet);
  const addGroundBox = useWarehouseStore((s) => s.addGroundBox);
  const addGroundItem = useWarehouseStore((s) => s.addGroundItem);
  const addSceneObject = useWarehouseStore((s) => s.addSceneObject);
  const moveSelectedObjectToPosition = useWarehouseStore((s) => s.moveSelectedObjectToPosition);
  const floorPlan = useWarehouseStore((s) => s.floorPlan);
  const expandFloor = useWarehouseStore((s) => s.expandFloor);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const userLocationPickMode = useWarehouseStore((s) => s.userLocationPickMode);
  const setNavigationUserPosition = useWarehouseStore((s) => s.setNavigationUserPosition);
  const zoneDrawFirstCorner = useWarehouseStore((s) => s.zoneDrawFirstCorner);
  const addFloorZoneFromCorners = useWarehouseStore((s) => s.addFloorZoneFromCorners);
  const setZoneDrawFirstCorner = useWarehouseStore((s) => s.setZoneDrawFirstCorner);
  const setZoneDrawCurrentPoint = useWarehouseStore((s) => s.setZoneDrawCurrentPoint);
  const canEditWarehouse = useCanEditWarehouse();
  const halfW = floorPlan.width / 2;
  const halfD = floorPlan.depth / 2;
  const cx = floorPlan.centerX;
  const cz = floorPlan.centerZ;

  const handleExpand = (direction: 'left' | 'right' | 'top' | 'bottom') => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (!canEditWarehouse) return;
    expandFloor(direction);
    toast.success('Пол расширен на 10 м');
  };

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const x = e.point.x;
    const z = e.point.z;

    if (userLocationPickMode) {
      setNavigationUserPosition([x, z]);
      toast.success('Точка «где я» сохранена');
      return;
    }

    if (selectedTool === 'move' && canEditWarehouse) {
      const result = moveSelectedObjectToPosition([x, z]);
      if (result === 'ok') toast.success('Объект перемещён');
      else if (result === 'no-selection') toast.error('Сначала выберите объект');
      else if (result === 'not-ground') toast.error('Этот объект пока можно перемещать только через QR или ячейки стеллажа');
      else toast.error('Перемещать можно только внутри зоны хранения');
      return;
    }

    if (selectedTool === 'zone' && canEditWarehouse) {
      if (!zoneDrawFirstCorner) {
        setZoneDrawFirstCorner([x, z]);
        toast.message('Второй клик — противоположный угол зоны');
      } else {
        const a = zoneDrawFirstCorner;
        const b: [number, number] = [x, z];
        const minW = Math.min(a[0], b[0]);
        const maxW = Math.max(a[0], b[0]);
        const minD = Math.min(a[1], b[1]);
        const maxD = Math.max(a[1], b[1]);
        if (maxW - minW < 0.35 || maxD - minD < 0.35) {
          toast.error('Зона слишком мала (мин. ~0,35 м по каждой стороне)');
          setZoneDrawFirstCorner(null);
          return;
        }
        addFloorZoneFromCorners(a, b);
        toast.success('Зона добавлена');
      }
      return;
    }

    if (selectedTool === 'shelf' && canEditWarehouse) {
      const snap = 5;
      const sx = Math.round(x / snap) * snap;
      const sz = Math.round(z / snap) * snap;
      addShelf([sx, 0, sz]);
    } else if (selectedTool === 'pallet' && canEditWarehouse) {
      const createdId = addGroundPallet([x, z]);
      if (createdId) {
        toast.success('Палета поставлена в зоне хранения');
      } else {
        toast.error('Палету на пол можно поставить только в зоне хранения');
      }
    } else if (selectedTool === 'box' && canEditWarehouse) {
      const createdId = addGroundBox([x, z]);
      if (createdId) {
        toast.success('Коробка поставлена в зоне хранения');
      } else {
        toast.error('Коробку на пол можно поставить только в зоне хранения');
      }
    } else if ((selectedTool === 'item' || selectedTool === 'coil') && canEditWarehouse) {
      const createdId = addGroundItem([x, z], selectedTool === 'coil' ? 'coil' : 'product');
      if (createdId) {
        toast.success(selectedTool === 'coil' ? 'Бублик поставлен в зоне хранения' : 'Товар поставлен в зоне хранения');
      } else {
        toast.error(selectedTool === 'coil' ? 'Бублик можно поставить только в зоне хранения' : 'Товар на пол можно поставить только в зоне хранения');
      }
    } else if (selectedTool === 'sceneObject' && canEditWarehouse) {
      addSceneObject([x, z]);
      toast.success('Объект добавлен на 3D-карту');
    } else if (selectedTool === 'select') {
      selectShelf(null);
    }
  };

  return (
    <group>
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[cx, 0, cz]}
        receiveShadow
        onClick={handleClick}
        onPointerMove={(e) => {
          if (selectedTool === 'zone' && canEditWarehouse && zoneDrawFirstCorner) {
            setZoneDrawCurrentPoint([e.point.x, e.point.z]);
          }
        }}
      >
        <planeGeometry args={[floorPlan.width, floorPlan.depth]} />
        <meshStandardMaterial color={EW_SCENE.floor} roughness={0.92} metalness={0.04} />
      </mesh>

      {canEditWarehouse && (
        <group>
          <FloorExpandButton
            position={[cx - halfW + HANDLE_INSET_M, 0.08, cz]}
            label="+"
            onClick={handleExpand('left')}
          />
          <FloorExpandButton
            position={[cx + halfW - HANDLE_INSET_M, 0.08, cz]}
            label="+"
            onClick={handleExpand('right')}
          />
          <FloorExpandButton
            position={[cx, 0.08, cz + halfD - HANDLE_INSET_M]}
            label="+"
            onClick={handleExpand('top')}
          />
          <FloorExpandButton
            position={[cx, 0.08, cz - halfD + HANDLE_INSET_M]}
            label="+"
            onClick={handleExpand('bottom')}
          />
        </group>
      )}
    </group>
  );
};
