import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  useWarehouseStore,
  parseItemQrPayload,
  type WarehouseItem,
  type Shelf,
  type Pallet,
  type QrEmbeddedItem,
} from '@/store/warehouseStore';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Package, ScanLine, MapPin, LogOut, ImagePlus } from 'lucide-react';
import { toast } from 'sonner';

/** Отдельный контейнер для `scanFile` — нельзя вызывать, пока на том же id идёт камера */
const FILE_SCAN_HOST_ID = 'scan-qr-file-host';

type Phase = 'scan' | 'result';

function formatPalletPlace(
  shelfName: string,
  shelfLevel: number,
  position: number,
  palletName: string,
) {
  return `${shelfName} · ярус ${shelfLevel + 1} · ячейка ${position + 1} · ${palletName}`;
}

function itemLocationLabel(item: WarehouseItem, shelves: Shelf[], pallets: Pallet[]) {
  const pallet = pallets.find((p) => p.id === item.palletId);
  if (!pallet) return 'Не на складе';
  const shelf = shelves.find((s) => s.id === pallet.shelfId);
  const sn = shelf?.name ?? 'Стеллаж';
  return formatPalletPlace(sn, pallet.shelfLevel, pallet.position, pallet.name);
}

interface ScanQrModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export const ScanQrModal = ({ open, onOpenChange }: ScanQrModalProps) => {
  const items = useWarehouseStore((s) => s.items);
  const shelves = useWarehouseStore((s) => s.shelves);
  const pallets = useWarehouseStore((s) => s.pallets);
  const moveItemToPallet = useWarehouseStore((s) => s.moveItemToPallet);
  const removeItem = useWarehouseStore((s) => s.removeItem);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const setNavigationTargetFromItem = useWarehouseStore((s) => s.setNavigationTargetFromItem);

