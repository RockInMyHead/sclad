import { useMemo, useRef, useState } from 'react';
import { useWarehouseStore, buildItemQrPayload } from '@/store/warehouseStore';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { QrCode, ScanLine, Copy, Check, Printer } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'react-qr-code';

export const QRActionModal = () => {
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const items = useWarehouseStore((s) => s.items);
  const updateItemFields = useWarehouseStore((s) => s.updateItemFields);

  const selectedItem = items.find((i) => i.id === selectedItemId);
  const isOpen = !!selectedItemId;

  const [copied, setCopied] = useState(false);
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const qrValue = useMemo(() => {
    if (!selectedItem) return '';
    return buildItemQrPayload(selectedItem);
  }, [selectedItem]);

  const handleClose = () => {
    selectItem(null);
    setCopied(false);
  };

  const handleScan = () => {
    toast.info('Сканер QR: подключите камеру или используйте внешний сканер (в разработке).');
  };

  const copyPayload = async () => {
    if (!qrValue) return;
    try {
      await navigator.clipboard.writeText(qrValue);
      setCopied(true);
      toast.success('Данные товара скопированы');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error('Не удалось скопировать');
    }
  };

  const printQr = () => {
    const qrMarkup = qrContainerRef.current?.innerHTML;
    if (!qrMarkup || !selectedItem) {
      toast.error('QR-код не готов к печати');
      return;
    }

    const printWindow = window.open('', '_blank', 'width=720,height=900');
    if (!printWindow) {
      toast.error('Разрешите всплывающие окна для печати');
      return;
    }

    const safeName = selectedItem.name || 'Товар';
    const safeDescription = selectedItem.description || 'Без описания';
    const safeJson = qrValue || '{}';

    printWindow.document.write(`
      <!doctype html>
      <html lang="ru">
        <head>
          <meta charset="utf-8" />
          <title>Печать QR</title>
          <style>
            body {
              margin: 0;
              padding: 24px;
              font-family: system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
              color: #111827;
            }
            .sheet {
              max-width: 420px;
              margin: 0 auto;
              border: 1px solid #e5e7eb;
              border-radius: 12px;
              padding: 20px;
            }
            .title {
              font-size: 20px;
              margin: 0 0 8px;
            }
            .desc {
              font-size: 13px;
              color: #4b5563;
              margin: 0 0 16px;
            }
            .qr-wrap {
              display: flex;
              justify-content: center;
              margin-bottom: 16px;
            }
            .json {
              font-size: 11px;
              white-space: pre-wrap;
              word-break: break-word;
              color: #374151;
            }
            @media print {
              body {
                padding: 0;
              }
              .sheet {
                border: none;
                border-radius: 0;
                max-width: none;
                margin: 0;
              }
            }
          </style>
        </head>
        <body>
          <div class="sheet">
            <h1 class="title">${safeName}</h1>
            <p class="desc">${safeDescription}</p>
            <div class="qr-wrap">${qrMarkup}</div>
            <div class="json">${safeJson}</div>
          </div>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
    printWindow.close();
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="sm:max-w-md bg-card/95 backdrop-blur-lg border-primary/20 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-mono text-xl flex items-center gap-2">
            <QrCode className="w-5 h-5 text-primary" />
            Товар и QR
          </DialogTitle>
          <DialogDescription className="text-muted-foreground">
            Название, описание и габариты (мм) попадут в QR-код как JSON для учётных систем.
          </DialogDescription>
        </DialogHeader>

        {selectedItem && (
          <Tabs defaultValue="qr" className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="qr" className="font-mono text-xs">
                QR и описание
              </TabsTrigger>
              <TabsTrigger value="scan" className="font-mono text-xs">
                Сканер
              </TabsTrigger>
            </TabsList>

            <TabsContent value="qr" className="mt-4 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="item-name" className="text-xs font-mono">
                  Название
                </Label>
                <Input
                  id="item-name"
                  value={selectedItem.name}
                  onChange={(e) => updateItemFields(selectedItem.id, { name: e.target.value })}
                  className="font-mono text-sm"
                  placeholder="Например: Гайка М12"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="item-desc" className="text-xs font-mono">
                  Описание
                </Label>
                <Textarea
                  id="item-desc"
                  value={selectedItem.description}
                  onChange={(e) => updateItemFields(selectedItem.id, { description: e.target.value })}
                  className="font-mono text-sm min-h-[88px] resize-y"
                  placeholder="Артикул, партия, условия хранения…"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-2">
                  <Label htmlFor="item-w" className="text-xs font-mono">
                    Шир., мм
                  </Label>
                  <Input
                    id="item-w"
                    type="number"
                    min={50}
                    step={10}
                    value={Math.round(selectedItem.sizeW * 1000)}
                    onChange={(e) =>
                      updateItemFields(selectedItem.id, {
                        sizeW: (parseInt(e.target.value, 10) || 50) / 1000,
                      })
                    }
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="item-d" className="text-xs font-mono">
                    Глуб., мм
                  </Label>
                  <Input
                    id="item-d"
                    type="number"
                    min={50}
                    step={10}
                    value={Math.round(selectedItem.sizeD * 1000)}
                    onChange={(e) =>
                      updateItemFields(selectedItem.id, {
                        sizeD: (parseInt(e.target.value, 10) || 50) / 1000,
                      })
                    }
                    className="font-mono text-sm"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="item-h" className="text-xs font-mono">
                    Выс., мм
                  </Label>
                  <Input
                    id="item-h"
                    type="number"
                    min={50}
                    step={10}
                    value={Math.round(selectedItem.sizeH * 1000)}
                    onChange={(e) =>
                      updateItemFields(selectedItem.id, {
                        sizeH: (parseInt(e.target.value, 10) || 50) / 1000,
                      })
                    }
                    className="font-mono text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label htmlFor="item-weight" className="text-xs font-mono">
                  Вес, кг (для расчёта нагрузки)
                </Label>
                <Input
                  id="item-weight"
                  type="number"
                  min={0}
                  step={0.1}
                  value={selectedItem.weightKg ?? 0}
                  onChange={(e) =>
                    updateItemFields(selectedItem.id, {
                      weightKg: parseFloat(e.target.value) || 0,
                    })
                  }
                  className="font-mono text-sm"
                  placeholder="Например: 12.5"
                />
              </div>

              <div className="flex flex-col items-center gap-3 rounded-lg border border-border bg-background/80 p-4">
                <p className="text-[10px] text-muted-foreground font-mono text-center break-all max-w-full">
                  Содержимое QR
                </p>
                <div ref={qrContainerRef} className="rounded-lg bg-white p-3 shadow-inner inline-block">
                  <QRCode value={qrValue || '{}'} size={200} level="M" />
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" variant="outline" size="sm" className="font-mono gap-2" onClick={copyPayload}>
                    {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                    {copied ? 'Скопировано' : 'Копировать JSON'}
                  </Button>
                  <Button type="button" variant="outline" size="sm" className="font-mono gap-2" onClick={printQr}>
                    <Printer className="w-4 h-4" />
                    Печать
                  </Button>
                </div>
              </div>
            </TabsContent>

            <TabsContent value="scan" className="mt-4">
              <Button
                variant="outline"
                className="w-full h-28 flex flex-col gap-2 border-primary/20 hover:border-primary/50 hover:bg-primary/5"
                onClick={handleScan}
              >
                <ScanLine className="w-10 h-10 text-primary" />
                <span className="text-xs font-mono uppercase tracking-wider">Сканер QR</span>
              </Button>
            </TabsContent>
          </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
};
