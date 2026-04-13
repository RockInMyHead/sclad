import { useState } from 'react';
import {
  useWarehouseStore,
  MAX_ITEMS_PER_LAYER,
  MAX_LAYERS_PER_PALLET,
  RACK_SPECS,
  RACK_TYPE_ORDER,
  BEAM_LENGTH_M,
  USABLE_BEAM_M,
  PALLET_SLOT_X,
  PALLET_DEPTH_M,
} from '@/store/warehouseStore';
import {
  Package,
  RotateCw,
  Trash2,
  X,
  QrCode,
  Layers,
  PlusCircle,
  Ruler,
  Weight,
  ArrowDownToLine,
  Copy,
  LayoutList,
} from 'lucide-react';
import { useIsAdmin } from '@/store/authStore';
import { ItemSearch } from '@/components/warehouse/ItemSearch';

import {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
} from '@/components/ui/drawer';

export const InfoPanel = () => {
  const isAdmin = useIsAdmin();
  const shelves = useWarehouseStore((s) => s.shelves);
  const pallets = useWarehouseStore((s) => s.pallets);
  const items = useWarehouseStore((s) => s.items);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);

  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const removePallet = useWarehouseStore((s) => s.removePallet);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const rotateShelf = useWarehouseStore((s) => s.rotateShelf);
  const quickFillPallet = useWarehouseStore((s) => s.quickFillPallet);
  const setShelfBeamTiers = useWarehouseStore((s) => s.setShelfBeamTiers);
  const setShelfLevelHeight = useWarehouseStore((s) => s.setShelfLevelHeight);
  const setShelfRackType = useWarehouseStore((s) => s.setShelfRackType);
  const layerAddTargetByPallet = useWarehouseStore((s) => s.layerAddTargetByPallet);
  const prepareNextLayerOnPallet = useWarehouseStore((s) => s.prepareNextLayerOnPallet);
  const clearLayerAddTargetOnPallet = useWarehouseStore((s) => s.clearLayerAddTargetOnPallet);
  const pendingItemDims = useWarehouseStore((s) => s.pendingItemDims);
  const setPendingItemDims = useWarehouseStore((s) => s.setPendingItemDims);
  const fitPendingDimsToLayerFootprint = useWarehouseStore((s) => s.fitPendingDimsToLayerFootprint);
  const applyPendingItemTemplateFromItem = useWarehouseStore((s) => s.applyPendingItemTemplateFromItem);
  const resetPendingItemDims = useWarehouseStore((s) => s.resetPendingItemDims);
  const mobileInfoPanelOpen = useWarehouseStore((s) => s.mobileInfoPanelOpen);
  const setMobileInfoPanelOpen = useWarehouseStore((s) => s.setMobileInfoPanelOpen);

  const [fillTarget, setFillTarget] = useState<string | null>(null);
  const [fillCount, setFillCount] = useState(4);

  const selectedShelf = shelves.find((s) => s.id === selectedShelfId);
  const selectedPallets = selectedShelf
    ? pallets
        .filter((p) => p.shelfId === selectedShelf.id)
        .sort((a, b) => a.shelfLevel - b.shelfLevel || a.position - b.position)
    : [];

  const totalItems = selectedPallets.reduce(
    (acc, p) => acc + items.filter((i) => i.palletId === p.id).length,
    0,
  );

  const templateSourceItems = selectedPallets.length
    ? items
        .filter((i) => selectedPallets.some((p) => p.id === i.palletId))
        .sort((a, b) => a.name.localeCompare(b.name, 'ru'))
    : [];

  const handleFill = (palletId: string) => {
    quickFillPallet(palletId, fillCount);
    setFillTarget(null);
    setFillCount(4);
  };

  const maxFill = MAX_ITEMS_PER_LAYER * MAX_LAYERS_PER_PALLET;

  const renderContent = () => (
    <>
      <div className="rounded-[4px] border border-[#66473B] bg-[#181818]/95 p-2 backdrop-blur-md sm:p-3 space-y-2">
        <h2 className="font-['General_Sans'] text-[10px] font-medium uppercase tracking-[0.2em] text-[#B6A596]">
          Где товар
        </h2>
        <ItemSearch />
      </div>

      {/* Stats */}
      <div className="rounded-[4px] border border-[#66473B] bg-[#181818]/95 p-3 backdrop-blur-md sm:p-4">
        <h2 className="mb-2 font-['General_Sans'] text-xs font-medium uppercase tracking-[0.18em] text-[#B6A596] sm:mb-3">
          Статистика
        </h2>
        <div className="grid grid-cols-3 gap-2">
          <div className="rounded-[4px] bg-[#35211A]/70 p-1.5 text-center sm:p-2.5">
            <div className="font-mono text-lg font-bold text-[#EBDCC4] sm:text-xl">{shelves.length}</div>
            <div className="text-[9px] text-[#B6A596] sm:text-[10px]">Стеллажей</div>
          </div>
          <div className="rounded-[4px] bg-[#35211A]/70 p-1.5 text-center sm:p-2.5">
            <div className="font-mono text-lg font-bold text-[#EBDCC4] sm:text-xl">{pallets.length}</div>
            <div className="text-[9px] text-[#B6A596] sm:text-[10px]">Палет</div>
          </div>
          <div className="rounded-[4px] bg-[#35211A]/70 p-1.5 text-center sm:p-2.5">
            <div className="font-mono text-lg font-bold text-[#EBDCC4] sm:text-xl">{items.length}</div>
            <div className="text-[9px] text-[#B6A596] sm:text-[10px]">Товаров</div>
          </div>
        </div>
      </div>

      {/* Selected shelf details */}
      {selectedShelf && (
        <div className="flex-1 overflow-auto rounded-[4px] border border-[#66473B] bg-[#181818]/95 p-4 scrollbar-thin backdrop-blur-md">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-['Clash_Grotesk'] text-sm font-bold uppercase tracking-wide text-[#DC9F85]">
              {selectedShelf.name}
            </h2>
            <button
              onClick={() => selectShelf(null)}
              className="text-[#B6A596] transition-colors hover:text-[#EBDCC4]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {isAdmin ? (
            <div className="flex gap-2 mb-3">
              <button
                onClick={() => rotateShelf(selectedShelf.id)}
                className="flex items-center gap-1 rounded-[4px] bg-[#35211A] px-2 py-1 text-xs text-[#EBDCC4] hover:bg-[#66473B]"
              >
                <RotateCw className="w-3 h-3" /> Повернуть
              </button>
              <button
                onClick={() => removeShelf(selectedShelf.id)}
                className="flex items-center gap-1 rounded-[4px] border border-[#66473B] bg-[#35211A] px-2 py-1 text-xs text-[#DC9F85] hover:bg-[#66473B]"
              >
                <Trash2 className="w-3 h-3" /> Удалить
              </button>
            </div>
          ) : (
            <p className="mb-3 text-[10px] leading-snug text-[#B6A596]">
              Режим сотрудника: настройка недоступна.
            </p>
          )}

          <div className="mb-3 flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-[#B6A596]">
            <Weight className="h-3 w-3 shrink-0" />
            <span className="font-semibold text-[#DC9F85]">{RACK_SPECS[selectedShelf.rackType].label}</span>
            <span>·</span>
            <span>Палет: {selectedPallets.length}</span>
            <span>·</span>
            <span>Товаров: {totalItems}</span>
          </div>

          {isAdmin && (
            <div className="mb-3 space-y-2 rounded-[4px] border border-[#66473B]/80 bg-[#35211A]/40 p-2.5">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-[#B6A596]">
                  Ярусов
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={selectedShelf.beamTiers}
                    onChange={(e) =>
                      setShelfBeamTiers(selectedShelf.id, parseInt(e.target.value, 10) || 1)
                    }
                    className="rounded-[4px] border border-[#66473B] bg-[#181818] px-2 py-1 font-mono text-xs text-[#EBDCC4]"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] text-[#B6A596]">
                  Высота (мм)
                  <input
                    type="number"
                    min={550}
                    max={3500}
                    step={50}
                    value={Math.round(selectedShelf.levelHeight * 1000)}
                    onChange={(e) =>
                      setShelfLevelHeight(selectedShelf.id, (parseInt(e.target.value, 10) || 1800) / 1000)
                    }
                    className="rounded-[4px] border border-[#66473B] bg-[#181818] px-2 py-1 font-mono text-xs text-[#EBDCC4]"
                  />
                </label>
              </div>
            </div>
          )}

          <div className="mb-3 space-y-2 rounded-[4px] border border-[#66473B]/80 bg-[#35211A]/50 p-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-wide text-[#B6A596]">
                <Ruler className="w-3 h-3" />
                Новый товар
              </div>
              <button
                type="button"
                onClick={() => resetPendingItemDims()}
                className="rounded-[4px] border border-[#66473B] px-2 py-0.5 text-[9px] text-[#B6A596] hover:bg-[#35211A]"
              >
                Сброс
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <label className="flex flex-col gap-1 text-[10px] text-[#B6A596]">
                Ш
                <input
                  type="number"
                  min={50}
                  step={10}
                  value={Math.round(pendingItemDims.sizeW * 1000)}
                  onChange={(e) =>
                    setPendingItemDims({ sizeW: (parseInt(e.target.value, 10) || 50) / 1000 })
                  }
                  className="w-full rounded-[4px] border border-[#66473B] bg-[#181818] px-2 py-1 font-mono text-xs text-[#EBDCC4]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[10px] text-[#B6A596]">
                Г
                <input
                  type="number"
                  min={50}
                  step={10}
                  value={Math.round(pendingItemDims.sizeD * 1000)}
                  onChange={(e) =>
                    setPendingItemDims({ sizeD: (parseInt(e.target.value, 10) || 50) / 1000 })
                  }
                  className="w-full rounded-[4px] border border-[#66473B] bg-[#181818] px-2 py-1 font-mono text-xs text-[#EBDCC4]"
                />
              </label>
              <label className="flex flex-col gap-1 text-[10px] text-[#B6A596]">
                В
                <input
                  type="number"
                  min={50}
                  step={10}
                  value={Math.round(pendingItemDims.sizeH * 1000)}
                  onChange={(e) =>
                    setPendingItemDims({ sizeH: (parseInt(e.target.value, 10) || 50) / 1000 })
                  }
                  className="w-full rounded-[4px] border border-[#66473B] bg-[#181818] px-2 py-1 font-mono text-xs text-[#EBDCC4]"
                />
              </label>
            </div>
          </div>

          {selectedPallets.length > 0 && (
            <div className="space-y-3">
              {selectedPallets.map((pallet) => {
                const palletItems = items
                  .filter((i) => i.palletId === pallet.id)
                  .sort((a, b) => a.layer - b.layer || a.position - b.position);

                const layerCount = palletItems.length > 0
                  ? Math.max(...palletItems.map((i) => i.layer)) + 1
                  : 0;
                const manualLayer = layerAddTargetByPallet[pallet.id];

                return (
                  <div
                    key={pallet.id}
                    className="rounded-[4px] border border-[#66473B]/70 bg-[#35211A]/35 p-2.5"
                  >
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Package className="h-3.5 w-3.5 text-[#DC9F85]" />
                        <span className="font-mono text-xs font-semibold text-[#EBDCC4]">
                          {pallet.name}
                        </span>
                      </div>
                      <button
                        onClick={() => removePallet(pallet.id)}
                        className="p-0.5 text-[#B6A596] hover:text-[#DC9F85]"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>

                    <div className="mb-2 flex flex-wrap items-center gap-2 font-mono text-[10px] text-[#B6A596]">
                      <span>{layerCount} сл.</span>
                      <span>{palletItems.length} шт.</span>
                    </div>

                    {fillTarget === pallet.id ? (
                      <div className="flex items-center gap-1.5 mb-2">
                        <input
                          type="number"
                          min={1}
                          max={maxFill - palletItems.length}
                          value={fillCount}
                          onChange={(e) => setFillCount(Math.max(1, parseInt(e.target.value) || 1))}
                          className="w-14 rounded-[4px] border border-[#66473B] bg-[#181818] px-1 py-0.5 text-center text-xs text-[#EBDCC4]"
                          autoFocus
                          onKeyDown={(e) => e.key === 'Enter' && handleFill(pallet.id)}
                        />
                        <button
                          onClick={() => handleFill(pallet.id)}
                          className="rounded-[4px] bg-[#DC9F85] px-2 py-0.5 text-xs text-[#181818] hover:opacity-90"
                        >
                          OK
                        </button>
                        <button
                          onClick={() => setFillTarget(null)}
                          className="text-[#B6A596]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setFillTarget(pallet.id);
                          setFillCount(4);
                        }}
                        className="mb-2 flex w-full items-center justify-center gap-1 rounded-[4px] bg-[#DC9F85]/15 px-2 py-1 text-[10px] text-[#DC9F85] transition-colors hover:bg-[#DC9F85]/25"
                      >
                        <PlusCircle className="w-3 h-3" /> Заполнить
                      </button>
                    )}

                    {palletItems.length > 0 && (
                      <div className="space-y-1">
                        {palletItems.map((item) => (
                          <div
                            key={item.id}
                            className="flex items-center justify-between rounded-[4px] bg-[#35211A]/60 px-2 py-1"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <div
                                className="w-2 rounded-sm shrink-0 aspect-square"
                                style={{ backgroundColor: item.color }}
                              />
                              <span className="max-w-[6rem] truncate text-[10px] text-[#EBDCC4]">
                                {item.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-0.5">
                              <button
                                onClick={() => selectItem(item.id)}
                                className="p-0.5 text-[#B6A596] hover:text-[#DC9F85]"
                              >
                                <QrCode className="w-3 h-3" />
                              </button>
                              <button
                                onClick={() => removeItem(item.id)}
                                className="p-0.5 text-[#B6A596] hover:text-[#DC9F85]"
                              >
                                <Trash2 className="w-2.5 h-2.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Shelf list */}
      {!selectedShelf && shelves.length > 0 && (
        <div className="flex-1 overflow-auto rounded-[4px] border border-[#66473B] bg-[#181818]/95 p-4 scrollbar-thin backdrop-blur-md">
          <h2 className="mb-3 font-['General_Sans'] text-xs font-medium uppercase tracking-[0.18em] text-[#B6A596]">
            Объекты
          </h2>
          <div className="space-y-1.5">
            {shelves.map((shelf) => {
              const shelfPallets = pallets.filter((p) => p.shelfId === shelf.id);
              const palletIds = new Set(shelfPallets.map((p) => p.id));
              const itemCount = items.filter((i) => palletIds.has(i.palletId)).length;

              return (
                <button
                  key={shelf.id}
                  onClick={() => selectShelf(shelf.id)}
                  className="flex w-full items-center justify-between rounded-[4px] bg-[#35211A]/60 px-2.5 py-1.5 text-xs transition-colors hover:bg-[#35211A] sm:px-3 sm:py-2 sm:text-sm"
                >
                  <span className="truncate text-[#EBDCC4]">{shelf.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[10px] text-[#B6A596] sm:text-xs">
                    <span className="flex items-center gap-0.5">
                      <Package className="w-3 h-3" /> {shelfPallets.length}
                    </span>
                    <span>{itemCount} шт.</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </>
  );

  return (
    <>
      {/* Desktop Version */}
      <div className="absolute right-4 top-[5.5rem] bottom-4 z-10 hidden w-80 flex-col gap-3 sm:flex">
        {renderContent()}
      </div>

      {/* Mobile: панель только по кнопке (не перекрывает сцену постоянно) */}
      <div className="sm:hidden">
        {!mobileInfoPanelOpen && (
          <button
            type="button"
            onClick={() => setMobileInfoPanelOpen(true)}
            className="fixed bottom-[calc(8rem+env(safe-area-inset-bottom,0px))] left-3 z-30 flex items-center gap-2 rounded-[4px] border border-[#66473B] bg-[#DC9F85] px-4 py-3 font-['General_Sans'] text-sm font-semibold text-[#181818] active:scale-[0.98]"
          >
            <LayoutList className="h-5 w-5 shrink-0" />
            Панель склада
          </button>
        )}
        <Drawer open={mobileInfoPanelOpen} onOpenChange={setMobileInfoPanelOpen}>
          <DrawerContent className="max-h-[88vh] border-[#66473B] bg-[#181818]/98 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] backdrop-blur-lg">
            <DrawerHeader className="px-0 pb-2">
              <DrawerTitle className="font-['Clash_Grotesk'] text-sm font-bold uppercase tracking-wide text-[#B6A596]">
                {selectedShelfId ? 'Стеллаж' : 'Панель управления'}
              </DrawerTitle>
            </DrawerHeader>
            <div className="flex flex-col gap-3 overflow-y-auto pb-2 max-h-[min(72vh,calc(100dvh-8rem))] overscroll-contain">
              {renderContent()}
            </div>
          </DrawerContent>
        </Drawer>
      </div>
    </>
  );
};
