import { WarehouseScene } from '@/components/warehouse/WarehouseScene';
import { Toolbar } from '@/components/warehouse/Toolbar';
import { InfoPanel } from '@/components/warehouse/InfoPanel';
import { HelpOverlay } from '@/components/warehouse/HelpOverlay';
import { Warehouse } from 'lucide-react';

const Index = () => {
  return (
    <div className="h-screen w-screen overflow-hidden bg-background relative">
      {/* Header */}
      <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
        <div className="flex items-center gap-2 rounded-lg border border-border bg-card/90 backdrop-blur-md px-3 py-2">
          <Warehouse className="w-5 h-5 text-primary" />
          <h1 className="font-mono text-sm font-bold text-foreground tracking-tight">
            УМНЫЙ СКЛАД
          </h1>
        </div>
      </div>

      <Toolbar />
      <InfoPanel />
      <HelpOverlay />

      {/* 3D Canvas */}
      <WarehouseScene />
    </div>
  );
};

export default Index;
