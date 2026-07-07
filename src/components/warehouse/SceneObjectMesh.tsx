import { Html } from '@react-three/drei';
import { useState } from 'react';
import { DoubleSide } from 'three';
import { type WarehouseSceneObject, SCENE_OBJECT_LABELS, useWarehouseStore } from '@/store/warehouseStore';
import { useCanEditWarehouse } from '@/store/authStore';

const COLORS: Record<WarehouseSceneObject['kind'], string> = {
  wall: '#64748b',
  curb: '#94a3b8',
  stairs: '#475569',
  tree: '#16a34a',
  entrance: '#0284c7',
  exit: '#dc2626',
  gate: '#334155',
  door: '#92400e',
  window: '#7dd3fc',
  column: '#71717a',
  fence: '#475569',
  barrier: '#f97316',
  ramp: '#94a3b8',
  elevator: '#2563eb',
  office: '#cbd5e1',
  checkpoint: '#eab308',
  fire_extinguisher: '#ef4444',
  charging_station: '#22c55e',
  sign: '#facc15',
};

const metal = { metalness: 0.12, roughness: 0.58 };

function Label({ text, y, visible = true }: { text: string; y: number; visible?: boolean }) {
  return (
    <Html center position={[0, y, 0]} distanceFactor={10} style={{ pointerEvents: 'none', display: visible ? 'block' : 'none' }}>
      <div className="whitespace-nowrap rounded-full bg-slate-950 px-2 py-1 text-[10px] font-bold text-white shadow">
        {text}
      </div>
    </Html>
  );
}

