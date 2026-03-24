import { useWarehouseStore } from '@/store/warehouseStore';
import { Package, RotateCw, Trash2, X } from 'lucide-react';

export const InfoPanel = () => {
  const shelves = useWarehouseStore((s) => s.shelves);
  const items = useWarehouseStore((s) => s.items);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const rotateShelf = useWarehouseStore((s) => s.rotateShelf);

  const selectedShelf = shelves.find((s) => s.id === selectedShelfId);
  const shelfItems = selectedShelf
    ? items.filter((i) => i.shelfId === selectedShelf.id)
    : [];

  return (
    <div className="absolute right-4 top-4 bottom-4 w-72 z-10 flex flex-col gap-3">
      {/* Stats */}
      <div className="rounded-lg border border-border bg-card/90 backdrop-blur-md p-4">
        <h2 className="font-mono text-xs text-muted-foreground mb-3 uppercase tracking-wider">
          Статистика
        </h2>
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-md bg-secondary p-3">
            <div className="text-2xl font-mono font-bold text-foreground">{shelves.length}</div>
            <div className="text-xs text-muted-foreground">Стеллажей</div>
          </div>
          <div className="rounded-md bg-secondary p-3">
            <div className="text-2xl font-mono font-bold text-foreground">{items.length}</div>
            <div className="text-xs text-muted-foreground">Товаров</div>
          </div>
        </div>
      </div>

      {/* Selected shelf details */}
      {selectedShelf && (
        <div className="rounded-lg border border-primary/30 bg-card/90 backdrop-blur-md p-4 flex-1 overflow-auto scrollbar-thin">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-mono text-sm font-semibold text-primary">
              {selectedShelf.name}
            </h2>
            <button
              onClick={() => selectShelf(null)}
              className="text-muted-foreground hover:text-foreground"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex gap-2 mb-4">
            <button
              onClick={() => rotateShelf(selectedShelf.id)}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              <RotateCw className="w-3 h-3" /> Повернуть
            </button>
            <button
              onClick={() => removeShelf(selectedShelf.id)}
              className="flex items-center gap-1 text-xs px-2 py-1 rounded bg-destructive/20 text-destructive hover:bg-destructive/30"
            >
              <Trash2 className="w-3 h-3" /> Удалить
            </button>
          </div>

          <div className="text-xs text-muted-foreground mb-2">
            Полок: {selectedShelf.levels} | Товаров: {shelfItems.length}
          </div>

          {shelfItems.length > 0 && (
            <div className="space-y-1.5">
              {shelfItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded bg-secondary/50 px-2 py-1.5"
                >
                  <div className="flex items-center gap-2">
                    <div
                      className="w-3 h-3 rounded-sm"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="text-xs text-foreground">{item.name}</span>
                    <span className="text-xs text-muted-foreground">ур.{item.shelfLevel}</span>
                  </div>
                  <button
                    onClick={() => removeItem(item.id)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {shelfItems.length === 0 && (
            <p className="text-xs text-muted-foreground italic">
              Выберите инструмент "Товар" и кликните на полку
            </p>
          )}
        </div>
      )}

      {/* Shelf list */}
      {!selectedShelf && shelves.length > 0 && (
        <div className="rounded-lg border border-border bg-card/90 backdrop-blur-md p-4 flex-1 overflow-auto scrollbar-thin">
          <h2 className="font-mono text-xs text-muted-foreground mb-3 uppercase tracking-wider">
            Объекты
          </h2>
          <div className="space-y-1.5">
            {shelves.map((shelf) => {
              const count = items.filter((i) => i.shelfId === shelf.id).length;
              return (
                <button
                  key={shelf.id}
                  onClick={() => selectShelf(shelf.id)}
                  className="w-full flex items-center justify-between rounded bg-secondary/50 px-3 py-2 text-sm hover:bg-secondary transition-colors"
                >
                  <span className="text-foreground">{shelf.name}</span>
                  <span className="flex items-center gap-1 text-xs text-muted-foreground">
                    <Package className="w-3 h-3" /> {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
