import { useWarehouseStore } from '@/store/warehouseStore';
import { ThreeEvent } from '@react-three/fiber';
import { toast } from 'sonner';
import { EW_SCENE } from '@/lib/editorialWarehouse';

export const WarehouseFloor = () => {
  const addShelf = useWarehouseStore((s) => s.addShelf);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const userLocationPickMode = useWarehouseStore((s) => s.userLocationPickMode);
  const setNavigationUserPosition = useWarehouseStore((s) => s.setNavigationUserPosition);
  const zoneDrawFirstCorner = useWarehouseStore((s) => s.zoneDrawFirstCorner);
  const addFloorZoneFromCorners = useWarehouseStore((s) => s.addFloorZoneFromCorners);
  const setZoneDrawFirstCorner = useWarehouseStore((s) => s.setZoneDrawFirstCorner);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    const x = e.point.x;
    const z = e.point.z;

    if (userLocationPickMode) {
      setNavigationUserPosition([x, z]);
      toast.success('Точка «где я» сохранена');
      return;
    }

    if (selectedTool === 'zone') {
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

    if (selectedTool === 'shelf') {
      const snap = 5;
      const sx = Math.round(x / snap) * snap;
      const sz = Math.round(z / snap) * snap;
      addShelf([sx, 0, sz]);
    } else if (selectedTool === 'select') {
      selectShelf(null);
    }
  };

  return (
    <mesh
      rotation={[-Math.PI / 2, 0, 0]}
      position={[0, 0, 0]}
      receiveShadow
      onClick={handleClick}
    >
      <planeGeometry args={[40, 40]} />
      <meshStandardMaterial color={EW_SCENE.floor} roughness={0.92} metalness={0.04} />
    </mesh>
  );
};
