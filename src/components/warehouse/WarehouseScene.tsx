import { Canvas } from '@react-three/fiber';
import * as THREE from 'three';
import { Grid } from '@react-three/drei';
import { WarehouseFloor } from './WarehouseFloor';
import { FloorZones } from './FloorZones';
import { ShelfMesh } from './ShelfMesh';
import { GroundBoxMesh } from './GroundBoxMesh';
import { GroundItemMesh } from './GroundItemMesh';
import { GroundPalletMesh } from './GroundPalletMesh';
import { NavigationRoute } from './NavigationRoute';
import { VirtualWorkers } from './VirtualWorkers';
import { WarehouseCameraRig } from './WarehouseCameraRig';
import { SceneObjectMesh } from './SceneObjectMesh';
import { RotationGizmo } from './RotationGizmo';
import { useWarehouseStore } from '@/store/warehouseStore';
import { Suspense, useEffect } from 'react';
import { EW_SCENE } from '@/lib/editorialWarehouse';
import { toast } from 'sonner';

export const WarehouseScene = () => {
  const shelves = useWarehouseStore((s) => s.shelves);
  const pallets = useWarehouseStore((s) => s.pallets);
  const boxes = useWarehouseStore((s) => s.boxes);
  const items = useWarehouseStore((s) => s.items);
  const floorPlan = useWarehouseStore((s) => s.floorPlan);
  const sceneObjects = useWarehouseStore((s) => s.sceneObjects);
  const activeRoomId = useWarehouseStore((s) => s.activeRoomId);
  const activeFloorIndex = useWarehouseStore((s) => s.activeFloorIndex);
  const undoLastChange = useWarehouseStore((s) => s.undoLastChange);
  const setTool = useWarehouseStore((s) => s.setTool);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const isUndoShortcut = (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === 'z';
      const isRotateShortcut = !event.ctrlKey && !event.metaKey && !event.altKey && event.key.toLowerCase() === 'r';
      const target = event.target;
      const element = target instanceof HTMLElement ? target : null;
      const tagName = element?.tagName.toLowerCase();
      if (element?.isContentEditable || tagName === 'input' || tagName === 'textarea' || tagName === 'select') return;

      if (isRotateShortcut) {
        event.preventDefault();
        setTool('rotate');
        toast.info('Режим вращения: выберите объект');
        return;
      }

      if (!isUndoShortcut) return;

      event.preventDefault();
      if (undoLastChange()) {
        toast.success('Последнее действие отменено');
      } else {
        toast.info('Нечего отменять');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [setTool, undoLastChange]);

  const inActiveScope = (object: { roomId?: string; floorIndex?: number }) =>
    (object.roomId ?? activeRoomId) === activeRoomId && (object.floorIndex ?? 0) === activeFloorIndex;
  const visibleShelves = shelves.filter(inActiveScope);
  const visibleShelfIds = new Set(visibleShelves.map((shelf) => shelf.id));
  const visiblePallets = pallets.filter((pallet) =>
    pallet.shelfId ? visibleShelfIds.has(pallet.shelfId) && inActiveScope(pallet) : Boolean(pallet.groundPosition) && inActiveScope(pallet),
  );
  const visibleBoxes = boxes.filter((box) =>
    box.shelfId ? visibleShelfIds.has(box.shelfId) : Boolean(box.groundPosition) && inActiveScope(box),
  );
  const visibleItems = items.filter((item) => {
    if (item.palletId) return visiblePallets.some((pallet) => pallet.id === item.palletId);
    if (item.boxId) return visibleBoxes.some((box) => box.id === item.boxId);
    if (item.shelfId) return visibleShelfIds.has(item.shelfId) && inActiveScope(item);
    return Boolean(item.groundPosition) && inActiveScope(item);
  });
  const groundBoxes = visibleBoxes.filter((box) => !box.shelfId && box.groundPosition);
  const groundPallets = visiblePallets.filter((pallet) => !pallet.shelfId && pallet.groundPosition);
  const groundItems = visibleItems.filter((item) => !item.palletId && !item.boxId && !item.shelfId && item.groundPosition);

  return (
    <Canvas
      shadows="percentage"
      camera={{ position: [0, 22, 19], fov: 50, near: 0.5, far: 120 }}
      style={{ width: '100%', height: '100%', background: EW_SCENE.canvasBg }}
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
          args={[floorPlan.width, floorPlan.depth]}
          position={[floorPlan.centerX, 0.01, floorPlan.centerZ]}
          cellSize={1}
          cellColor={EW_SCENE.gridCell}
          sectionSize={5}
          sectionColor={EW_SCENE.gridSection}
          fadeDistance={95}
          fadeStrength={0.35}
          infiniteGrid={false}
        />

        {visibleShelves.map((shelf) => {
          const shelfPallets = visiblePallets.filter((p) => p.shelfId === shelf.id);
          const shelfBoxes = visibleBoxes.filter((b) => b.shelfId === shelf.id);
          const palletIds = new Set(shelfPallets.map((p) => p.id));
          const boxIds = new Set(shelfBoxes.map((b) => b.id));
          const shelfItems = visibleItems.filter((i) =>
            (i.palletId && palletIds.has(i.palletId)) ||
            (i.boxId && boxIds.has(i.boxId)) ||
            (!i.palletId && !i.boxId && i.shelfId === shelf.id)
          );
          return (
            <ShelfMesh key={shelf.id} shelf={shelf} pallets={shelfPallets} boxes={shelfBoxes} items={shelfItems} />
          );
        })}

        {groundBoxes.map((box) => (
          <GroundBoxMesh key={box.id} box={box} />
        ))}

        {groundPallets.map((pallet) => (
          <GroundPalletMesh key={pallet.id} pallet={pallet} />
        ))}

        {groundItems.map((item) => (
          <GroundItemMesh key={item.id} item={item} />
        ))}

        {sceneObjects
          .filter((object) => object.roomId === activeRoomId && object.floorIndex === activeFloorIndex)
          .map((object) => (
            <SceneObjectMesh key={object.id} object={object} />
          ))}

        <RotationGizmo />

        <VirtualWorkers />

        <WarehouseCameraRig />
      </Suspense>
    </Canvas>
  );
};
