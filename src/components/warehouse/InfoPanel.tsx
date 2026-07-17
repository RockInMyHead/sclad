import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  useWarehouseStore,
  MAX_ITEMS_PER_LAYER,
  MAX_LAYERS_PER_PALLET,
  RACK_SPECS,
  getShelfSlotCount,
  getShelfPalletSlotWidth,
  getShelfPalletSlotDepth,
  getPalletRenderSize,
  getShelfLevelHeight,
  getShelfLevelLoadLimitKg,
  getShelfTotalHeight,
  MIN_PALLET_SIZE_M,
  MAX_PALLET_WIDTH_M,
  MAX_PALLET_DEPTH_M,
  PALLET_DEPTH_M,
  MIN_PALLET_HEIGHT_M,
  MAX_PALLET_HEIGHT_M,
  DEFAULT_PALLET_DECK_COUNT,
  MIN_PALLET_DECK_COUNT,
  MAX_PALLET_DECK_COUNT,
  normalizePalletName,
} from '@/store/warehouseStore';
import { Package, RotateCw, Trash2, X, QrCode, PlusCircle, Ruler, Weight } from 'lucide-react';
import { useCanEditWarehouse } from '@/store/authStore';
import { Drawer, DrawerContent, DrawerHeader, DrawerTitle } from '@/components/ui/drawer';

function buildShelfLevelQrId(shelfId: string, level: number) {
  return `shelf-level:${shelfId}:${Math.max(0, Math.floor(level))}`;
}

function shelfNumber(name: string): number | null {
  const match = name.match(/(\d+)\s*$/);
  if (!match) return null;
  const n = Number(match[1]);
  return Number.isFinite(n) ? n : null;
}

function EditableTitle({
  value,
  onSave,
  canEdit,
  className = '',
}: {
  value: string;
  onSave: (val: string) => void;
  canEdit: boolean;
  className?: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement>(null);

  const commit = useCallback(() => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) onSave(trimmed);
    setDraft(trimmed || value);
    setEditing(false);
  }, [draft, value, onSave]);

  if (editing && canEdit) {
    return (
      <input
        ref={inputRef}
        type="text"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setDraft(value); setEditing(false); } }}
        className={`h-8 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm font-black uppercase tracking-wide text-slate-950 outline-none ring-2 ring-slate-400/40 ${className}`}
        autoFocus
      />
    );
  }

  return (
    <h2
      className={`text-sm font-black uppercase tracking-wide text-slate-950 ${canEdit ? 'cursor-pointer hover:text-slate-600' : ''} ${className}`}
      onClick={() => { if (canEdit) { setDraft(value); setEditing(true); setTimeout(() => inputRef.current?.focus(), 0); } }}
      title={canEdit ? 'Нажмите чтобы переименовать' : undefined}
    >
      {value}
    </h2>
  );
}

function PalletSizeInput({
  label,
  value,
  min,
  max,
  step,
  onCommit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onCommit: (value: number) => void;
}) {
  const valueMm = Math.round(value * 1000);
  const minMm = Math.round(min * 1000);
  const maxMm = Math.round(max * 1000);
  const [draft, setDraft] = useState(String(valueMm));

  useEffect(() => {
    setDraft(String(valueMm));
  }, [valueMm]);

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    onCommit(Math.min(maxMm, Math.max(minMm, parsed)) / 1000);
  };

  return (
    <label className="flex flex-col gap-1 text-[10px] text-slate-500">
      {label}
      <input
        type="number"
        min={minMm}
        max={maxMm}
        step={step}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          commit(e.target.value);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-2 text-xs text-slate-900"
      />
    </label>
  );
}

function PalletWeightInput({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value * 10) / 10));

  useEffect(() => {
    setDraft(String(Math.round(value * 10) / 10));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number.parseFloat(raw.replace(',', '.'));
    if (!Number.isFinite(parsed)) return;
    onCommit(Math.max(0, Math.round(parsed * 10) / 10));
  };

  return (
    <label className="flex flex-col gap-1 text-[10px] text-slate-500">
      Масса, кг
      <input
        type="number"
        min={0}
        step={0.1}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          commit(e.target.value);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900"
      />
    </label>
  );
}

function PalletDeckCountInput({
  value,
  onCommit,
}: {
  value: number;
  onCommit: (value: number) => void;
}) {
  const [draft, setDraft] = useState(String(Math.round(value)));

  useEffect(() => {
    setDraft(String(Math.round(value)));
  }, [value]);

  const commit = (raw: string) => {
    const parsed = Number.parseInt(raw, 10);
    if (!Number.isFinite(parsed)) return;
    onCommit(Math.min(MAX_PALLET_DECK_COUNT, Math.max(MIN_PALLET_DECK_COUNT, parsed)));
  };

  return (
    <label className="flex flex-col gap-1 text-[10px] text-slate-500">
      РџРѕР»РѕРє
      <input
        type="number"
        min={MIN_PALLET_DECK_COUNT}
        max={MAX_PALLET_DECK_COUNT}
        step={1}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          commit(e.target.value);
        }}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur();
        }}
        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-900"
      />
    </label>
  );
}

