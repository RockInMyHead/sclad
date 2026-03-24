import { useWarehouseStore } from '@/store/warehouseStore';
import { ThreeEvent } from '@react-three/fiber';

export const WarehouseFloor = () => {
  const addShelf = useWarehouseStore((s) => s.addShelf);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'shelf') {
      const x = Math.round(e.point.x / 2) * 2;
      const z = Math.round(e.point.z / 2) * 2;
      addShelf([x, 0, z]);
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
      <planeGeometry args={[30, 30]} />
      <meshStandardMaterial color="#1a1f2e" roughness={0.8} />
    </mesh>
  );
};
