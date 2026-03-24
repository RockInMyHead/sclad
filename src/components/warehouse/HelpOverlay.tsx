import { useWarehouseStore } from '@/store/warehouseStore';

const hints: Record<string, string> = {
  select: 'Кликните на стеллаж для просмотра информации',
  shelf: 'Кликните на пол склада, чтобы разместить стеллаж',
  item: 'Выберите стеллаж, затем кликните на полку, чтобы добавить товар',
  delete: 'Кликните на стеллаж, чтобы удалить его',
};

export const HelpOverlay = () => {
  const tool = useWarehouseStore((s) => s.selectedTool);

  return (
    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-10 rounded-lg border border-border bg-card/80 backdrop-blur-md px-4 py-2">
      <p className="text-xs text-muted-foreground">{hints[tool]}</p>
    </div>
  );
};
