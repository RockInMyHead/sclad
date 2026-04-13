import { useThree } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import { useLayoutEffect, useRef } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { useWarehouseStore } from '@/store/warehouseStore';

/** Фиксированный изометрический обзор пола 40×40 м (ближе, чем раньше, чтобы пол заполнял кадр) */
const OVERVIEW_POSITION = new THREE.Vector3(0, 22, 19);
const OVERVIEW_TARGET = new THREE.Vector3(0, 0, 0);

const DEFAULT_FREE_POSITION = new THREE.Vector3(18, 14, 18);
const DEFAULT_FREE_TARGET = new THREE.Vector3(0, 0, 0);

const lastFree = {
  position: DEFAULT_FREE_POSITION.clone(),
  target: DEFAULT_FREE_TARGET.clone(),
};

const lastOverview = {
  position: OVERVIEW_POSITION.clone(),
  target: OVERVIEW_TARGET.clone(),
};

/** Обзор: панорама (экранные X/Y) и зум, без вращения сцены. Обход: полные OrbitControls. */
export function WarehouseCameraRig() {
  const viewMode = useWarehouseStore((s) => s.cameraViewMode);
  const { camera } = useThree();
  const controlsRef = useRef<OrbitControlsImpl>(null);

  useLayoutEffect(() => {
    const ctrl = controlsRef.current;
    if (viewMode === 'overview') {
      camera.position.copy(lastOverview.position);
      camera.up.set(0, 1, 0);
      if (ctrl) {
        ctrl.target.copy(lastOverview.target);
        ctrl.update();
      } else {
        camera.lookAt(lastOverview.target);
      }
      camera.updateProjectionMatrix();
      return;
    }
    camera.position.copy(lastFree.position);
    camera.up.set(0, 1, 0);
    if (ctrl) {
      ctrl.target.copy(lastFree.target);
      ctrl.update();
    }
  }, [viewMode, camera]);

  const persistCamera = () => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    if (viewMode === 'overview') {
      lastOverview.position.copy(camera.position);
      lastOverview.target.copy(ctrl.target);
    } else {
      lastFree.position.copy(camera.position);
      lastFree.target.copy(ctrl.target);
    }
  };

  const isOverview = viewMode === 'overview';

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableRotate={!isOverview}
      enablePan
      enableZoom
      enableDamping
      dampingFactor={0.08}
      maxPolarAngle={Math.PI / 2.1}
      minDistance={isOverview ? 8 : 3}
      maxDistance={isOverview ? 58 : 50}
      rotateSpeed={0.65}
      panSpeed={isOverview ? 0.7 : 0.75}
      zoomSpeed={0.85}
      mouseButtons={
        isOverview
          ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
          : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
      }
      touches={{
        ONE: isOverview ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
        TWO: THREE.TOUCH.DOLLY_PAN,
      }}
      onChange={persistCamera}
      onEnd={persistCamera}
    />
  );
}