  const [phase, setPhase] = useState<Phase>('scan');
  const [resolvedItemId, setResolvedItemId] = useState<string | null>(null);
  /** Данные из JSON QR, если товара ещё нет в локальном списке — всё равно показываем карточку */
  const [embeddedOnly, setEmbeddedOnly] = useState<QrEmbeddedItem | null>(null);
  const [manualRaw, setManualRaw] = useState('');
  const [cameraNote, setCameraNote] = useState<string | null>(null);
  const [cameraReady, setCameraReady] = useState(false);
  const [targetPalletId, setTargetPalletId] = useState<string>('');
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);

  const scanHandledRef = useRef(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const readerIdRef = useRef(`scan-qr-reader-host-${Math.random().toString(36).slice(2, 10)}`);
  const readerId = readerIdRef.current;

  const reset = useCallback(() => {
    scanHandledRef.current = false;
    setPhase('scan');
    setResolvedItemId(null);
    setEmbeddedOnly(null);
    setManualRaw('');
    setCameraNote(null);
    setCameraReady(false);
    setTargetPalletId('');
    setRemoveConfirmOpen(false);
  }, []);

  const handleDialogOpenChange = (next: boolean) => {
    onOpenChange(next);
    if (!next) reset();
  };

  useEffect(() => {
    if (open) reset();
  }, [open, reset]);

  const resolvedItem = useMemo(
    () => (resolvedItemId ? items.find((i) => i.id === resolvedItemId) ?? null : null),
    [items, resolvedItemId],
  );

  const applyDecoded = useCallback(
    (text: string) => {
      const parsed = parseItemQrPayload(text);
      if (parsed === null) {
        const raw = text.trim();
        const preview = raw.slice(0, 140).replace(/\s+/g, ' ');
        toast.error(
          preview.length > 0
            ? `Код с камеры считан, но это не наш формат. Нужен JSON из «Товар и QR» (поле id) или obj_1. Начало: «${preview}${raw.length > 140 ? '…' : ''}»`
            : 'Пустая строка с камеры — наведите на QR покрупнее или используйте «Фото QR» / поле ниже.',
        );
        return;
      }
      if (parsed.kind === 'draft') {
        toast.error('Это черновик — сначала закрепите товар на палете');
        return;
      }
      const found = items.find((i) => i.id === parsed.id);
      if (found) {
        setEmbeddedOnly(null);
        setResolvedItemId(parsed.id);
        selectItem(parsed.id);
        setNavigationTargetFromItem(parsed.id);
        setPhase('result');
        toast.success('Товар найден');
        if (!useWarehouseStore.getState().navigationUserPosition) {
          toast.info('Укажите на полу своё местоположение (кнопка «Где я»), чтобы увидеть маршрут к товару.', {
            duration: 5500,
          });
        }
        return;
      }
      setResolvedItemId(null);
      setEmbeddedOnly(parsed.embedded);
      setNavigationTargetFromItem(null);
      selectItem(null);
      setPhase('result');
      toast.info('Данные из QR: товар не найден в текущем списке склада', { duration: 4500 });
    },
    [items, selectItem, setNavigationTargetFromItem],
  );

  const applyDecodedFromImage = useCallback(
    async (file: File) => {
      const h = new Html5Qrcode(FILE_SCAN_HOST_ID, {
        verbose: false,
        useBarCodeDetectorIfSupported: false,
      });
      try {
        const text = await h.scanFile(file, false);
        applyDecoded(text);
      } catch {
        toast.error('Не удалось прочитать QR с фото. Снимите крупнее, без бликов, или вставьте текст вручную.');
      } finally {
        try {
          h.clear();
        } catch {
          /* ignore */
        }
      }
    },
    [applyDecoded],
  );

  const handleQrImagePick = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        toast.error('Выберите файл изображения');
        return;
      }
      void applyDecodedFromImage(file);
    },
    [applyDecodedFromImage],
  );

  useEffect(() => {
    if (!open || phase !== 'scan') return;

    scanHandledRef.current = false;
    setCameraNote(null);
    setCameraReady(false);
    let cancelled = false;
    let startTimer: ReturnType<typeof setTimeout> | null = null;
    let cam: Html5Qrcode | null = null;
    let startAttempts = 0;

    /**
     * Без qrbox — сканирование всего кадра (устойчиво на узких/низких потоках камеры).
     * Рамка с qrbox легко даёт min>max и min размер <50px → библиотека падает или не декодит.
     */
    const scanConfig = {
      fps: 10,
      disableFlip: false,
    };

    const onDecoded = (decodedText: string) => {
      if (cancelled || scanHandledRef.current) return;
      scanHandledRef.current = true;
      applyDecoded(decodedText);
    };

    const startScanner = async () => {
      if (cancelled) return;
      const host = document.getElementById(readerId);
      if (!host) {
        if (startAttempts < 60) {
          startAttempts += 1;
          startTimer = setTimeout(() => void startScanner(), 50);
        } else if (!cancelled) {
          setCameraNote('Не удалось инициализировать сканер. Закройте окно и откройте снова.');
        }
        return;
      }

      void host.offsetWidth;
      await new Promise((r) => setTimeout(r, 120));

      cam = new Html5Qrcode(readerId, {
        verbose: false,
        useBarCodeDetectorIfSupported: false,
      });

      const tryStart = async (cameraIdOrConfig: string | MediaTrackConstraints) => {
        await cam!.start(cameraIdOrConfig, scanConfig, onDecoded, () => {});
      };

      const attempts: Array<string | MediaTrackConstraints> = [
        { facingMode: 'environment' },
        { facingMode: 'user' },
      ];

      let lastErr: unknown = null;
      for (const cfg of attempts) {
        if (cancelled) return;
        try {
          await tryStart(cfg);
          if (!cancelled) setCameraReady(true);
          return;
        } catch (e) {
          lastErr = e;
          try {
            cam.clear();
          } catch {
            /* ignore */
          }
        }
      }

      if (cancelled) return;
      try {
        const devices = await Html5Qrcode.getCameras();
        if (devices.length > 0) {
          await tryStart(devices[0].id);
          if (!cancelled) setCameraReady(true);
          return;
        }
      } catch (e) {
        lastErr = e;
        try {
          cam.clear();
        } catch {
          /* ignore */
        }
      }

      if (!cancelled) {
        const hint =
          typeof window !== 'undefined' && !window.isSecureContext
            ? ' Откройте сайт по HTTPS (или localhost) — иначе браузер блокирует камеру.'
            : '';
        const detail =
          lastErr instanceof Error
            ? lastErr.message
            : lastErr !== undefined && lastErr !== null
              ? String(lastErr)
              : '';
        setCameraNote(
          `Камера не запустилась.${hint}${detail ? ` (${detail.slice(0, 140)})` : ''} Разрешите доступ к камере в настройках браузера, вставьте JSON вручную, USB-сканер в поле ниже или загрузите фото QR.`,
        );
      }
    };

    void startScanner();

    return () => {
      cancelled = true;
      setCameraReady(false);
      if (startTimer) clearTimeout(startTimer);
      if (!cam) return;
      cam
        .stop()
        .then(() => cam?.clear())
        .catch(() => {});
    };
  }, [open, phase, applyDecoded, readerId]);

  const palletOptions = useMemo(() => {
    return pallets
      .map((p) => {
        const shelf = shelves.find((s) => s.id === p.shelfId);
        if (!shelf) return null;
        const value = p.id;
        const label = formatPalletPlace(shelf.name, p.shelfLevel, p.position, p.name);
        return { value, label };
      })
      .filter((x): x is { value: string; label: string } => x !== null)
      .sort((a, b) => a.label.localeCompare(b.label, 'ru'));
  }, [pallets, shelves]);

  const handleManualApply = () => applyDecoded(manualRaw);

  const handlePlace = () => {
    if (!resolvedItemId || !targetPalletId) {
      toast.error('Выберите палету / ячейку');
      return;
    }
    const ok = moveItemToPallet(resolvedItemId, targetPalletId);
    if (!ok) {
      toast.error('Не удалось разместить: целевая палета заполнена или не найдена');
      return;
    }
    toast.success('Товар перемещён');
    onOpenChange(false);
  };

  const handleRemove = () => {
    if (!resolvedItemId) return;
    removeItem(resolvedItemId);
    toast.success('Товар убран со склада');
    setRemoveConfirmOpen(false);
    onOpenChange(false);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={handleDialogOpenChange}>
        <DialogContent className="sm:max-w-lg bg-card/95 backdrop-blur-lg border-primary/20 max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-mono text-xl flex items-center gap-2">
              <ScanLine className="w-5 h-5 text-primary" />
              Сканировать QR
            </DialogTitle>
            <DialogDescription className="text-muted-foreground">
              {phase === 'scan'
                ? 'Камера, вставка с буфера или USB-сканер. После чтения кода откроется карточка товара.'
                : 'Карточка найденного товара — размещение, забрать со склада или новое сканирование.'}
            </DialogDescription>
          </DialogHeader>

          {phase === 'scan' && (
            <div className="space-y-4">
              <div
                id={FILE_SCAN_HOST_ID}
                className="fixed left-0 top-0 h-px w-px overflow-hidden opacity-0 pointer-events-none"
                aria-hidden
              />
              <div
                id={readerId}
                className="w-full min-h-[min(55vh,320px)] max-h-[55vh] aspect-square rounded-lg border border-border bg-black/40 overflow-hidden"
              />
              {cameraReady && !cameraNote && (
                <p className="text-xs text-emerald-600/90 font-mono leading-snug">
                  Камера запущена — наведите QR целиком в рамку, подождите фокус.
                </p>
              )}
              {cameraNote && (
                <p className="text-xs text-amber-500 font-mono leading-snug">{cameraNote}</p>
              )}
              <div className="space-y-2">
                <Label htmlFor="scan-manual" className="text-xs font-mono">
                  Вручную / сканер в это поле
                </Label>
                <Textarea
                  id="scan-manual"
                  value={manualRaw}
                  onChange={(e) => setManualRaw(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleManualApply();
                    }
                  }}
                  className="font-mono text-xs min-h-[72px]"
                  placeholder='Вставьте JSON из QR или направьте сканер сюда и нажмите Enter…'
                />
                <div className="flex flex-wrap gap-2">
                  <Button type="button" variant="secondary" size="sm" className="font-mono" onClick={handleManualApply}>
                    Распознать
                  </Button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={handleQrImagePick}
                  />
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="font-mono"
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <ImagePlus className="w-3.5 h-3.5 mr-1" />
                    Фото QR
                  </Button>
                </div>
              </div>
            </div>
          )}

          {phase === 'result' && embeddedOnly && !resolvedItem && (
            <div className="space-y-4">
              <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100 font-mono leading-snug">
                Товар с таким id нет в загруженном списке склада — ниже данные из отсканированного QR.
                Обновите страницу или дождитесь синхронизации, чтобы появились действия «на палету».
              </div>
              <Card className="overflow-hidden border-primary/25 bg-card shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
                      <Package className="h-7 w-7 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <CardTitle className="font-mono text-lg leading-tight tracking-tight">
                        {embeddedOnly.name}
                      </CardTitle>
                      <CardDescription className="font-mono text-[11px] break-all">
                        id: {embeddedOnly.id}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <p className="text-xs text-muted-foreground flex items-start gap-2">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-muted-foreground/80" />
                    <span className="leading-snug">Место на складе: нет в текущих данных</span>
                  </p>
                  {embeddedOnly.description?.trim() ? (
                    <div className="rounded-md border border-border/80 bg-muted/30 px-3 py-2">
                      <p className="text-[10px] font-mono uppercase tracking-wide text-muted-foreground mb-1">
                        Описание
                      </p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                        {embeddedOnly.description}
                      </p>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-3 gap-2 rounded-md border border-border/60 bg-background/60 p-2">
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Шир., мм</p>
                      <p className="font-mono text-sm font-medium">{embeddedOnly.widthMm}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Глуб., мм</p>
                      <p className="font-mono text-sm font-medium">{embeddedOnly.depthMm}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Выс., мм</p>
                      <p className="font-mono text-sm font-medium">{embeddedOnly.heightMm}</p>
                    </div>
                  </div>
                  {embeddedOnly.weightKg > 0 && (
                    <p className="text-xs font-mono text-muted-foreground">
                      Вес: <span className="text-foreground">{embeddedOnly.weightKg}</span> кг
                    </p>
                  )}
                </CardContent>
              </Card>
              <Button type="button" variant="ghost" size="sm" className="w-full font-mono" onClick={reset}>
                Новое сканирование
              </Button>
            </div>
          )}

          {phase === 'result' && resolvedItem && (
            <div className="space-y-4">
              <Card className="overflow-hidden border-primary/25 bg-card shadow-md">
                <CardHeader className="pb-3">
                  <div className="flex items-start gap-3">
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl border border-primary/20 bg-primary/10">
                      <Package className="h-7 w-7 text-primary" />
                    </div>
                    <div className="min-w-0 flex-1 space-y-1">
                      <CardTitle className="font-mono text-lg leading-tight tracking-tight">
                        {resolvedItem.name}
                      </CardTitle>
                      <CardDescription className="font-mono text-[11px] break-all">
                        id: {resolvedItem.id}
                      </CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent className="space-y-3 pt-0">
                  <p className="text-xs text-muted-foreground flex items-start gap-2">
                    <MapPin className="w-4 h-4 shrink-0 mt-0.5 text-primary/80" />
                    <span className="leading-snug">{itemLocationLabel(resolvedItem, shelves, pallets)}</span>
                  </p>
                  {resolvedItem.description?.trim() ? (
                    <div className="rounded-md border border-border/80 bg-muted/30 px-3 py-2">
                      <p className="text-[10px] font-mono uppercase tracking-wide text-muted-foreground mb-1">
                        Описание
                      </p>
                      <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                        {resolvedItem.description}
                      </p>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-3 gap-2 rounded-md border border-border/60 bg-background/60 p-2">
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Шир., мм</p>
                      <p className="font-mono text-sm font-medium">{Math.round(resolvedItem.sizeW * 1000)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Глуб., мм</p>
                      <p className="font-mono text-sm font-medium">{Math.round(resolvedItem.sizeD * 1000)}</p>
                    </div>
                    <div className="text-center">
                      <p className="text-[10px] font-mono text-muted-foreground">Выс., мм</p>
                      <p className="font-mono text-sm font-medium">{Math.round(resolvedItem.sizeH * 1000)}</p>
                    </div>
                  </div>
                  {(resolvedItem.weightKg ?? 0) > 0 && (
                    <p className="text-xs font-mono text-muted-foreground">
                      Вес: <span className="text-foreground">{resolvedItem.weightKg}</span> кг
                    </p>
                  )}
                </CardContent>
              </Card>

              <div className="space-y-2">
                <Label className="text-xs font-mono">Поставить на место (выберите палету)</Label>
                <Select value={targetPalletId} onValueChange={setTargetPalletId}>
                  <SelectTrigger className="font-mono text-xs">
                    <SelectValue placeholder="Куда поставить…" />
                  </SelectTrigger>
                  <SelectContent>
                    {palletOptions.map((o) => (
                      <SelectItem key={o.value} value={o.value} className="font-mono text-xs">
                        {o.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button type="button" size="sm" className="w-full font-mono gap-2" onClick={handlePlace}>
                  <Package className="w-4 h-4" />
                  Поставить на выбранное место
                </Button>
              </div>

              <Button
                type="button"
                variant="outline"
                className="w-full font-mono gap-2 border-destructive/40 text-destructive hover:bg-destructive/10"
                onClick={() => setRemoveConfirmOpen(true)}
              >
                <LogOut className="w-4 h-4" />
                Забрать со склада
              </Button>

              <Button type="button" variant="ghost" size="sm" className="w-full font-mono" onClick={reset}>
                Новое сканирование
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={removeConfirmOpen} onOpenChange={setRemoveConfirmOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="font-mono">Забрать товар?</AlertDialogTitle>
            <AlertDialogDescription>
              «{resolvedItem?.name ?? 'Товар'}» будет удалён со склада. Действие синхронизируется с сервером.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="font-mono">Отмена</AlertDialogCancel>
            <AlertDialogAction className="font-mono bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={handleRemove}>
              Убрать
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
