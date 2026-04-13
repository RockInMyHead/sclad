import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Grid } from '@react-three/drei';
import { WarehouseFloor } from './WarehouseFloor';
import { FloorZones } from './FloorZones';
import { ShelfMesh } from './ShelfMesh';
import { NavigationRoute } from './NavigationRoute';
import { VirtualWorkers } from './VirtualWorkers';
import { WarehouseCameraRig } from './WarehouseCameraRig';
import { useWarehouseStore } from '@/store/warehouseStore';
import { Suspense } from 'react';
import { EW_SCENE } from '@/lib/editorialWarehouse';

export const WarehouseScene = () => {
  const shelves = useWarehouseStore((s) => s.shelves);
  const pallets = useWarehouseStore((s) => s.pallets);
  const items = useWarehouseStore((s) => s.items);

  return (
    <Canvas
      /* "percentage" в R3F = PCF (жёсткие полосы); soft = PCFSoft — мягче и меньше артефактов */
      shadows="soft"
      camera={{ position: [0, 22, 19], fov: 50, near: 0.5, far: 120 }}
      style={{ background: EW_SCENE.canvasBg }}
      gl={{
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
    >
      <Suspense fallback={null}>
        <color attach="background" args={[EW_SCENE.canvasBg]} />

        <ambientLight intensity={0.48} color={EW_SCENE.lightKey} />
        <hemisphereLight
          color={EW_SCENE.hemisphereSky}
          groundColor={EW_SCENE.hemisphereGround}
          intensity={0.72}
        />
        <directionalLight
          position={[15, 22, 12]}
          intensity={1.55}
          color={EW_SCENE.lightKey}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-bias={-0.00015}
          shadow-normalBias={0.06}
          shadow-camera-left={-32}
          shadow-camera-right={32}
          shadow-camera-top={32}
          shadow-camera-bottom={-32}
          shadow-camera-near={0.5}
          shadow-camera-far={64}
        />
        <directionalLight
          position={[-14, 16, -10]}
          intensity={0.42}
          color={EW_SCENE.lightFill}
        />
        <pointLight
          position={[-8, 12, -8]}
          intensity={0.22}
          color={EW_SCENE.lightRim}
          distance={48}
          decay={2}
        />

        <WarehouseFloor />

        <FloorZones />

        <NavigationRoute />

        <Grid
          args={[40, 40]}
          position={[0, 0.01, 0]}
          cellSize={1}
          cellColor={EW_SCENE.gridCell}
          sectionSize={5}
          sectionColor={EW_SCENE.gridSection}
          fadeDistance={95}
          fadeStrength={0.35}
          infiniteGrid={false}
        />

        {shelves.map((shelf) => {
          const shelfPallets = pallets.filter((p) => p.shelfId === shelf.id);
          const palletIds = new Set(shelfPallets.map((p) => p.id));
          const shelfItems = items.filter((i) => palletIds.has(i.palletId));
          return (
            <ShelfMesh key={shelf.id} shelf={shelf} pallets={shelfPallets} items={shelfItems} />
          );
        })}

        <VirtualWorkers />

        <WarehouseCameraRig />
      </Suspense>
    </Canvas>
  );
};
