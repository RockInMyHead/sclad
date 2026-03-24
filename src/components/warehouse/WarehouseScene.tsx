import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, Environment } from '@react-three/drei';
import { WarehouseFloor } from './WarehouseFloor';
import { ShelfMesh } from './ShelfMesh';
import { useWarehouseStore } from '@/store/warehouseStore';
import { Suspense } from 'react';

export const WarehouseScene = () => {
  const shelves = useWarehouseStore((s) => s.shelves);
  const items = useWarehouseStore((s) => s.items);

  return (
    <Canvas
      shadows
      camera={{ position: [12, 10, 12], fov: 50 }}
      style={{ background: '#0f1219' }}
    >
      <Suspense fallback={null}>
        <ambientLight intensity={0.3} />
        <directionalLight
          position={[10, 15, 10]}
          intensity={1.2}
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
        />
        <pointLight position={[-5, 8, -5]} intensity={0.5} color="#3b82f6" />

        <WarehouseFloor />

        <Grid
          args={[30, 30]}
          position={[0, 0.01, 0]}
          cellSize={1}
          cellColor="#1e3a5f"
          sectionSize={5}
          sectionColor="#2563eb"
          fadeDistance={25}
          fadeStrength={1}
          infiniteGrid={false}
        />

        {shelves.map((shelf) => (
          <ShelfMesh
            key={shelf.id}
            shelf={shelf}
            items={items.filter((i) => i.shelfId === shelf.id)}
          />
        ))}

        <OrbitControls
          makeDefault
          maxPolarAngle={Math.PI / 2.1}
          minDistance={5}
          maxDistance={30}
        />
        <Environment preset="warehouse" />
      </Suspense>
    </Canvas>
  );
};
