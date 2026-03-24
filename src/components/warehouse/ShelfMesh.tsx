import { useRef } from 'react';
import { Shelf, WarehouseItem, useWarehouseStore } from '@/store/warehouseStore';
import { ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';

interface ShelfMeshProps {
  shelf: Shelf;
  items: WarehouseItem[];
}

const SHELF_HEIGHT = 0.05;
const LEVEL_HEIGHT = 0.8;
const SHELF_DEPTH = 0.6;
const POST_SIZE = 0.05;

export const ShelfMesh = ({ shelf, items }: ShelfMeshProps) => {
  const groupRef = useRef<THREE.Group>(null);
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const addItem = useWarehouseStore((s) => s.addItem);
  const isSelected = selectedShelfId === shelf.id;

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'select' || selectedTool === 'item') {
      selectShelf(shelf.id);
    } else if (selectedTool === 'delete') {
      removeShelf(shelf.id);
    }
  };

  const handleShelfClick = (level: number) => (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (selectedTool === 'item') {
      const itemsOnLevel = items.filter((i) => i.shelfLevel === level);
      if (itemsOnLevel.length < 4) {
        addItem(shelf.id, level, `Товар`, '');
      }
    } else {
      selectShelf(shelf.id);
    }
  };

  const postColor = isSelected ? '#3b82f6' : '#6b7280';
  const shelfColor = isSelected ? '#2563eb' : '#4b5563';

  return (
    <group
      ref={groupRef}
      position={shelf.position}
      rotation={[0, shelf.rotation, 0]}
      onClick={handleClick}
    >
      {/* 4 vertical posts */}
      {[
        [-shelf.width / 2, SHELF_DEPTH / 2],
        [shelf.width / 2, SHELF_DEPTH / 2],
        [-shelf.width / 2, -SHELF_DEPTH / 2],
        [shelf.width / 2, -SHELF_DEPTH / 2],
      ].map(([x, z], i) => (
        <mesh key={`post-${i}`} position={[x, (shelf.levels * LEVEL_HEIGHT) / 2, z]} castShadow>
          <boxGeometry args={[POST_SIZE, shelf.levels * LEVEL_HEIGHT, POST_SIZE]} />
          <meshStandardMaterial color={postColor} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}

      {/* Shelf platforms */}
      {Array.from({ length: shelf.levels + 1 }).map((_, level) => (
        <mesh
          key={`shelf-${level}`}
          position={[0, level * LEVEL_HEIGHT, 0]}
          castShadow
          receiveShadow
          onClick={handleShelfClick(level)}
        >
          <boxGeometry args={[shelf.width + POST_SIZE, SHELF_HEIGHT, SHELF_DEPTH + POST_SIZE]} />
          <meshStandardMaterial color={shelfColor} metalness={0.4} roughness={0.5} />
        </mesh>
      ))}

      {/* Items on shelves */}
      {items.map((item) => {
        const boxSize = 0.25;
        const xOffset = (item.position - 1.5) * (boxSize + 0.1);
        const y = item.shelfLevel * LEVEL_HEIGHT + SHELF_HEIGHT / 2 + boxSize / 2;
        return (
          <mesh key={item.id} position={[xOffset, y, 0]} castShadow>
            <boxGeometry args={[boxSize, boxSize, boxSize]} />
            <meshStandardMaterial color={item.color} roughness={0.4} />
          </mesh>
        );
      })}

      {/* Selection glow */}
      {isSelected && (
        <mesh position={[0, (shelf.levels * LEVEL_HEIGHT) / 2, 0]}>
          <boxGeometry
            args={[shelf.width + 0.2, shelf.levels * LEVEL_HEIGHT + 0.2, SHELF_DEPTH + 0.2]}
          />
          <meshBasicMaterial color="#3b82f6" transparent opacity={0.08} />
        </mesh>
      )}
    </group>
  );
};
