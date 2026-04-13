import { useEffect, useMemo, useState } from 'react';
import {
  useWarehouseStore,
  buildItemQrPayload,
  buildDraftItemQrPayload,
  type WarehouseItem,
  MAX_ITEMS_PER_LAYER,
  MAX_LAYERS_PER_PALLET,
} from '@/store/warehouseStore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Package, QrCode, Copy, Check, Layers } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'react-qr-code';

export const AddItemQrDialog = () => {
  const palletId = useWarehouseStore((s) => s.addItemTargetPalletId);
  const pendingItemDims = useWarehouseStore((s) => s.pendingItemDims);
  const closeAddItemDialog = useWarehouseStore((s) => s.closeAddItemDialog);
  const addItem = useWarehouseStore((s) => s.addItem);
  const updateItemFields = useWarehouseStore((s) => s.updateItemFields);
  const applyPendingItemTemplateFromItem = useWarehouseStore((s) => s.applyPendingItemTemplateFromItem);
  const pallets = useWarehouseStore((s) => s.pallets);
  const items = useWarehouseStore((s) => s.items);

  const [draftName, setDraftName] = useState('');
  const [draftDescription, setDraftDescription] = useState('');
  const [draftWeightKg, setDraftWeightKg] = useState(0);
  const [quickAddCount, setQuickAddCount] = useState(5);
  const [createdItemId, setCreatedItemId] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const open = palletId !== null;
  const pallet = palletId ? pallets.find((p) => p.id === palletId) : undefined;
  const savedItem = createdItemId ? items.find((i) => i.id === createdItemId) : undefined;

  useEffect(() => {
    if (open) {
      setDraftName('');
      setDraftDescription('');
      setDraftWeightKg(0);
      setQuickAddCount(5);
      setCreatedItemId(null);
      setCopied(false);
    }
  }, [open, palletId]);

  /** Уникальные «шаблоны» товаров уже на этой палете (без дублей по полям) */
  const palletTemplates = useMemo(() => {
    if (!palletId) return [];
    const onPallet = items.filter((i) => i.palletId === palletId);
    const seen = new Set<string>();
    const out: { key: string; item: WarehouseItem }[] = [];
    for (const it of onPallet) {
      const key = `${it.name}\t${it.description}\t${it.sizeW}\t${it.sizeD}\t${it.sizeH}\t${it.weightKg}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ key, item: it });
    }
    return out;
  }, [items, palletId]);

  const qrValue = useMemo(() => {
    if (savedItem) return buildItemQrPayload(savedItem);
    return buildDraftItemQrPayload({
      name: draftName,
      description: draftDescription,
      sizeW: pendingItemDims.sizeW,
      sizeD: pendingItemDims.sizeD,
      sizeH: pendingItemDims.sizeH,
      weightKg: draftWeightKg,
    });
  }, [savedItem, draftName, draftDescription, pendingItemDims, draftWeightKg]);

  const palletItems = useMemo(
    () => (palletId ? items.filter((i) => i.palletId === palletId) : []),
    [items, palletId],
  );
  const palletItemCount = palletItems.length;
  const palletLayerCount = useMemo(() => new Set(palletItems.map((i) => i.layer)).size, [palletItems]);
  const palletCapacity = MAX_ITEMS_PER_LAYER * MAX_LAYERS_PER_PALLET;
  const remainingSlots = Math.max(0, palletCapacity - palletItemCount);

  const handleClose = () => {
    closeAddItemDialog();
    setDraftName('');
    setDraftDescription('');
    setDraftWeightKg(0);
    setCreatedItemId(null);
    setCopied(false);
  };

  const applyFromPalletItem = (itemId: string) => {
    const it = items.find((i) => i.id === itemId);
    if (!it) return;
    setDraftName(it.name);
    setDraftDescription(it.description ?? '');
    setDraftWeightKg(Number(it.weightKg ?? 0));
    applyPendingItemTemplateFromItem(itemId);
    toast.success('Подставлены данные с палеты');
  };

  const handleAddToPallet = () => {
    if (!palletId || savedItem) return;
    if (!pallets.some((p) => p.id === palletId)) {
      toast.error('Палета удалена');
      handleClose();
      return;
    }

    const trimmed = draftName.trim();
    const itemName = trimmed.length > 0 ? trimmed : 'Товар';
    const newId = addItem(palletId, itemName, '', draftDescription);

    if (!newId) {
      toast.error('На палете нет свободного места');
      return;
    }

    updateItemFields(newId, { weightKg: draftWeightKg });
    setCreatedItemId(newId);
    toast.success('Товар добавлен — QR с финальным id');
  };

  const handleQuickAdd = (rawCount: number) => {
    if (!palletId || savedItem) return;
    if (remainingSlots <= 0) {
      toast.error('Палета уже заполнена');
      return;
    }

    const target = Math.max(1, Math.min(rawCount, remainingSlots));
    const trimmed = draftName.trim();
    const itemName = trimmed.length > 0 ? trimmed : 'Товар';

    let added = 0;
    for (let i = 0; i < target; i += 1) {
      const id = addItem(palletId, itemName, '', draftDescription);
      if (!id) break;
      updateItemFields(id, { weightKg: draftWeightKg });
      added += 1;
    }

    if (added === 0) {
      toast.error('На палете нет свободного места');
      return;
    }
    toast.success(`Добавлено: ${added}`);
  };

  const copyPayload = async () => {
    if (!qrValue) return;
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      toast.success('JSON скопирован');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const isDraft = !savedItem;

  return (
    <Dialog open={open} onOpenChange={(isOpen) => !isOpen && handleClose()}>
      <DialogContent className="sm:max-w-lg bg-card/95 backdrop-blur-lg border-primary/20 max-h-[90vh] overflow-y-auto overflow-x-hidden">
        <DialogHeader>
          <DialogTitle className="font-mono text-lg flex items-center gap-2">
            <Package className="w-5 h-5 text-primary" />
            Товар и QR
          </DialogTitle>
          <DialogDescription className="text-muted-foreground text-sm">
            {pallet
              ? `${pallet.name}: введите данные — QR обновляется сразу; после «На палету» в коде появится реальный id.`
              : 'Добавление товара.'}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="add-item-name" className="text-xs font-mono">
              Название
            </Label>
            <Input
              id="add-item-name"
              value={isDraft ? draftName : savedItem?.name ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                if (isDraft) setDraftName(v);
                else if (savedItem) updateItemFields(savedItem.id, { name: v });
              }}
              className="font-mono text-sm"
              placeholder="Например: Гайка М12"
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="add-item-desc" className="text-xs font-mono">
              Описание (необязательно)
            </Label>
            <Textarea
              id="add-item-desc"
              value={isDraft ? draftDescription : savedItem?.description ?? ''}
              onChange={(e) => {
                const v = e.target.value;
                if (isDraft) setDraftDescription(v);
                else if (savedItem) updateItemFields(savedItem.id, { description: v });
              }}
              className="font-mono text-sm min-h-[72px] resize-y"
              placeholder="Артикул, партия…"
            />
          </div>

          {isDraft && palletTemplates.length > 0 && (
            <div className="space-y-2 rounded-lg border border-primary/20 bg-primary/5 p-3">
              <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
                <Layers className="h-4 w-4 shrink-0 text-primary" />
                Быстро с палеты
              </div>
              <p className="text-[10px] leading-snug text-muted-foreground">
                Подставить название, описание, габариты и вес из уже уложенных коробок — новая коробка будет
                такой же.
              </p>
              <div className="flex max-h-28 flex-wrap gap-1.5 overflow-y-auto pr-0.5">
                {palletTemplates.map(({ key, item: it }) => (
                  <Button
                    key={key}
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="h-auto max-w-full justify-start truncate py-1.5 text-left font-mono text-xs"
                    title={`${it.name}${it.description ? ` — ${it.description}` : ''}`}
                    onClick={() => applyFromPalletItem(it.id)}
                  >
                    {it.name}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg border border-border bg-background/80 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono text-muted-foreground">
              <QrCode className="w-4 h-4 text-primary" />
              {isDraft ? 'Предпросмотр QR (черновик)' : 'Финальный QR'}
            </div>
            <div className="flex justify-center">
              <div className="rounded-lg bg-white p-3 shadow-inner inline-block">
                <QRCode value={qrValue} size={196} level="M" />
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="w-full font-mono gap-2"
              onClick={copyPayload}
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Скопировано' : 'Копировать JSON'}
            </Button>
            <p className="text-[10px] text-muted-foreground font-mono break-all max-h-16 overflow-y-auto leading-relaxed opacity-90">
              {qrValue}
            </p>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2">
          {isDraft && (
            <div className="rounded-lg border border-primary/20 bg-primary/5 p-2.5 space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted-foreground">
                <span>Слоев: {palletLayerCount}/{MAX_LAYERS_PER_PALLET}</span>
                <span>Товаров: {palletItemCount}/{palletCapacity}</span>
                <span>Свободно: {remainingSlots}</span>
              </div>
              <div className="flex flex-col gap-2">
                <div className="flex items-center gap-2">
                  <Label className="text-[10px] font-mono text-muted-foreground whitespace-nowrap">Кол-во:</Label>
                  <Input
                    type="number"
                    min={1}
                    max={Math.max(1, remainingSlots)}
                    value={quickAddCount}
                    onChange={(e) => setQuickAddCount(Number(e.target.value) || 1)}
                    className="h-8 w-20 font-mono text-xs"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleQuickAdd(quickAddCount)}
                    className="h-9 w-full font-mono text-xs"
                    disabled={remainingSlots <= 0}
                  >
                    Добавить
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => handleQuickAdd(remainingSlots)}
                    className="h-9 w-full font-mono text-xs"
                    disabled={remainingSlots <= 0}
                  >
                    До полного
                  </Button>
                </div>
              </div>
            </div>
          )}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <Button type="button" variant="outline" onClick={handleClose} className="font-mono w-full min-w-0">
              Закрыть
            </Button>
            {isDraft ? (
              <Button
                type="button"
                onClick={handleAddToPallet}
                className="h-auto min-h-10 w-full min-w-0 px-3 text-center font-mono text-sm leading-tight whitespace-normal break-words"
              >
                На палету и зафиксировать QR
              </Button>
            ) : (
              <p className="text-[10px] text-muted-foreground font-mono text-center sm:text-right">
                Товар на палете. Можно закрыть или скопировать код.
              </p>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
