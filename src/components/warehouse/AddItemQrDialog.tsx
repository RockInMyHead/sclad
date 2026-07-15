import { useEffect, useMemo, useRef, useState } from 'react';
import {
  useWarehouseStore,
  buildItemQrPayload,
  buildDraftItemQrPayload,
  MAX_ITEMS_PER_LAYER,
  MAX_LAYERS_PER_PALLET,
  parseShelfItemTargetId,
} from '@/store/warehouseStore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Package, QrCode, Copy, Check, Download, Printer, Plus, ChevronsUp } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'react-qr-code';
import { copyText } from '@/lib/clipboard';
import { downloadQrSvg, printQrSvgDirect, printQrTemplateFallback } from '@/lib/qrExport';
import { useAuthStore } from '@/store/authStore';
import {
  getSelectedPrintTemplateId,
  loadPrintTemplates,
  setSelectedPrintTemplateId,
  type PrintObjectData,
  type PrintTemplate,
} from '@/lib/printTemplates';

export const AddItemQrDialog = () => {
  const palletId = useWarehouseStore((s) => s.addItemTargetPalletId);
  const closeAddItemDialog = useWarehouseStore((s) => s.closeAddItemDialog);
  const addItem = useWarehouseStore((s) => s.addItem);
  const convertTechnicalGroundBoxToItem = useWarehouseStore((s) => s.convertTechnicalGroundBoxToItem);
  const updateItemFields = useWarehouseStore((s) => s.updateItemFields);
  const pallets = useWarehouseStore((s) => s.pallets);
  const boxes = useWarehouseStore((s) => s.boxes);
  const items = useWarehouseStore((s) => s.items);
  const shelves = useWarehouseStore((s) => s.shelves);
  const token = useAuthStore((s) => s.token);

  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftWeightKg, setDraftWeightKg] = useState(0);
  const [quickAddCount, setQuickAddCount] = useState(5);
  const [draftInputMode, setDraftInputMode] = useState<'oneC' | 'name'>('oneC');
  const [createdItemId, setCreatedItemId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [printTemplates, setPrintTemplates] = useState<PrintTemplate[]>(() => loadPrintTemplates());
  const [selectedPrintTemplateId, setSelectedPrintTemplateIdState] = useState(() => getSelectedPrintTemplateId());
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const open = palletId !== null;
  const pallet = palletId ? pallets.find((p) => p.id === palletId) : undefined;
  const box = !pallet && palletId ? boxes.find((b) => b.id === palletId) : undefined;
  const shelfTarget = palletId ? parseShelfItemTargetId(palletId) : null;
  const shelf = shelfTarget ? shelves.find((s) => s.id === shelfTarget.shelfId) : undefined;
  const targetIsBox = !!box;
  const targetIsShelf = !!shelfTarget;
  const targetLabel = targetIsBox
    ? 'В коробку'
    : targetIsShelf
      ? 'На стеллаж'
      : 'На палету';
  const isTechnicalGroundBox =
    !!box && !box.shelfId && !!box.groundPosition && /^Коробка\s+\d+$/i.test(box.name.trim());
  const savedItem = createdItemId ? items.find((i) => i.id === createdItemId) : undefined;

  useEffect(() => {
    if (open && palletId && isTechnicalGroundBox) {
      convertTechnicalGroundBoxToItem(palletId);
      return;
    }
    if (open) {
      const templates = loadPrintTemplates();
      const stored = getSelectedPrintTemplateId();
      setDraftName('');
      setDraftDescription('');
      setDraftWeightKg(0);
      setQuickAddCount(5);
      setDraftInputMode('oneC');
      setCreatedItemId(null);
      setCopied(false);
      setPrintTemplates(templates);
      setSelectedPrintTemplateIdState(templates.some((template) => template.id === stored) ? stored : templates[0]?.id || '');
    }
  }, [convertTechnicalGroundBoxToItem, isTechnicalGroundBox, open, palletId]);

  const qrValue = useMemo(() => {
    if (savedItem) return buildItemQrPayload(savedItem);
    return buildDraftItemQrPayload({
      name: draftName,
    });
  }, [savedItem, draftName]);

  const palletItems = useMemo(
    () => {
      if (!palletId) return [];
      if (targetIsBox) return items.filter((i) => i.boxId === palletId);
      if (shelfTarget) {
        return items.filter((i) =>
          !i.palletId &&
          !i.boxId &&
          i.shelfId === shelfTarget.shelfId &&
          (i.shelfLevel ?? 0) === shelfTarget.level &&
          (i.shelfSlot ?? 0) === shelfTarget.slot,
        );
      }
      return items.filter((i) => i.palletId === palletId);
    },
    [items, palletId, targetIsBox, shelfTarget],
  );
  const palletItemCount = palletItems.length;
  const palletLayerCount = useMemo(() => new Set(palletItems.map((i) => i.layer)).size, [palletItems]);
  const palletCapacity = MAX_ITEMS_PER_LAYER * MAX_LAYERS_PER_PALLET;
  const remainingSlots = Math.max(0, palletCapacity - palletItemCount);
  const selectedPrintTemplate = useMemo(
    () => printTemplates.find((template) => template.id === selectedPrintTemplateId) || printTemplates[0],
    [printTemplates, selectedPrintTemplateId],
  );

  const printLocation = useMemo(() => {
    if (targetIsBox && box) return `Коробка ${box.name}`;
    if (targetIsShelf && shelfTarget && shelf) {
      return `${shelf.name}, ярус ${shelfTarget.level + 1}, слот ${shelfTarget.slot + 1}`;
    }
    if (pallet && shelf) return `${shelf.name}, палета ${pallet.name}`;
    if (pallet) return `Палета ${pallet.name}`;
    return 'Размещение не задано';
  }, [box, pallet, shelf, shelfTarget, targetIsBox, targetIsShelf]);

  const printData = useMemo<PrintObjectData>(() => {
    const now = new Date();
    const itemName = savedItem?.name || draftName || 'ID из 1С';
    const item = savedItem;
    return {
      objectType: 'Товар',
      objectId: item?.id || itemName,
      name: itemName,
      qrValue,
      company: '',
      location: printLocation,
      dimensions: item
        ? `${Math.round(item.sizeW * 1000)}x${Math.round(item.sizeD * 1000)}x${Math.round(item.sizeH * 1000)} мм`
        : '',
      quantity: item ? `${item.quantity ?? 1} шт.` : '',
      weight: item && Number(item.weightKg) > 0 ? `${item.weightKg} кг` : draftWeightKg > 0 ? `${draftWeightKg} кг` : '',
      contentsCount: '',
      printedAt: now.toLocaleString('ru-RU'),
    };
  }, [draftName, draftWeightKg, printLocation, qrValue, savedItem]);

  const handleClose = () => {
    closeAddItemDialog();
    setDraftName('');
    setDraftDescription('');
    setDraftWeightKg(0);
    setDraftInputMode('oneC');
    setCreatedItemId(null);
    setCopied(false);
  };

  const handleAddToPallet = () => {
    if (!palletId || savedItem) return;
    if (!pallets.some((p) => p.id === palletId) && !boxes.some((b) => b.id === palletId) && !shelf) {
      toast.error(targetIsBox ? 'Коробка удалена' : targetIsShelf ? 'Стеллаж удалён' : 'Палета удалена');
      handleClose();
      return;
    }

    const trimmed = draftName.trim();
    if (!trimmed) {
      toast.error(draftInputMode === 'oneC' ? 'Введите ID из 1С' : 'Введите название товара');
      return;
    }
    const itemName = trimmed;
    const newId = addItem(palletId, itemName, '', '', undefined, targetIsBox, draftWeightKg);

    if (!newId) {
      toast.error('Места нет');
      return;
    }

    setCreatedItemId(newId);
    toast.success('Товар добавлен');
  };

  const handleQuickAdd = (rawCount: number) => {
    if (!palletId || savedItem) return;
    if (remainingSlots <= 0) {
      toast.error('Палета уже заполнена');
      return;
    }

    const target = Math.max(1, Math.min(rawCount, remainingSlots));
    const trimmed = draftName.trim();
    if (!trimmed) {
      toast.error(draftInputMode === 'oneC' ? 'Введите ID из 1С' : 'Введите название товара');
      return;
    }
    const itemName = trimmed;

    let added = 0;
    let firstCreatedId: string | null = null;
    for (let i = 0; i < target; i += 1) {
      const id = addItem(palletId, itemName, '', '', undefined, targetIsBox, draftWeightKg);
      if (!id) break;
      if (!firstCreatedId) firstCreatedId = id;
      added += 1;
    }

    if (added === 0) {
      toast.error('На палете нет свободного места');
      return;
    }
    if (firstCreatedId) setCreatedItemId(firstCreatedId);
    toast.success(`Добавлено: ${added}`);
  };

  const copyPayload = async () => {
    if (!qrValue) return;
    const ok = await copyText(qrValue);
    if (ok) {
      setCopied(true);
      toast.success('ID из 1С скопирован');
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast.error('Не удалось скопировать');
    }
  };

  const printPayload = async () => {
    const printTitle = savedItem?.name || draftName || 'QR';
    if (selectedPrintTemplate?.id) setSelectedPrintTemplateId(selectedPrintTemplate.id);
    const ok = await printQrSvgDirect(qrContainerRef.current, printTitle, qrValue, token, printData, selectedPrintTemplate);
    if (!ok) await printQrTemplateFallback(qrContainerRef.current, printTitle, qrValue, printData, selectedPrintTemplate);
  };

  const isDraft = !savedItem;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="h-[100dvh] w-screen max-w-none overflow-y-auto overflow-x-hidden rounded-none border-0 bg-[linear-gradient(180deg,#f8fafc_0%,#edf2f8_100%)] p-4 text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.18)] sm:h-auto sm:w-[min(94vw,34rem)] sm:max-w-none sm:rounded-2xl sm:border sm:border-white/70 sm:bg-white/95 sm:p-5 sm:backdrop-blur-md sm:max-h-[90vh]">
        <DialogHeader className="space-y-2">
          <DialogTitle className="flex items-center gap-2 font-['Inter'] text-base font-extrabold tracking-[-0.01em] text-slate-950">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white">
              <Package className="h-4 w-4" />
            </span>
            Данные о товаре
          </DialogTitle>
          <DialogDescription className="font-['Inter'] text-xs leading-relaxed text-slate-500">
            {pallet || box
              ? `${pallet?.name || box?.name}: быстро добавьте товар и сразу получите QR.`
              : shelfTarget && shelf
                ? `${shelf.name}, ярус ${shelfTarget.level + 1}, слот ${shelfTarget.slot + 1}: добавьте товар без палеты.`
              : 'Введите ID из 1С и сгенерируйте QR.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div className="space-y-2">
            <div className="grid grid-cols-2 gap-2 rounded-xl bg-slate-100 p-1">
              <Button
                type="button"
                variant={draftInputMode === 'oneC' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setDraftInputMode('oneC')}
                className="h-9 rounded-lg font-['Inter'] text-[11px] font-bold"
              >
                Код из 1С
              </Button>
              <Button
                type="button"
                variant={draftInputMode === 'name' ? 'default' : 'ghost'}
                size="sm"
                onClick={() => setDraftInputMode('name')}
                className="h-9 rounded-lg font-['Inter'] text-[11px] font-bold"
              >
                Название
              </Button>
            </div>
            <Label htmlFor="add-item-name" className="font-['Inter'] text-xs font-semibold text-slate-700">
              {draftInputMode === 'oneC' ? 'ID из 1С' : 'Название товара'}
            </Label>
            <Input
              id="add-item-name"
              value={isDraft ? draftName : savedItem?.name ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                if (isDraft) setDraftName(v);
                else if (savedItem) updateItemFields(savedItem.id, { name: v });
              }}
              className="h-11 rounded-xl border-slate-200 bg-white font-mono text-sm shadow-sm"
              placeholder={draftInputMode === 'oneC' ? 'Например: 00-00012345' : 'Например: Антикусь 209'}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-2">
            <label className="flex flex-col gap-1 font-['Inter'] text-xs font-semibold text-slate-700">
              Масса товара, кг
              <Input
                type="number"
                min={0}
                step={0.1}
                value={isDraft ? draftWeightKg : savedItem?.weightKg ?? 0}
                onChange={(e) => {
                  const weightKg = Math.max(0, Number.parseFloat(e.target.value.replace(',', '.')) || 0);
                  if (isDraft) setDraftWeightKg(weightKg);
                  else if (savedItem) updateItemFields(savedItem.id, { weightKg });
                }}
                className="h-11 rounded-xl border-slate-200 bg-white font-mono text-sm shadow-sm"
                placeholder="Например: 12.5"
              />
            </label>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.06)] sm:p-4">
            <div className="flex items-center gap-2 font-['Inter'] text-xs font-semibold text-slate-600">
              <QrCode className="h-4 w-4 text-sky-700" />
              QR-код
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="flex justify-center sm:shrink-0">
                <div ref={qrContainerRef} className="inline-block rounded-2xl bg-white p-3 shadow-inner ring-1 ring-slate-200">
                  <QRCode value={qrValue || ' '} size={156} level="M" />
                </div>
              </div>
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 min-[390px]:grid-cols-3 sm:grid-cols-1">
                <div className="min-[390px]:col-span-3 sm:col-span-1">
                  <Select
                    value={selectedPrintTemplate?.id || ''}
                    onValueChange={(value) => {
                      setSelectedPrintTemplateIdState(value);
                      setSelectedPrintTemplateId(value);
                    }}
                  >
                    <SelectTrigger className="h-10 rounded-xl border-slate-200 bg-white font-['Inter'] text-[11px] font-semibold text-slate-700 shadow-sm">
                      <SelectValue placeholder="Шаблон печати" />
                    </SelectTrigger>
                    <SelectContent>
                      {printTemplates.map((template) => (
                        <SelectItem key={template.id} value={template.id}>
                          {template.name} · {template.paperWidthMm}x{template.paperHeightMm} мм
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 min-w-0 rounded-xl border-slate-200 bg-white px-2 font-['Inter'] text-[11px] font-semibold text-slate-700 shadow-sm"
                  onClick={copyPayload}
                >
                  {copied ? <Check className="mr-1 h-4 w-4 shrink-0" /> : <Copy className="mr-1 h-4 w-4 shrink-0" />}
                  <span className="truncate">{copied ? 'Готово' : 'Копия'}</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 min-w-0 rounded-xl border-slate-200 bg-white px-2 font-['Inter'] text-[11px] font-semibold text-slate-700 shadow-sm"
                  onClick={() => downloadQrSvg(qrContainerRef.current, qrValue || 'qr-code')}
                >
                  <Download className="mr-1 h-4 w-4 shrink-0" />
                  <span className="truncate">Скачать</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-10 min-w-0 rounded-xl border-slate-200 bg-white px-2 font-['Inter'] text-[11px] font-semibold text-slate-700 shadow-sm"
                  onClick={printPayload}
                >
                  <Printer className="mr-1 h-4 w-4 shrink-0" />
                  <span className="truncate">Печать</span>
                </Button>
              </div>
            </div>
            <p className="max-h-14 overflow-y-auto break-all rounded-xl bg-slate-50 px-3 py-2 font-mono text-[10px] leading-relaxed text-slate-500">
              {qrValue}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3 pt-1">
          {isDraft && (
            <div className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.06)]">
              <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-3">
                {[
                  ['Слои', `${palletLayerCount}/${MAX_LAYERS_PER_PALLET}`],
                  ['Товары', `${palletItemCount}/${palletCapacity}`],
                  ['Свободно', `${remainingSlots}`],
                ].map(([label, value]) => (
                  <div key={label} className="min-w-0 rounded-xl bg-slate-50 px-2 py-2 text-center ring-1 ring-slate-200">
                    <div className="font-['Inter'] text-[10px] font-medium text-slate-500">{label}</div>
                    <div className="mt-0.5 truncate font-mono text-sm font-bold text-slate-950">{value}</div>
                  </div>
                ))}
              </div>
              <div className="space-y-2">
                <Label className="font-['Inter'] text-xs font-semibold text-slate-700">Быстрое заполнение</Label>
                <div className="grid grid-cols-2 gap-2 min-[390px]:grid-cols-4">
                  {[
                    { label: '1', count: 1 },
                    { label: '4', count: 4 },
                    { label: '8', count: 8 },
                    { label: 'Все', count: Math.max(1, remainingSlots) },
                  ].map(({ label, count }) => (
                    <Button
                      key={label}
                      type="button"
                      variant={quickAddCount === count ? 'default' : 'secondary'}
                      size="sm"
                      onClick={() => setQuickAddCount(count)}
                      className="h-10 min-w-0 rounded-xl px-2 font-mono text-xs"
                      disabled={remainingSlots <= 0}
                    >
                      <span className="truncate">{label}</span>
                    </Button>
                  ))}
                </div>
                <div className="grid grid-cols-1 items-center gap-2 min-[390px]:grid-cols-[auto_1fr]">
                  <Label className="whitespace-nowrap font-['Inter'] text-xs font-medium text-slate-500">Кол-во</Label>
                  <Input
                    type="number"
                    min={1}
                    max={Math.max(1, remainingSlots)}
                    value={quickAddCount}
                    onChange={(e) => setQuickAddCount(Number(e.target.value) || 1)}
                    className="h-10 rounded-xl border-slate-200 bg-white font-mono text-sm shadow-sm"
                  />
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <Button
                    type="button"
                    variant="default"
                    size="sm"
                    onClick={() => handleQuickAdd(quickAddCount)}
                    className="h-10 w-full rounded-xl bg-slate-950 font-['Inter'] text-xs font-bold text-white shadow-sm hover:bg-slate-800"
                    disabled={remainingSlots <= 0}
                  >
                    <Plus className="mr-1.5 h-4 w-4" />
                    Добавить
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleQuickAdd(remainingSlots)}
                    className="h-10 w-full rounded-xl font-['Inter'] text-xs font-semibold"
                    disabled={remainingSlots <= 0}
                  >
                    <ChevronsUp className="mr-1.5 h-4 w-4" />
                    До полного
                  </Button>
                </div>
              </div>
            </div>
          )}
          {!isDraft && (
          <div className="pt-1">
            {!isDraft && (
              <p className="text-center font-['Inter'] text-[11px] text-slate-500">
                Товар {targetIsBox ? 'в коробке' : targetIsShelf ? 'на стеллаже' : 'на палете'}. Можно закрыть или скопировать код.
              </p>
            )}
          </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};
