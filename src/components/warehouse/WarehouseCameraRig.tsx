import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls as OrbitControlsClass } from 'three-stdlib';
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
  const objectRotationDragging = useWarehouseStore((s) => s.objectRotationDragging);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const { camera, gl } = useThree();
  const controls = useMemo(() => new OrbitControlsClass(camera, gl.domElement), [camera, gl.domElement]);

  useEffect(() => {
    controls.enableDamping = true;
    controls.enabled = selectedTool !== 'rotate' && !objectRotationDragging;
    controls.dampingFactor = 0.08;
    controls.enablePan = true;
    controls.enableZoom = true;
    controls.enableRotate = viewMode !== 'overview';
    controls.minDistance = viewMode === 'overview' ? 8 : 3;
    controls.maxDistance = viewMode === 'overview' ? 58 : 50;
    controls.rotateSpeed = 0.65;
    controls.panSpeed = viewMode === 'overview' ? 0.7 : 0.75;
    controls.zoomSpeed = 0.85;
    controls.mouseButtons = viewMode === 'overview'
      ? { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }
      : { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN };
    controls.touches = {
      ONE: viewMode === 'overview' ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE,
      TWO: THREE.TOUCH.DOLLY_PAN,
    };
  }, [controls, objectRotationDragging, selectedTool, viewMode]);

  useEffect(() => {
    return () => {
      controls.dispose();
    };
  }, [controls]);

  useEffect(() => {
    if (viewMode === 'overview') {
      camera.position.copy(lastOverview.position);
      camera.up.set(0, 1, 0);
      controls.target.copy(lastOverview.target);
      controls.update();
      camera.updateProjectionMatrix();
      return;
    }
    camera.position.copy(lastFree.position);
    camera.up.set(0, 1, 0);
    controls.target.copy(lastFree.target);
    controls.update();
  }, [viewMode, camera, controls]);

  const persistCamera = useCallback(() => {
    if (viewMode === 'overview') {
      lastOverview.position.copy(camera.position);
      lastOverview.target.copy(controls.target);
    } else {
      lastFree.position.copy(camera.position);
      lastFree.target.copy(controls.target);
    }
  }, [camera, controls, viewMode]);

  useFrame(() => {
    controls.update();
  });

  useEffect(() => {
    controls.addEventListener('change', persistCamera);
    controls.addEventListener('end', persistCamera);
    return () => {
      controls.removeEventListener('change', persistCamera);
      controls.removeEventListener('end', persistCamera);
    };
  }, [controls, persistCamera]);

  return null;
}
