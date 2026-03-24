import { useWarehouseStore } from '@/store/warehouseStore';
import { MousePointer2, PackagePlus, Trash2, Warehouse } from 'lucide-react';
import { cn } from '@/lib/utils';

const tools = [
  { id: 'select' as const, icon: MousePointer2, label: 'Выбрать', shortcut: 'V' },
  { id: 'shelf' as const, icon: Warehouse, label: 'Стеллаж', shortcut: 'S' },
  { id: 'item' as const, icon: PackagePlus, label: 'Товар', shortcut: 'I' },
  { id: 'delete' as const, icon: Trash2, label: 'Удалить', shortcut: 'D' },
];

export const Toolbar = () => {
  const selectedTool = useWarehouseStore((s) => s.selectedTool);
  const setTool = useWarehouseStore((s) => s.setTool);

  return (
    <div className="absolute top-4 left-1/2 -translate-x-1/2 z-10 flex gap-1 rounded-lg border border-border bg-card/90 backdrop-blur-md p-1">
      {tools.map(({ id, icon: Icon, label, shortcut }) => (
        <button
          key={id}
          onClick={() => setTool(id)}
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-all',
            selectedTool === id
              ? 'bg-primary text-primary-foreground glow-primary'
              : 'text-muted-foreground hover:text-foreground hover:bg-secondary'
          )}
          title={`${label} (${shortcut})`}
        >
          <Icon className="w-4 h-4" />
          <span className="hidden sm:inline">{label}</span>
        </button>
      ))}
    </div>
  );
};