function ObjectModel({ kind, label, color }: { kind: WarehouseSceneObject['kind']; label: string; color: string }) {
  switch (kind) {
    case 'wall':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
            <boxGeometry args={[3.4, 2.1, 0.22]} />
            <meshStandardMaterial color="#94a3b8" {...metal} />
          </mesh>
          {[-1.1, 0, 1.1].map((px) => (
            <mesh key={px} castShadow position={[px, 1.05, 0.13]}>
              <boxGeometry args={[0.08, 1.9, 0.08]} />
              <meshStandardMaterial color="#475569" roughness={0.55} />
            </mesh>
          ))}
        </group>
      );
    case 'curb':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.15, 0]}>
            <boxGeometry args={[2.8, 0.3, 0.34]} />
            <meshStandardMaterial color="#cbd5e1" roughness={0.74} />
          </mesh>
          {[-1, 0, 1].map((px) => (
            <mesh key={px} position={[px, 0.32, 0]}>
              <boxGeometry args={[0.08, 0.04, 0.34]} />
              <meshStandardMaterial color="#64748b" roughness={0.7} />
            </mesh>
          ))}
        </group>
      );
    case 'stairs':
      return (
        <group>
          {[0, 1, 2, 3, 4].map((step) => (
            <mesh key={step} castShadow receiveShadow position={[0, 0.08 + step * 0.12, -0.62 + step * 0.28]}>
              <boxGeometry args={[1.45, 0.16 + step * 0.08, 0.28]} />
              <meshStandardMaterial color={step % 2 ? '#64748b' : '#475569'} roughness={0.66} />
            </mesh>
          ))}
          {[-0.82, 0.82].map((px) => (
            <mesh key={px} castShadow position={[px, 0.62, 0]}>
              <boxGeometry args={[0.06, 0.92, 1.65]} />
              <meshStandardMaterial color="#1f2937" roughness={0.55} />
            </mesh>
          ))}
        </group>
      );
    case 'tree':
      return (
        <group>
          <mesh castShadow position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.1, 0.16, 1.1, 14]} />
            <meshStandardMaterial color="#854d0e" roughness={0.82} />
          </mesh>
          <mesh castShadow position={[0, 1.32, 0]}>
            <sphereGeometry args={[0.48, 18, 14]} />
            <meshStandardMaterial color="#15803d" roughness={0.78} />
          </mesh>
          <mesh castShadow position={[0.22, 1.6, -0.1]}>
            <sphereGeometry args={[0.34, 16, 12]} />
            <meshStandardMaterial color="#16a34a" roughness={0.78} />
          </mesh>
        </group>
      );
    case 'entrance':
    case 'exit':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
            <boxGeometry args={[1.45, 2.1, 0.16]} />
            <meshStandardMaterial color={kind === 'entrance' ? '#0ea5e9' : '#ef4444'} roughness={0.55} />
          </mesh>
          <mesh position={[0, 1.05, 0.11]}>
            <boxGeometry args={[0.82, 1.35, 0.04]} />
            <meshStandardMaterial color="#e0f2fe" transparent opacity={0.72} roughness={0.18} />
          </mesh>
          <mesh position={[0, 2.28, 0.16]}>
            <boxGeometry args={[1.6, 0.34, 0.08]} />
            <meshStandardMaterial color="#020617" roughness={0.5} />
          </mesh>
          <Label text={kind === 'entrance' ? 'ВХОД' : 'ВЫХОД'} y={2.28} />
        </group>
      );
    case 'gate':
      return (
        <group>
          {[-0.9, 0.9].map((px) => (
            <mesh key={px} castShadow position={[px, 1.05, 0]}>
              <boxGeometry args={[0.14, 2.1, 0.14]} />
              <meshStandardMaterial color="#334155" roughness={0.48} />
            </mesh>
          ))}
          <mesh castShadow position={[0, 2.08, 0]}>
            <boxGeometry args={[2.1, 0.14, 0.14]} />
            <meshStandardMaterial color="#334155" roughness={0.48} />
          </mesh>
          {[0.55, 1.05, 1.55].map((py) => (
            <mesh key={py} castShadow position={[0, py, 0]}>
              <boxGeometry args={[1.8, 0.07, 0.08]} />
              <meshStandardMaterial color="#64748b" roughness={0.54} />
            </mesh>
          ))}
        </group>
      );
    case 'door':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 1, 0]}>
            <boxGeometry args={[0.95, 2, 0.14]} />
            <meshStandardMaterial color="#92400e" roughness={0.42} />
          </mesh>
          <mesh position={[0.32, 1, 0.09]}>
            <sphereGeometry args={[0.055, 12, 8]} />
            <meshStandardMaterial color="#facc15" metalness={0.5} roughness={0.25} />
          </mesh>
          <mesh castShadow position={[0, 2.06, 0]}>
            <boxGeometry args={[1.14, 0.12, 0.18]} />
            <meshStandardMaterial color="#1f2937" roughness={0.55} />
          </mesh>
        </group>
      );
    case 'window':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
            <boxGeometry args={[1.45, 1.05, 0.08]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.58} roughness={0.12} />
          </mesh>
          <mesh position={[0, 1.05, 0.06]}>
            <boxGeometry args={[1.58, 0.08, 0.08]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
          <mesh position={[0, 1.05, 0.07]}>
            <boxGeometry args={[0.08, 1.16, 0.08]} />
            <meshStandardMaterial color="#334155" roughness={0.5} />
          </mesh>
        </group>
      );
    case 'column':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.08, 0]}>
            <cylinderGeometry args={[0.34, 0.34, 0.16, 24]} />
            <meshStandardMaterial color="#a1a1aa" roughness={0.62} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.05, 0]}>
            <cylinderGeometry args={[0.22, 0.26, 2.1, 28]} />
            <meshStandardMaterial color="#71717a" roughness={0.56} />
          </mesh>
        </group>
      );
    case 'fence':
      return (
        <group>
          {[-1.05, -0.35, 0.35, 1.05].map((px) => (
            <mesh key={px} castShadow position={[px, 0.6, 0]}>
              <boxGeometry args={[0.08, 1.2, 0.08]} />
              <meshStandardMaterial color="#475569" roughness={0.52} />
            </mesh>
          ))}
          {[0.35, 0.82].map((py) => (
            <mesh key={py} castShadow position={[0, py, 0]}>
              <boxGeometry args={[2.35, 0.08, 0.08]} />
              <meshStandardMaterial color="#475569" roughness={0.52} />
            </mesh>
          ))}
        </group>
      );
    case 'barrier':
      return (
        <group>
          <mesh castShadow position={[-0.9, 0.45, 0]}>
            <cylinderGeometry args={[0.16, 0.2, 0.9, 18]} />
            <meshStandardMaterial color="#1f2937" roughness={0.5} />
          </mesh>
          <mesh castShadow position={[0.25, 0.85, 0]} rotation={[0, 0, -0.18]}>
            <boxGeometry args={[2.25, 0.12, 0.12]} />
            <meshStandardMaterial color="#f97316" roughness={0.5} />
          </mesh>
          {[-0.35, 0.35, 1.05].map((px) => (
            <mesh key={px} position={[px, 0.86, 0.07]}>
              <boxGeometry args={[0.18, 0.13, 0.02]} />
              <meshStandardMaterial color="#ffffff" roughness={0.4} />
            </mesh>
          ))}
        </group>
      );
    case 'ramp':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.18, 0]} rotation={[-0.28, 0, 0]}>
            <boxGeometry args={[1.9, 0.18, 1.55]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.72} />
          </mesh>
          {[-0.82, 0.82].map((px) => (
            <mesh key={px} castShadow position={[px, 0.42, 0]}>
              <boxGeometry args={[0.08, 0.38, 1.6]} />
              <meshStandardMaterial color="#64748b" roughness={0.64} />
            </mesh>
          ))}
        </group>
      );
    case 'elevator':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 1.1, 0]}>
            <boxGeometry args={[1.35, 2.2, 1.1]} />
            <meshStandardMaterial color="#64748b" roughness={0.46} />
          </mesh>
          <mesh position={[0, 1.08, 0.58]}>
            <boxGeometry args={[0.72, 1.6, 0.04]} />
            <meshStandardMaterial color="#dbeafe" transparent opacity={0.54} roughness={0.18} />
          </mesh>
          <mesh position={[0.55, 1.2, 0.62]}>
            <boxGeometry args={[0.12, 0.38, 0.04]} />
            <meshStandardMaterial color="#020617" roughness={0.5} />
          </mesh>
        </group>
      );
    case 'office':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.85, 0]}>
            <boxGeometry args={[1.9, 1.7, 1.35]} />
            <meshStandardMaterial color="#e2e8f0" roughness={0.7} />
          </mesh>
          <mesh castShadow position={[0, 1.84, 0]}>
            <boxGeometry args={[2.05, 0.16, 1.5]} />
            <meshStandardMaterial color="#94a3b8" roughness={0.62} />
          </mesh>
          {[-0.48, 0.48].map((px) => (
            <mesh key={px} position={[px, 1.02, 0.7]}>
              <boxGeometry args={[0.42, 0.36, 0.04]} />
              <meshStandardMaterial color="#7dd3fc" transparent opacity={0.65} roughness={0.18} />
            </mesh>
          ))}
        </group>
      );
    case 'checkpoint':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.75, 0]}>
            <boxGeometry args={[1.35, 1.5, 1.2]} />
            <meshStandardMaterial color="#fef3c7" roughness={0.62} />
          </mesh>
          <mesh castShadow position={[0, 1.6, 0]}>
            <boxGeometry args={[1.55, 0.16, 1.38]} />
            <meshStandardMaterial color="#eab308" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.92, 0.62]}>
            <boxGeometry args={[0.72, 0.46, 0.04]} />
            <meshStandardMaterial color="#bae6fd" transparent opacity={0.62} roughness={0.2} />
          </mesh>
        </group>
      );
    case 'fire_extinguisher':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.48, 0]}>
            <cylinderGeometry args={[0.16, 0.18, 0.82, 24]} />
            <meshStandardMaterial color="#dc2626" roughness={0.42} />
          </mesh>
          <mesh castShadow position={[0, 0.93, 0]}>
            <cylinderGeometry args={[0.09, 0.09, 0.16, 16]} />
            <meshStandardMaterial color="#111827" roughness={0.35} />
          </mesh>
          <mesh position={[0.15, 0.96, 0]} rotation={[0, 0, Math.PI / 2]}>
            <torusGeometry args={[0.12, 0.014, 8, 18]} />
            <meshStandardMaterial color="#111827" roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.48, 0.17]}>
            <boxGeometry args={[0.22, 0.18, 0.02]} />
            <meshStandardMaterial color="#ffffff" roughness={0.35} />
          </mesh>
        </group>
      );
    case 'charging_station':
      return (
        <group>
          <mesh castShadow receiveShadow position={[0, 0.62, 0]}>
            <boxGeometry args={[0.45, 1.24, 0.28]} />
            <meshStandardMaterial color="#16a34a" roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.82, 0.15]}>
            <boxGeometry args={[0.28, 0.32, 0.03]} />
            <meshStandardMaterial color="#dcfce7" roughness={0.24} />
          </mesh>
          <mesh position={[0.32, 0.38, 0.02]} rotation={[0, 0, 0.35]}>
            <torusGeometry args={[0.22, 0.018, 8, 24, Math.PI * 1.35]} />
            <meshStandardMaterial color="#111827" roughness={0.4} side={DoubleSide} />
          </mesh>
        </group>
      );
    case 'sign':
      return (
        <group>
          <mesh castShadow position={[0, 0.55, 0]}>
            <cylinderGeometry args={[0.035, 0.035, 1.1, 12]} />
            <meshStandardMaterial color="#475569" roughness={0.52} />
          </mesh>
          <mesh castShadow receiveShadow position={[0, 1.18, 0]}>
            <boxGeometry args={[0.72, 0.42, 0.06]} />
            <meshStandardMaterial color="#facc15" roughness={0.46} />
          </mesh>
          <Label text="!" y={1.18} />
        </group>
      );
    default:
      return (
        <mesh castShadow receiveShadow position={[0, 0.5, 0]}>
          <boxGeometry args={[1.1, 1, 0.9]} />
          <meshStandardMaterial color={color} roughness={0.68} />
        </mesh>
      );
  }
}

