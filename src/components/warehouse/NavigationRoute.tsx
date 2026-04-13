import { Line } from '@react-three/drei';
import { useMemo } from 'react';
import { useWarehouseStore } from '@/store/warehouseStore';
import { computeNavigationPath } from '@/lib/navigationPath';
import { EW_SCENE } from '@/lib/editorialWarehouse';

const ROUTE_Y = 0.07;

/** Маршрут: обход стеллажей (сетка) и учёт зон пола; при отсутствии пути — прямая (предупреждающий цвет) */
export const NavigationRoute = () => {
  const user = useWarehouseStore((s) => s.navigationUserPosition);
  const target = useWarehouseStore((s) => s.navigationTargetPosition);
  const shelves = useWarehouseStore((s) => s.shelves);
  const floorZones = useWarehouseStore((s) => s.floorZones);
  const gpsCurrent = useWarehouseStore((s) => s.gpsCurrent);
  const gpsHome = useWarehouseStore((s) => s.gpsHome);

  const { linePoints, warnColor } = useMemo(() => {
    if (!user || !target) return { linePoints: null as [number, number, number][] | null, warnColor: false };
    const { points, fallbackStraight } = computeNavigationPath(user, target, shelves, floorZones);
    const lp = points.map(([x, z]) => [x, ROUTE_Y, z] as [number, number, number]);
    return { linePoints: lp, warnColor: fallbackStraight };
  }, [user, target, shelves, floorZones]);

  if (!user || !target || !linePoints || linePoints.length < 2) return null;

  return (
    <group>
      <Line
        points={linePoints}
        color={warnColor ? EW_SCENE.routeWarn : EW_SCENE.routeLine}
        lineWidth={warnColor ? 2 : 2.5}
        dashed
        dashSize={0.35}
        gapSize={0.22}
      />
      <mesh position={[user[0], 0.06, user[1]]}>
        <cylinderGeometry args={[0.18, 0.18, 0.12, 20]} />
        <meshStandardMaterial color="#22c55e" emissive="#166534" emissiveIntensity={0.35} />
      </mesh>
      
      {/* Accuracy circle if GPS is active */}
      {gpsHome && gpsCurrent && (
        <mesh position={[user[0], 0.02, user[1]]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[gpsCurrent.accuracy * 0.95, gpsCurrent.accuracy, 64]} />
          <meshBasicMaterial color="#22c55e" transparent opacity={0.3} />
        </mesh>
      )}

      <mesh position={[target[0], 0.06, target[1]]}>
        <cylinderGeometry args={[0.2, 0.2, 0.12, 20]} />
        <meshStandardMaterial color="#f97316" emissive="#9a3412" emissiveIntensity={0.35} />
      </mesh>
    </group>
  );
};