export const InfoPanel = () => {
  const canEditWarehouse = useCanEditWarehouse();
  const shelves = useWarehouseStore((s) => s.shelves);
  const pallets = useWarehouseStore((s) => s.pallets);
  const boxes = useWarehouseStore((s) => s.boxes);
  const items = useWarehouseStore((s) => s.items);
  const sceneObjects = useWarehouseStore((s) => s.sceneObjects);
  const selectedShelfId = useWarehouseStore((s) => s.selectedShelfId);
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectedObjectType = useWarehouseStore((s) => s.selectedObjectType);
  const mobileInfoPanelOpen = useWarehouseStore((s) => s.mobileInfoPanelOpen);
  const setMobileInfoPanelOpen = useWarehouseStore((s) => s.setMobileInfoPanelOpen);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const removeShelf = useWarehouseStore((s) => s.removeShelf);
  const removePallet = useWarehouseStore((s) => s.removePallet);
  const removeBox = useWarehouseStore((s) => s.removeBox);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const rotateShelf = useWarehouseStore((s) => s.rotateShelf);
  const rotateObject = useWarehouseStore((s) => s.rotateObject);
  const quickFillPallet = useWarehouseStore((s) => s.quickFillPallet);
  const setShelfBeamTiers = useWarehouseStore((s) => s.setShelfBeamTiers);
  const setShelfLevelHeight = useWarehouseStore((s) => s.setShelfLevelHeight);
  const setShelfTierHeight = useWarehouseStore((s) => s.setShelfTierHeight);
  const setShelfTierLoadLimit = useWarehouseStore((s) => s.setShelfTierLoadLimit);
  const setShelfWidth = useWarehouseStore((s) => s.setShelfWidth);
  const setShelfDepth = useWarehouseStore((s) => s.setShelfDepth);
  const setShelfTotalHeight = useWarehouseStore((s) => s.setShelfTotalHeight);
  const setPalletSize = useWarehouseStore((s) => s.setPalletSize);
  const setPalletCondition = useWarehouseStore((s) => s.setPalletCondition);
  const setBoxCondition = useWarehouseStore((s) => s.setBoxCondition);
  const updateShelfFields = useWarehouseStore((s) => s.updateShelfFields);
  const updatePalletFields = useWarehouseStore((s) => s.updatePalletFields);
  const updateBoxFields = useWarehouseStore((s) => s.updateBoxFields);
  const pendingItemDims = useWarehouseStore((s) => s.pendingItemDims);
  const setPendingItemDims = useWarehouseStore((s) => s.setPendingItemDims);
  const resetPendingItemDims = useWarehouseStore((s) => s.resetPendingItemDims);

  const [fillTarget, setFillTarget] = useState<string | null>(null);
  const [fillCount, setFillCount] = useState(4);
  const [openShelfLevels, setOpenShelfLevels] = useState<Record<number, boolean>>({});

  const sortedShelves = useMemo(
    () =>
      [...shelves].sort((a, b) => {
        const an = shelfNumber(a.name);
        const bn = shelfNumber(b.name);
        if (an !== null && bn !== null && an !== bn) return an - bn;
        if (an !== null && bn === null) return -1;
        if (an === null && bn !== null) return 1;
        return a.name.localeCompare(b.name, 'ru', { numeric: true, sensitivity: 'base' });
      }),
    [shelves],
  );

  const selectedShelf = shelves.find((s) => s.id === selectedShelfId);
  const selectedPallet = selectedObjectType === 'pallet' ? pallets.find((p) => p.id === selectedItemId) : null;
  const selectedPalletShelf = selectedPallet ? shelves.find((s) => s.id === selectedPallet.shelfId) : null;
  const selectedPalletName = selectedPallet ? normalizePalletName(selectedPallet.name, pallets.findIndex((p) => p.id === selectedPallet.id)) : '';
  const selectedBox = selectedObjectType === 'box' ? boxes.find((b) => b.id === selectedItemId) : null;
  const selectedItem = selectedObjectType === 'item' ? items.find((item) => item.id === selectedItemId) : null;
  const selectedSceneObject = selectedObjectType === 'sceneObject' ? sceneObjects.find((object) => object.id === selectedItemId) : null;
  const selectedRotatable =
    selectedObjectType && selectedItemId && selectedObjectType !== 'zone' && selectedObjectType !== 'shelfLevel'
      ? { id: selectedItemId, type: selectedObjectType, name: selectedItem?.name || selectedPalletName || selectedBox?.name || selectedSceneObject?.name || 'Объект' }
      : null;
  const selectedPallets = selectedShelf
    ? pallets.filter((p) => p.shelfId === selectedShelf.id).sort((a, b) => a.shelfLevel - b.shelfLevel || a.position - b.position)
    : [];
  const selectedBoxes = selectedShelf
    ? boxes.filter((b) => b.shelfId === selectedShelf.id).sort((a, b) => a.shelfLevel - b.shelfLevel || a.position - b.position)
    : [];
  const selectedShelfPalletIds = new Set(selectedPallets.map((p) => p.id));
  const selectedShelfBoxIds = new Set(selectedBoxes.map((b) => b.id));
  const selectedShelfItems = selectedShelf
    ? items
        .filter(
          (item) =>
            item.shelfId === selectedShelf.id ||
            (item.palletId && selectedShelfPalletIds.has(item.palletId)) ||
            (item.boxId && selectedShelfBoxIds.has(item.boxId)),
        )
        .sort((a, b) => (a.shelfLevel ?? 0) - (b.shelfLevel ?? 0) || (a.shelfSlot ?? 0) - (b.shelfSlot ?? 0) || a.layer - b.layer || a.position - b.position)
    : [];
  const selectedShelfLevelLoadKg = useMemo(() => {
    if (!selectedShelf) return [];
    const loadByLevel = Array.from({ length: selectedShelf.beamTiers }, () => 0);
    const palletById = new Map(pallets.map((pallet) => [pallet.id, pallet]));
    const boxById = new Map(boxes.map((box) => [box.id, box]));

    selectedPallets.forEach((pallet) => {
      const level = Math.max(0, Math.min(selectedShelf.beamTiers - 1, pallet.shelfLevel));
      loadByLevel[level] += Math.max(0, Number(pallet.weightKg) || 0);
    });

    selectedShelfItems.forEach((item) => {
      let level = item.shelfLevel ?? 0;
      if (item.palletId) {
        level = palletById.get(item.palletId)?.shelfLevel ?? level;
      } else if (item.boxId) {
        const box = boxById.get(item.boxId);
        const parentPallet = box?.parentPalletId ? palletById.get(box.parentPalletId) : null;
        level = parentPallet?.shelfLevel ?? box?.shelfLevel ?? level;
      }
      const safeLevel = Math.max(0, Math.min(selectedShelf.beamTiers - 1, level));
      loadByLevel[safeLevel] += Math.max(0, Number(item.weightKg) || 0);
    });

    return loadByLevel;
  }, [boxes, pallets, selectedPallets, selectedShelf, selectedShelfItems]);
  const selectedShelfLevels = useMemo(() => {
    if (!selectedShelf) return [];
    const palletById = new Map(pallets.map((pallet) => [pallet.id, pallet]));
    const boxById = new Map(boxes.map((box) => [box.id, box]));

    return Array.from({ length: selectedShelf.beamTiers }, (_, level) => {
      const levelPallets = selectedPallets.filter((pallet) => pallet.shelfLevel === level);
      const levelBoxes = selectedBoxes.filter((box) => box.shelfLevel === level && !box.parentPalletId);
      const levelItems = selectedShelfItems.filter((item) => {
        if (item.palletId) return palletById.get(item.palletId)?.shelfLevel === level;
        if (item.boxId) {
          const box = boxById.get(item.boxId);
          const parentPallet = box?.parentPalletId ? palletById.get(box.parentPalletId) : null;
          return (parentPallet?.shelfLevel ?? box?.shelfLevel) === level;
        }
        return item.shelfId === selectedShelf.id && (item.shelfLevel ?? 0) === level;
      });
      const total = levelPallets.length + levelBoxes.length + levelItems.length;
      return { level, pallets: levelPallets, boxes: levelBoxes, items: levelItems, total };
    });
  }, [boxes, pallets, selectedBoxes, selectedPallets, selectedShelf, selectedShelfItems]);

  const totalItems = selectedShelfItems.length;
  const maxFill = MAX_ITEMS_PER_LAYER * MAX_LAYERS_PER_PALLET;

  const handleFill = (palletId: string) => {
    quickFillPallet(palletId, fillCount);
    setFillTarget(null);
    setFillCount(4);
  };

  const handleRemoveShelf = (shelfId: string) => {
    const shelf = shelves.find((row) => row.id === shelfId);
    const shelfPallets = pallets.filter((pallet) => pallet.shelfId === shelfId);
    const shelfBoxes = boxes.filter((box) => box.shelfId === shelfId);
    const shelfPalletIds = new Set(shelfPallets.map((pallet) => pallet.id));
    const shelfBoxIds = new Set(shelfBoxes.map((box) => box.id));
    const shelfItems = items.filter(
      (item) =>
        item.shelfId === shelfId ||
        (item.palletId && shelfPalletIds.has(item.palletId)) ||
        (item.boxId && shelfBoxIds.has(item.boxId)),
    );

    const confirmed = window.confirm(
      `Удалить ${shelf?.name || 'стеллаж'}?\n\nВместе со стеллажом удалятся:\n- палеты: ${shelfPallets.length}\n- коробки: ${shelfBoxes.length}\n- товары: ${shelfItems.length}`,
    );
    if (confirmed) removeShelf(shelfId);
  };

  const content = (
    <div className="space-y-3">
      {canEditWarehouse && selectedRotatable && (
        <div className="rounded-2xl border border-slate-200 bg-white/90 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Выбран объект</p>
              <p className="truncate text-xs font-black text-slate-950">{selectedRotatable.name}</p>
            </div>
            <button
              type="button"
              onClick={() => rotateObject(selectedRotatable.id, selectedRotatable.type)}
              className="inline-flex min-h-10 shrink-0 items-center justify-center gap-1 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white"
              title="Повернуть на 90°"
            >
              <RotateCw className="h-3 w-3" /> Повернуть
            </button>
          </div>
        </div>
      )}
      {selectedPallet && (
        <div className="rounded-2xl border border-white/70 bg-white/90 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md sm:p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Палета</p>
              <EditableTitle
                value={selectedPalletName}
                onSave={(val) => updatePalletFields(selectedPallet.id, { name: val })}
                canEdit={canEditWarehouse}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {selectedPalletShelf
                  ? `${selectedPalletShelf.name}, ярус ${selectedPallet.shelfLevel + 1}, слот ${selectedPallet.position + 1}`
                  : 'Палета на полу зоны хранения'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button onClick={() => selectItem(selectedPallet.id, 'pallet', true)} className="inline-flex min-h-9 items-center gap-1 rounded-full bg-slate-50 px-3 text-xs font-bold text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900" title="QR палеты">
                <QrCode className="h-4 w-4" />
                QR
              </button>
              <button onClick={() => selectItem(null)} className="rounded-full bg-slate-50 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {canEditWarehouse && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <button
                type="button"
                onClick={() => setPalletCondition(selectedPallet.id, selectedPallet.condition === 'damaged' ? 'normal' : 'damaged')}
                className={`min-h-10 w-full rounded-full text-xs font-black ${
                  selectedPallet.condition === 'damaged'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {selectedPallet.condition === 'damaged' ? 'Палета повреждена' : 'Палета целая'}
              </button>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Ширина, мм', 'sizeW', MIN_PALLET_SIZE_M, MAX_PALLET_WIDTH_M, 10],
                  ['Глубина, мм', 'sizeD', MIN_PALLET_SIZE_M, Math.min(MAX_PALLET_DEPTH_M, (selectedPalletShelf ? getShelfPalletSlotDepth(selectedPalletShelf) : PALLET_DEPTH_M) * 0.94), 10],
                  ['Высота, мм', 'sizeH', MIN_PALLET_HEIGHT_M, MAX_PALLET_HEIGHT_M, 5],
                ].map(([label, key, min, max, step]) => {
                  const dimKey = key as 'sizeW' | 'sizeD' | 'sizeH';
                  const slotWidth = selectedPalletShelf ? getShelfPalletSlotWidth(selectedPalletShelf) : undefined;
                  const value = getPalletRenderSize(selectedPallet, selectedPalletShelf, slotWidth)[dimKey];
                  return (
                    <PalletSizeInput
                      key={dimKey}
                      label={label as string}
                      value={value}
                      min={min as number}
                      max={max as number}
                      step={step as number}
                      onCommit={(nextValue) => setPalletSize(selectedPallet.id, { [dimKey]: nextValue })}
                    />
                  );
                })}
              </div>
              <PalletWeightInput
                value={selectedPallet.weightKg ?? 10}
                onCommit={(weightKg) => updatePalletFields(selectedPallet.id, { weightKg })}
              />
              <PalletDeckCountInput
                value={selectedPallet.deckCount ?? DEFAULT_PALLET_DECK_COUNT}
                onCommit={(deckCount) => updatePalletFields(selectedPallet.id, { deckCount })}
              />
              <button onClick={() => removePallet(selectedPallet.id)} className="inline-flex min-h-10 w-full items-center justify-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                <Trash2 className="h-3 w-3" /> Удалить палету
              </button>
            </div>
          )}
        </div>
      )}

      {selectedBox && (
        <div className="rounded-2xl border border-white/70 bg-white/90 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md sm:p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Коробка</p>
              <EditableTitle
                value={selectedBox.name}
                onSave={(val) => updateBoxFields(selectedBox.id, { name: val })}
                canEdit={canEditWarehouse}
              />
              <p className="mt-1 text-[11px] text-slate-500">
                {selectedBox.groundPosition ? 'На полу' : selectedBox.shelfId ? 'На стеллаже' : 'Размещение не задано'}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button onClick={() => selectItem(selectedBox.id, 'box', true)} className="rounded-full bg-slate-50 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900" title="QR коробки">
                <QrCode className="h-4 w-4" />
              </button>
              <button onClick={() => selectItem(null)} className="rounded-full bg-slate-50 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {canEditWarehouse && (
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <button
                type="button"
                onClick={() => setBoxCondition(selectedBox.id, selectedBox.condition === 'damaged' ? 'normal' : 'damaged')}
                className={`min-h-10 w-full rounded-full text-xs font-black ${
                  selectedBox.condition === 'damaged'
                    ? 'bg-rose-100 text-rose-700'
                    : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {selectedBox.condition === 'damaged' ? 'Коробка сломана' : 'Коробка целая'}
              </button>
              <div className="grid grid-cols-3 gap-2">
                {[
                  ['Ширина, мм', 'sizeW'],
                  ['Глубина, мм', 'sizeD'],
                  ['Высота, мм', 'sizeH'],
                ].map(([label, key]) => {
                  const dimKey = key as 'sizeW' | 'sizeD' | 'sizeH';
                  return (
                    <label key={dimKey} className="flex flex-col gap-1 text-[10px] text-slate-500">
                      {label}
                      <input
                        type="number"
                        min={50}
                        max={2500}
                        step={10}
                        value={Math.round(selectedBox[dimKey] * 1000)}
                        onChange={(e) => updateBoxFields(selectedBox.id, { [dimKey]: (parseInt(e.target.value, 10) || 50) / 1000 })}
                        className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-2 text-xs text-slate-900"
                      />
                    </label>
                  );
                })}
              </div>
              <button onClick={() => removeBox(selectedBox.id)} className="inline-flex min-h-10 w-full items-center justify-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                <Trash2 className="h-3 w-3" /> Удалить коробку
              </button>
            </div>
          )}
        </div>
      )}

      {selectedShelf ? (
        <div className="max-h-[70dvh] overflow-auto rounded-2xl border border-white/70 bg-white/90 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md sm:max-h-[85dvh] sm:p-4">
          <div className="mb-3 flex items-start justify-between gap-3">
            <EditableTitle
              value={selectedShelf.name}
              onSave={(val) => updateShelfFields(selectedShelf.id, { name: val })}
              canEdit={canEditWarehouse}
              className="flex-1"
            />
            <div className="flex shrink-0 items-center gap-1">
              <button onClick={() => selectItem(selectedShelf.id, 'shelf', true)} className="rounded-full bg-slate-50 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900" title="QR стеллажа">
                <QrCode className="h-4 w-4" />
              </button>
              <button onClick={() => selectShelf(null)} className="rounded-full bg-slate-50 p-2 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900">
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="mb-3 flex flex-wrap items-center gap-1.5 text-[10px] text-slate-500">
            <Weight className="h-3 w-3 shrink-0" />
            <span className="font-semibold text-slate-900">{RACK_SPECS[selectedShelf.rackType].label}</span>
            <span>·</span>
            <span>Палет: {selectedPallets.length}</span>
            <span>·</span>
            <span>Товаров: {totalItems}</span>
            <span>·</span>
            <span>Позиций/ярус: {getShelfSlotCount(selectedShelf)}</span>
          </div>

          {canEditWarehouse && (
            <div className="mb-3 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex flex-col gap-1 text-[10px] text-slate-500">
                  Ярусов
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={selectedShelf.beamTiers}
                    onChange={(e) => setShelfBeamTiers(selectedShelf.id, parseInt(e.target.value, 10) || 1)}
                    className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] text-slate-500">
                  Высота всех ярусов (мм)
                  <input
                    type="number"
                    min={550}
                    max={3500}
                    step={50}
                    value={Math.round(selectedShelf.levelHeight * 1000)}
                    onChange={(e) => setShelfLevelHeight(selectedShelf.id, (parseInt(e.target.value, 10) || 1800) / 1000)}
                    className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-3">
                <label className="flex flex-col gap-1 text-[10px] text-slate-500">
                  Длина (мм)
                  <input
                    type="number"
                    min={1200}
                    max={12000}
                    step={100}
                    value={Math.round(selectedShelf.width * 1000)}
                    onChange={(e) => setShelfWidth(selectedShelf.id, (parseInt(e.target.value, 10) || 3500) / 1000)}
                    className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] text-slate-500">
                  Ширина (мм)
                  <input
                    type="number"
                    min={600}
                    max={2400}
                    step={50}
                    value={Math.round((selectedShelf.depth ?? 1.2) * 1000)}
                    onChange={(e) => setShelfDepth(selectedShelf.id, (parseInt(e.target.value, 10) || 1200) / 1000)}
                    className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                <label className="flex flex-col gap-1 text-[10px] text-slate-500">
                  Общая высота (мм)
                  <input
                    type="number"
                    min={800}
                    max={12000}
                    step={100}
                    value={Math.round(getShelfTotalHeight(selectedShelf) * 1000)}
                    onChange={(e) => setShelfTotalHeight(selectedShelf.id, (parseInt(e.target.value, 10) || 7200) / 1000)}
                    className="h-10 rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Высота этажей</p>
                  <span className="text-[10px] text-slate-400">по каждому ярусу</span>
                </div>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                  {Array.from({ length: selectedShelf.beamTiers }).map((_, index) => (
                    <label key={index} className="flex flex-col gap-1 text-[10px] text-slate-500">
                      {index + 1} этаж, мм
                      <input
                        type="number"
                        min={550}
                        max={3500}
                        step={50}
                        value={Math.round(getShelfLevelHeight(selectedShelf, index) * 1000)}
                        onChange={(e) => setShelfTierHeight(selectedShelf.id, index, (parseInt(e.target.value, 10) || 1800) / 1000)}
                        className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white p-3">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">Нагрузка полок</p>
                  <span className="text-[10px] text-slate-400">кг на ярус</span>
                </div>
                <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                  {Array.from({ length: selectedShelf.beamTiers }).map((_, index) => (
                    <label key={index} className="flex flex-col gap-1 text-[10px] text-slate-500">
                      <span className="flex items-center justify-between gap-2">
                        <span>{index + 1} полка, кг</span>
                        <span
                          className={`rounded-full px-2 py-0.5 font-mono text-[10px] ${
                            selectedShelfLevelLoadKg[index] > getShelfLevelLoadLimitKg(selectedShelf, index)
                              ? 'bg-rose-50 text-rose-700'
                              : 'bg-emerald-50 text-emerald-700'
                          }`}
                          title="Фактическая нагрузка / лимит"
                        >
                          {Math.round((selectedShelfLevelLoadKg[index] ?? 0) * 10) / 10}/{getShelfLevelLoadLimitKg(selectedShelf, index)}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            selectItem(buildShelfLevelQrId(selectedShelf.id, index), 'shelfLevel', true);
                          }}
                          className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-slate-50 px-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title={`QR полки ${index + 1}`}
                        >
                          <QrCode className="h-3 w-3" />
                        </button>
                      </span>
                      <input
                        type="number"
                        min={100}
                        max={10000}
                        step={50}
                        value={getShelfLevelLoadLimitKg(selectedShelf, index)}
                        onChange={(e) => setShelfTierLoadLimit(selectedShelf.id, index, parseInt(e.target.value, 10) || RACK_SPECS[selectedShelf.rackType].maxLoadKg)}
                        className="h-10 rounded-2xl border border-slate-200 bg-slate-50 px-3 text-sm text-slate-900"
                      />
                    </label>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 min-[380px]:grid-cols-2">
                <button onClick={() => rotateShelf(selectedShelf.id)} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full bg-slate-950 px-3 py-2 text-xs font-bold text-white">
                  <RotateCw className="h-3 w-3" /> Повернуть
                </button>
                <button onClick={() => handleRemoveShelf(selectedShelf.id)} className="inline-flex min-h-11 items-center justify-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-700">
                  <Trash2 className="h-3 w-3" /> Удалить
                </button>
              </div>
            </div>
          )}

          <div className="mb-3 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-wide text-slate-500">
                <Ruler className="h-3 w-3" /> Новый товар
              </div>
              <button type="button" onClick={() => resetPendingItemDims()} className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[10px] text-slate-600">
                Сброс
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                ['Ш', 'sizeW'],
                ['Г', 'sizeD'],
                ['В', 'sizeH'],
              ].map(([label, key]) => {
                const dimKey = key as keyof typeof pendingItemDims;
                return (
                <label key={key} className="flex flex-col gap-1 text-[10px] text-slate-500">
                  {label}
                  <input
                    type="number"
                    min={50}
                    step={10}
                    value={Math.round(pendingItemDims[dimKey] * 1000)}
                    onChange={(e) => setPendingItemDims({ [dimKey]: (parseInt(e.target.value, 10) || 50) / 1000 })}
                    className="h-10 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900"
                  />
                </label>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <h3 className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500">Содержимое по полкам</h3>
            {selectedShelfLevels.map(({ level, pallets: levelPallets, boxes: levelBoxes, items: levelItems, total }) => {
              const isOpen = openShelfLevels[level] ?? total > 0;
              return (
                <div key={level} className="overflow-hidden rounded-2xl border border-orange-200 border-l-4 border-l-orange-400 bg-orange-50/60 shadow-sm">
                  <button
                    type="button"
                    onClick={() => setOpenShelfLevels((current) => ({ ...current, [level]: !isOpen }))}
                    className="flex min-h-14 w-full items-center justify-between gap-3 bg-orange-50/70 px-3 py-2.5 text-left"
                  >
                    <span className="min-w-0">
                      <span className="block text-xs font-black text-slate-950">Полка {level + 1}</span>
                      <span className="block text-[10px] font-semibold text-slate-500">
                        {levelPallets.length} палет · {levelBoxes.length} коробок · {levelItems.length} товаров
                      </span>
                    </span>
                    <span className="shrink-0 rounded-full border border-slate-200 bg-white px-2.5 py-1 font-mono text-[10px] font-semibold text-slate-600">
                      {isOpen ? 'Скрыть' : 'Открыть'}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="space-y-2 border-t border-orange-100 bg-white p-2">
                      {total === 0 && (
                        <div className="rounded-xl border border-dashed border-slate-200 bg-white px-3 py-3 text-center text-[11px] text-slate-400">
                          Полка пустая
                        </div>
                      )}

                      {levelPallets.map((pallet) => {
                        const palletItems = items.filter((i) => i.palletId === pallet.id).sort((a, b) => a.layer - b.layer || a.position - b.position);
                        const layerCount = palletItems.length > 0 ? Math.max(...palletItems.map((i) => i.layer)) + 1 : 0;
                        const slotWidth = getShelfPalletSlotWidth(selectedShelf);
                        const palletSize = getPalletRenderSize(pallet, selectedShelf, slotWidth);
                        return (
                          <div key={pallet.id} className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white p-3">
                            <div className="mb-1.5 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
                              <div className="flex min-w-0 items-center gap-2">
                                <Package className="h-3.5 w-3.5 text-sky-700" />
                                <span className="min-w-0 truncate text-xs font-semibold text-slate-950">{normalizePalletName(pallet.name, pallets.findIndex((p) => p.id === pallet.id))}</span>
                              </div>
                              <div className="flex shrink-0 flex-wrap justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={() => setPalletCondition(pallet.id, pallet.condition === 'damaged' ? 'normal' : 'damaged')}
                                  className={`min-h-8 rounded-full px-2.5 text-[10px] font-bold ${
                                    pallet.condition === 'damaged' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                                  }`}
                                >
                                  {pallet.condition === 'damaged' ? 'Повреждена' : 'Целая'}
                                </button>
                                <button onClick={() => selectItem(pallet.id, 'pallet', true)} className="inline-flex min-h-8 items-center gap-1 rounded-full bg-slate-50 px-2.5 text-[10px] font-bold text-slate-600 hover:bg-slate-100 hover:text-slate-900" title="Открыть QR палеты">
                                  <QrCode className="h-3 w-3" />
                                  QR
                                </button>
                                <button onClick={() => removePallet(pallet.id)} className="min-h-8 rounded-full bg-slate-50 px-2.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Удалить палету">
                                  <Trash2 className="h-3 w-3" />
                                </button>
                              </div>
                            </div>

                            <div className="mb-2 flex flex-wrap items-center gap-2 text-[10px] text-slate-500">
                              <span>Слот {pallet.position + 1}</span>
                              <span>{layerCount} сл.</span>
                              <span>{palletItems.length} шт.</span>
                              <span>{Math.round(palletSize.sizeW * 1000)}×{Math.round(palletSize.sizeD * 1000)}×{Math.round(palletSize.sizeH * 1000)} мм</span>
                            </div>

                            {canEditWarehouse && (
                              <div className="mb-2 grid grid-cols-3 gap-2 rounded-2xl border border-slate-100 bg-slate-50 p-2">
                                {[
                                  ['Ш', 'sizeW', MIN_PALLET_SIZE_M, MAX_PALLET_WIDTH_M, 10],
                                  ['Г', 'sizeD', MIN_PALLET_SIZE_M, Math.min(MAX_PALLET_DEPTH_M, getShelfPalletSlotDepth(selectedShelf) * 0.94), 10],
                                  ['В', 'sizeH', MIN_PALLET_HEIGHT_M, MAX_PALLET_HEIGHT_M, 5],
                                ].map(([label, key, min, max, step]) => {
                                  const dimKey = key as 'sizeW' | 'sizeD' | 'sizeH';
                                  return (
                                    <PalletSizeInput
                                      key={dimKey}
                                      label={label as string}
                                      value={palletSize[dimKey]}
                                      min={min as number}
                                      max={max as number}
                                      step={step as number}
                                      onCommit={(nextValue) => setPalletSize(pallet.id, { [dimKey]: nextValue })}
                                    />
                                  );
                                })}
                              </div>
                            )}

                            {fillTarget === pallet.id ? (
                              <div className="mb-2 grid grid-cols-[minmax(4rem,5rem)_1fr_auto] items-center gap-2">
                                <input
                                  type="number"
                                  min={1}
                                  max={maxFill - palletItems.length}
                                  value={fillCount}
                                  onChange={(e) => setFillCount(Math.max(1, parseInt(e.target.value) || 1))}
                                  className="h-11 rounded-2xl border border-slate-200 bg-white px-3 text-center text-sm text-slate-900"
                                  autoFocus
                                />
                                <button onClick={() => handleFill(pallet.id)} className="h-11 rounded-full bg-slate-950 px-4 text-xs font-bold text-white">OK</button>
                                <button onClick={() => setFillTarget(null)} className="rounded-full bg-slate-50 p-3 text-slate-500"><X className="h-3 w-3" /></button>
                              </div>
                            ) : (
                              <div className="mb-2 grid grid-cols-2 gap-2">
                                <button onClick={() => { setFillTarget(pallet.id); setFillCount(1); }} className="flex h-10 w-full items-center justify-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-[10px] text-sky-700">
                                  <PlusCircle className="h-3 w-3" /> 1
                                </button>
                                <button onClick={() => { setFillTarget(pallet.id); setFillCount(4); }} className="flex h-10 w-full items-center justify-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-[10px] text-sky-700">
                                  <PlusCircle className="h-3 w-3" /> 4
                                </button>
                              </div>
                            )}

                            {palletItems.length > 0 && (
                              <div className="space-y-1">
                                {palletItems.map((item) => (
                                  <div key={item.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-2 py-1">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <div className="h-2 w-2 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
                                      <span className="max-w-[8rem] truncate text-[10px] text-slate-900">{item.name}</span>
                                    </div>
                                    <div className="flex items-center gap-0.5">
                                      <button onClick={() => selectItem(item.id)} className="rounded-full bg-white p-2 text-slate-500 hover:text-slate-900"><QrCode className="h-3 w-3" /></button>
                                      <button onClick={() => removeItem(item.id)} className="rounded-full bg-white p-2 text-slate-500 hover:text-slate-900"><Trash2 className="h-2.5 w-2.5" /></button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {levelBoxes.map((box) => (
                        <div key={box.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
                          <div className="min-w-0">
                            <span className="block truncate text-xs font-semibold text-slate-950">{box.name}</span>
                            <span className="text-[10px] text-slate-500">Слот {box.position + 1}</span>
                          </div>
                          <button
                            type="button"
                            onClick={() => setBoxCondition(box.id, box.condition === 'damaged' ? 'normal' : 'damaged')}
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${
                              box.condition === 'damaged' ? 'bg-rose-100 text-rose-700' : 'bg-emerald-50 text-emerald-700'
                            }`}
                          >
                            {box.condition === 'damaged' ? 'Сломана' : 'Целая'}
                          </button>
                        </div>
                      ))}

                      {levelItems.filter((item) => !item.palletId && !item.boxId).map((item) => (
                        <div key={item.id} className="flex items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-3">
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <div className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: item.color }} />
                              <span className="truncate text-xs font-semibold text-slate-950">{item.name}</span>
                            </div>
                            <p className="mt-1 text-[10px] text-slate-500">Слот {(item.shelfSlot ?? 0) + 1} · {item.quantity ?? 1} шт.</p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button onClick={() => selectItem(item.id)} className="rounded-full bg-slate-50 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="QR товара">
                              <QrCode className="h-3 w-3" />
                            </button>
                            <button onClick={() => removeItem(item.id)} className="rounded-full bg-slate-50 p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900" title="Удалить товар">
                              <Trash2 className="h-3 w-3" />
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
        </div>
      ) : (
        <div className="max-h-[70dvh] overflow-auto rounded-2xl border border-white/70 bg-white/90 p-3 shadow-[0_18px_40px_rgba(15,23,42,0.08)] backdrop-blur-md sm:max-h-[85dvh] sm:p-4">
          <h2 className="mb-3 text-xs font-bold uppercase tracking-[0.18em] text-slate-500">Объекты</h2>
          <div className="space-y-1.5">
            {sortedShelves.map((shelf) => {
              const shelfPallets = pallets.filter((p) => p.shelfId === shelf.id);
              const palletIds = new Set(shelfPallets.map((p) => p.id));
              const shelfBoxes = boxes.filter((box) => box.shelfId === shelf.id || (box.parentPalletId && palletIds.has(box.parentPalletId)));
              const boxIds = new Set(shelfBoxes.map((box) => box.id));
              const itemCount = items.filter(
                (i) =>
                  i.shelfId === shelf.id ||
                  (i.palletId && palletIds.has(i.palletId)) ||
                  (i.boxId && boxIds.has(i.boxId)),
              ).length;
              return (
                <button
                  key={shelf.id}
                  onClick={() => selectShelf(shelf.id)}
                  className="flex w-full items-center justify-between rounded-2xl bg-slate-50 px-3 py-2 text-sm transition-colors hover:bg-slate-100"
                >
                  <span className="truncate text-slate-900">{shelf.name}</span>
                  <span className="flex shrink-0 items-center gap-2 text-[10px] text-slate-500">
                    <span className="flex items-center gap-0.5">
                      <Package className="h-3 w-3" /> {shelfPallets.length}
                    </span>
                    <span>{itemCount} шт.</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      <div className="absolute right-3 top-[5.5rem] bottom-4 z-10 hidden w-[min(24rem,calc(100vw-2rem))] flex-col gap-3 sm:flex">
        {content}
      </div>
      <Drawer open={mobileInfoPanelOpen} onOpenChange={setMobileInfoPanelOpen}>
        <DrawerContent className="max-h-[88dvh] bg-white text-slate-900">
          <DrawerHeader className="pb-2">
            <DrawerTitle className="text-slate-950">Панель склада</DrawerTitle>
          </DrawerHeader>
          <div className="overflow-y-auto p-3 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] sm:p-4">{content}</div>
        </DrawerContent>
      </Drawer>
    </>
  );
};
