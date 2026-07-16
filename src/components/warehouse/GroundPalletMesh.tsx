import { useRef, useState } from 'react';
import { Html } from '@react-three/drei';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import {
  type Pallet,
  useWarehouseStore,
  PALLET_DEPTH_M,
  PALLET_H,
  PALLET_SLOT_X,
  DEFAULT_PALLET_DECK_COUNT,
  MIN_PALLET_DECK_COUNT,
  MAX_PALLET_DECK_COUNT,
  normalizePalletName,
} from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';

interface GroundPalletMeshProps {
  pallet: Pallet;
}

const PALLET_COLOR = '#a67c52';
const PALLET_SLAT_COLOR = '#c4935a';

export const GroundPalletMesh = ({ pallet }: GroundPalletMeshProps) => {
  const ref = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectedObjectType = useWarehouseStore((s) => s.selectedObjectType);
  const highlightedItemId = useWarehouseStore((s) => s.highlightedItemId);
  const highlightedObjectType = useWarehouseStore((s) => s.highlightedObjectType);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removePallet = useWarehouseStore((s) => s.removePallet);
  const openAddItemDialog = useWarehouseStore((s) => s.openAddItemDialog);
  const items = useWarehouseStore((s) => s.items);
  const canEditWarehouse = useCanEditWarehouse();

  const [x, z] = pallet.groundPosition ?? [0, 0];
  const w = pallet.sizeW ?? PALLET_SLOT_X;
  const d = pallet.sizeD ?? PALLET_DEPTH_M;
  const h = pallet.sizeH ?? PALLET_H;
  const deckCount = Math.min(
    MAX_PALLET_DECK_COUNT,
    Math.max(MIN_PALLET_DECK_COUNT, Math.round(pallet.deckCount ?? DEFAULT_PALLET_DECK_COUNT)),
  );
  const deckPositions = Array.from({ length: deckCount }, (_, index) => {
    if (deckCount === 1) return 0;
    return -0.39 + (index * 0.78) / (deckCount - 1);
  });
  const palletItems = items.filter((item) => item.palletId === pallet.id);
  const palletName = normalizePalletName(pallet.name, 0);
  const isSelected =
    (selectedObjectType === 'pallet' && selectedItemId === pallet.id) ||
    (highlightedObjectType === 'pallet' && highlightedItemId === pallet.id);

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'delete' && canEditWarehouse) {
      removePallet(pallet.id);
    } else if (selectedTool === 'item' && canEditWarehouse) {
      openAddItemDialog(pallet.id);
    } else {
      selectItem(isSelected ? null : pallet.id, 'pallet');
    }
  };

  return (
    <group
      ref={ref}
      position={[x, 0.025, z]}
      rotation={[0, pallet.rotation ?? 0, 0]}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
      }}
      onPointerOut={() => setHovered(false)}
    >
      <mesh castShadow receiveShadow position={[0, h / 2, 0]}>
        <boxGeometry key={`body-${w}-${h}-${d}`} args={[w, h, d]} />
        <meshStandardMaterial
          color={pallet.condition === 'damaged' ? '#7f1d1d' : PALLET_COLOR}
          roughness={0.85}
          metalness={0.05}
          emissive={isSelected ? '#2563eb' : '#000000'}
          emissiveIntensity={isSelected ? 0.25 : 0}
        />
      </mesh>

      {deckPositions.map((zRatio, index) => (
        <mesh key={index} position={[0, h + 0.006, zRatio * d]}>
          <boxGeometry key={`slat-${w}-${d}-${deckCount}`} args={[w - 0.015, 0.008, Math.max(0.035, d * 0.18)]} />
          <meshStandardMaterial color={PALLET_SLAT_COLOR} roughness={0.95} metalness={0} />
        </mesh>
      ))}

      {pallet.condition === 'damaged' && (
        <mesh position={[w * 0.16, h + 0.02, 0]} rotation={[0, 0, -0.16]}>
          <boxGeometry args={[w * 0.52, 0.018, 0.08]} />
          <meshStandardMaterial color="#fecaca" roughness={0.6} />
        </mesh>
      )}

      <mesh position={[0, -0.006, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry key={`shadow-${w}-${d}`} args={[w * 1.18, d * 1.18]} />
        <meshBasicMaterial color="#0f172a" transparent opacity={0.08} depthWrite={false} />
      </mesh>

      <Html
        position={[0, h + 0.16, 0]}
        center
        distanceFactor={6}
        style={{ pointerEvents: 'none', display: hovered || isSelected ? 'block' : 'none' }}
      >
        <div className="whitespace-nowrap rounded border border-white/20 bg-black/80 px-2 py-1 text-[10px] text-white">
          {palletName} на полу ({palletItems.length} тов.)
        </div>
      </Html>

      {(isSelected || (hovered && selectedTool === 'delete')) && (
        <mesh position={[0, h / 2, 0]}>
          <boxGeometry key={`outline-${w}-${h}-${d}`} args={[w + 0.03, h + 0.03, d + 0.03]} />
          <meshBasicMaterial
            color={selectedTool === 'delete' ? '#ef4444' : '#3b82f6'}
            wireframe
            transparent
            opacity={0.55}
          />
        </mesh>
      )}
    </group>
  );
};
