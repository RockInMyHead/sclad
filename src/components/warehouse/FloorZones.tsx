import { useLayoutEffect, useRef } from 'react';
import { Mesh } from 'three';
import { ThreeEvent } from '@react-three/fiber';
import {
  useWarehouseStore,
  FLOOR_ZONE_COLORS,
  type FloorZone,
} from '@/store/warehouseStore';

const ZONE_Y = 0.021;

function ZoneMesh({
  zone,
  allowPick,
  onDelete,
}: {
  zone: FloorZone;
  allowPick: boolean;
  onDelete: (id: string) => void;
}) {
  const ref = useRef<Mesh>(null);
  const w = zone.maxX - zone.minX;
  const d = zone.maxZ - zone.minZ;
  const cx = (zone.minX + zone.maxX) / 2;
  const cz = (zone.minZ + zone.maxZ) / 2;
  const color = FLOOR_ZONE_COLORS[zone.kind];

  useLayoutEffect(() => {
    const m = ref.current;
    if (!m) return;
    if (allowPick) {
      m.raycast = Mesh.prototype.raycast.bind(m);
    } else {
      m.raycast = () => {};
    }
  }, [allowPick]);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (allowPick) onDelete(zone.id);
  };

  return (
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
        opacity={0.36}
        depthWrite={false}
        roughness={0.9}
        metalness={0.05}
      />
    </mesh>
  );
}

export const FloorZones = () => {
  const floorZones = useWarehouseStore((s) => s.floorZones);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const removeFloorZone = useWarehouseStore((s) => s.removeFloorZone);
  const allowPick = selectedTool === 'delete';

  return (
    <group>
      {floorZones.map((zone) => (
        <ZoneMesh key={zone.id} zone={zone} allowPick={allowPick} onDelete={removeFloorZone} />
      ))}
    </group>
  );
};