export function SceneObjectMesh({ object }: { object: WarehouseSceneObject }) {
  const [hovered, setHovered] = useState(false);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectedObjectType = useWarehouseStore((s) => s.selectedObjectType);
  const highlightedItemId = useWarehouseStore((s) => s.highlightedItemId);
  const highlightedObjectType = useWarehouseStore((s) => s.highlightedObjectType);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removeSceneObject = useWarehouseStore((s) => s.removeSceneObject);
  const canEditWarehouse = useCanEditWarehouse();
  const color = COLORS[object.kind] || '#64748b';
  const [x, y, z] = object.position;
  const label = object.name || SCENE_OBJECT_LABELS[object.kind];
  const isSelected =
    (selectedObjectType === 'sceneObject' && selectedItemId === object.id) ||
    (highlightedObjectType === 'sceneObject' && highlightedItemId === object.id);

  const handleClick = (e: { stopPropagation: () => void }) => {
    e.stopPropagation();
    if (selectedTool === 'delete' && canEditWarehouse) {
      removeSceneObject(object.id);
      return;
    }
    if (selectedTool === 'select' || ((selectedTool === 'move' || selectedTool === 'rotate') && canEditWarehouse)) {
      selectItem(isSelected ? null : object.id, 'sceneObject');
    }
  };

  return (
    <group
      position={[x, y, z]}
      rotation={[0, object.rotation, 0]}
      scale={object.scale}
      onClick={handleClick}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = selectedTool === 'delete' ? 'not-allowed' : selectedTool === 'move' ? 'move' : selectedTool === 'rotate' ? 'grab' : 'pointer';
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = '';
      }}
    >
      <ObjectModel kind={object.kind} label={label} color={color} />
      <Label text={label} y={2.55} visible={hovered || isSelected} />
      {(isSelected || (hovered && selectedTool === 'delete')) && (
        <mesh position={[0, 1.15, 0]}>
          <boxGeometry args={[3.75, 2.55, 2.05]} />
          <meshBasicMaterial
            color={selectedTool === 'delete' ? '#ef4444' : '#3b82f6'}
            wireframe
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </mesh>
      )}
    </group>
  );
}
