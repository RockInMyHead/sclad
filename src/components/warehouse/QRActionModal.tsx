import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FLOOR_ZONE_LABELS,
  useWarehouseStore,
  buildItemQrPayload,
  buildWarehouseSnapshotFromState,
} from '@/store/warehouseStore';
import { useAuthStore } from '@/store/authStore';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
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
import { QrCode, Copy, Check, Download, Printer, Save, X, PackageOpen } from 'lucide-react';
import { toast } from 'sonner';
import QRCode from 'react-qr-code';
import { copyText } from '@/lib/clipboard';
import { downloadQrSvg, printQrSvg, printQrSvgDirect, printQrTemplateFallback } from '@/lib/qrExport';
import { fetchOneCProducts, getOneCDisplayName, type OneCProduct } from '@/lib/oneC';
import {
  getObjectTypeLabel,
  getSelectedPrintTemplateId,
  loadPrintTemplates,
  setSelectedPrintTemplateId,
  type PrintObjectData,
  type PrintTemplate,
} from '@/lib/printTemplates';

const ONE_C_ID_PLACEHOLDER_RE = /^ID\s+из\s+1[СC]$/iu;

function getObjectLocation(
  objectType: string,
  object: { id: string; shelfId?: string | null; palletId?: string | null; boxId?: string | null; parentPalletId?: string | null; shelfLevel?: number; groundPosition?: [number, number] | null; position?: unknown },
  shelves: Array<{ id: string; name: string }>,
  pallets: Array<{ id: string; name: string; shelfId: string; shelfLevel: number; position: number }>,
  boxes: Array<{ id: string; name: string; shelfId: string | null; parentPalletId: string | null; shelfLevel: number; position: number; groundPosition?: [number, number] | null }>,
) {
  if (objectType === 'shelf') return 'Стеллаж';
  if (objectType === 'zone') return 'Зона на полу';
  if (object.groundPosition) return `Пол: ${object.groundPosition[0].toFixed(1)}, ${object.groundPosition[1].toFixed(1)}`;
  if (objectType === 'pallet') {
    const shelf = shelves.find((shelfItem) => shelfItem.id === object.shelfId);
    return `${shelf?.name || 'Стеллаж'}, ярус ${(object.shelfLevel ?? 0) + 1}, слот ${getSlotNumber(object.position)}`;
  }
  if (objectType === 'box') {
    const parentPallet = object.parentPalletId ? pallets.find((pallet) => pallet.id === object.parentPalletId) : null;
    const shelf = shelves.find((shelfItem) => shelfItem.id === (object.shelfId || parentPallet?.shelfId));
    if (parentPallet) return `${shelf?.name || 'Стеллаж'}, палета ${parentPallet.name}`;
    if (object.shelfId) return `${shelf?.name || 'Стеллаж'}, ярус ${(object.shelfLevel ?? 0) + 1}, слот ${getSlotNumber(object.position)}`;
    return 'Размещение не задано';
  }
  if (object.palletId) {
    const pallet = pallets.find((row) => row.id === object.palletId);
    const shelf = pallet ? shelves.find((shelfItem) => shelfItem.id === pallet.shelfId) : null;
    return pallet ? `${shelf?.name || 'Стеллаж'}, палета ${pallet.name}` : 'Палета';
  }
  if (object.boxId) {
    const box = boxes.find((row) => row.id === object.boxId);
    return box ? `Коробка ${box.name}` : 'Коробка';
  }
  if (object.shelfId) {
    const shelf = shelves.find((shelfItem) => shelfItem.id === object.shelfId);
    return `${shelf?.name || 'Стеллаж'}, ярус ${(object.shelfLevel ?? 0) + 1}`;
  }
  return 'Размещение не задано';
}

function getSlotNumber(value: unknown) {
  return (typeof value === 'number' && Number.isFinite(value) ? value : 0) + 1;
}

function parseShelfLevelQrId(id: string | null) {
  const match = String(id || '').match(/^shelf-level:(.+):(\d+)$/);
  if (!match) return null;
  return {
    shelfId: match[1],
    level: Math.max(0, Math.floor(Number(match[2]) || 0)),
  };
}

export const QRActionModal = () => {
  const selectedItemId = useWarehouseStore((s) => s.selectedItemId);
  const selectedObjectType = useWarehouseStore((s) => s.selectedObjectType);
  const itemInfoOpen = useWarehouseStore((s) => s.itemInfoOpen);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const items = useWarehouseStore((s) => s.items);
  const boxes = useWarehouseStore((s) => s.boxes);
  const pallets = useWarehouseStore((s) => s.pallets);
  const shelves = useWarehouseStore((s) => s.shelves);
  const floorZones = useWarehouseStore((s) => s.floorZones);
  const updateItemFields = useWarehouseStore((s) => s.updateItemFields);
  const updateBoxFields = useWarehouseStore((s) => s.updateBoxFields);
  const updatePalletFields = useWarehouseStore((s) => s.updatePalletFields);
  const updateShelfFields = useWarehouseStore((s) => s.updateShelfFields);
  const updateFloorZoneFields = useWarehouseStore((s) => s.updateFloorZoneFields);
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);

  const selectedObject = useMemo(() => {
    if (selectedObjectType === 'box') return boxes.find((b) => b.id === selectedItemId);
    if (selectedObjectType === 'pallet') return pallets.find((p) => p.id === selectedItemId);
    if (selectedObjectType === 'shelf') return shelves.find((s) => s.id === selectedItemId);
    if (selectedObjectType === 'shelfLevel') {
      const parsed = parseShelfLevelQrId(selectedItemId);
      const shelf = parsed ? shelves.find((s) => s.id === parsed.shelfId) : null;
      if (!parsed || !shelf) return undefined;
      return {
        id: `shelf-level:${shelf.id}:${parsed.level}`,
        name: `${shelf.name || shelf.id}, полка ${parsed.level + 1}`,
        shelfId: shelf.id,
        shelfLevel: parsed.level,
      };
    }
    if (selectedObjectType === 'zone') return floorZones.find((z) => z.id === selectedItemId);
    return items.find((i) => i.id === selectedItemId);
  }, [boxes, floorZones, items, pallets, selectedItemId, selectedObjectType, shelves]);
  const isOpen = itemInfoOpen && !!selectedItemId && !!selectedObject;
  const selectedIsCoil = selectedObjectType !== 'box' && selectedObject && 'kind' in selectedObject && selectedObject.kind === 'coil';

  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [oneCProducts, setOneCProducts] = useState<Record<string, OneCProduct>>({});
  const [printTemplates, setPrintTemplates] = useState<PrintTemplate[]>(() => loadPrintTemplates());
  const [selectedPrintTemplateId, setSelectedPrintTemplateIdState] = useState(() => getSelectedPrintTemplateId());
  const qrContainerRef = useRef<HTMLDivElement | null>(null);

  const qrValue = useMemo(() => {
    if (!selectedObject) return '';
    if (selectedObjectType === 'shelfLevel') {
      if (typeof window === 'undefined') return selectedObject.id;
      const companyQuery = user?.companyId ? `?companyId=${encodeURIComponent(String(user.companyId))}` : '';
      return `${window.location.origin}/public/item/${encodeURIComponent(selectedObject.id)}${companyQuery}`;
    }
    return buildItemQrPayload(selectedObject, user?.companyId);
  }, [selectedObject, selectedObjectType, user?.companyId]);

  const handleNameChange = (value: string) => {
    if (!selectedObject) return;
    if (selectedObjectType === 'shelfLevel') {
      return;
    } else if (selectedObjectType === 'box') {
      updateBoxFields(selectedObject.id, { name: value });
    } else if (selectedObjectType === 'pallet') {
      updatePalletFields(selectedObject.id, { name: value });
    } else if (selectedObjectType === 'shelf') {
      updateShelfFields(selectedObject.id, { name: value });
    } else if (selectedObjectType === 'zone') {
      updateFloorZoneFields(selectedObject.id, { name: value });
    } else {
      updateItemFields(selectedObject.id, { name: value });
    }
  };

  const selectedName = selectedObjectType === 'zone'
    ? selectedObject && 'kind' in selectedObject
      ? selectedObject.name || `${FLOOR_ZONE_LABELS[selectedObject.kind]} ${selectedObject.id}`
      : ''
    : selectedObject && 'name' in selectedObject ? selectedObject.name : '';
  const inputName = selectedName && ONE_C_ID_PLACEHOLDER_RE.test(selectedName.trim()) ? '' : selectedName;
  const title =
    selectedObjectType === 'box'
      ? 'Коробка и QR'
      : selectedObjectType === 'pallet'
        ? 'Палета и QR'
        : selectedObjectType === 'shelf'
          ? 'Стеллаж и QR'
          : selectedObjectType === 'shelfLevel'
            ? 'Полка стеллажа и QR'
          : selectedObjectType === 'zone'
            ? 'Зона и QR'
            : selectedIsCoil
              ? 'Бублик и QR'
              : 'Товар и QR';

  const objectContents = useMemo(() => {
    if (!selectedObject || !selectedObjectType) return [];

    if (selectedObjectType === 'box') {
      return items
        .filter((item) => item.boxId === selectedObject.id)
        .map((item) => ({
          objectType: 'item' as const,
          id: item.id,
          name: getOneCDisplayName(oneCProducts, item.name || item.id, item.name || item.id),
          meta: `${item.kind === 'coil' ? 'Бублик' : 'Товар'} · ${item.quantity ?? 1} шт. · ${Math.round(item.sizeW * 1000)}x${Math.round(item.sizeD * 1000)}x${Math.round(item.sizeH * 1000)} мм`,
        }));
    }

    if (selectedObjectType === 'pallet') {
      const palletBoxes = boxes
        .filter((box) => box.parentPalletId === selectedObject.id)
        .map((box) => ({
          objectType: 'box' as const,
          id: box.id,
          name: box.name || box.id,
          meta: `Коробка · ${items.filter((item) => item.boxId === box.id).length} тов.`,
        }));
      const palletItems = items
        .filter((item) => item.palletId === selectedObject.id && !item.boxId)
        .map((item) => ({
          objectType: 'item' as const,
          id: item.id,
          name: getOneCDisplayName(oneCProducts, item.name || item.id, item.name || item.id),
          meta: `${item.kind === 'coil' ? 'Бублик' : 'Товар'} · ${item.quantity ?? 1} шт.`,
        }));
      return [...palletBoxes, ...palletItems];
    }

    if (selectedObjectType === 'shelf') {
      const shelfPalletIds = new Set(pallets.filter((pallet) => pallet.shelfId === selectedObject.id).map((pallet) => pallet.id));
      const shelfBoxIds = new Set(boxes.filter((box) => box.shelfId === selectedObject.id).map((box) => box.id));
      return [
        ...pallets
          .filter((pallet) => shelfPalletIds.has(pallet.id))
          .map((pallet) => ({
            objectType: 'pallet' as const,
            id: pallet.id,
            name: pallet.name || pallet.id,
            meta: `Палета · ярус ${pallet.shelfLevel + 1}, слот ${pallet.position + 1}`,
          })),
        ...boxes
          .filter((box) => shelfBoxIds.has(box.id))
          .map((box) => ({
            objectType: 'box' as const,
            id: box.id,
            name: box.name || box.id,
            meta: `Коробка · ${items.filter((item) => item.boxId === box.id).length} тов.`,
          })),
        ...items
          .filter((item) => item.shelfId === selectedObject.id || (item.palletId && shelfPalletIds.has(item.palletId)) || (item.boxId && shelfBoxIds.has(item.boxId)))
          .map((item) => ({
            objectType: 'item' as const,
            id: item.id,
            name: getOneCDisplayName(oneCProducts, item.name || item.id, item.name || item.id),
            meta: `${item.kind === 'coil' ? 'Бублик' : 'Товар'} · ${item.quantity ?? 1} шт.`,
          })),
      ];
    }

    if (selectedObjectType === 'shelfLevel' && 'shelfId' in selectedObject) {
      const shelfId = selectedObject.shelfId;
      const level = selectedObject.shelfLevel ?? 0;
      const levelPalletIds = new Set(pallets.filter((pallet) => pallet.shelfId === shelfId && pallet.shelfLevel === level).map((pallet) => pallet.id));
      const levelBoxIds = new Set(boxes.filter((box) => box.shelfId === shelfId && box.shelfLevel === level).map((box) => box.id));
      return [
        ...pallets
          .filter((pallet) => levelPalletIds.has(pallet.id))
          .map((pallet) => ({
            objectType: 'pallet' as const,
            id: pallet.id,
            name: pallet.name || pallet.id,
            meta: `Палета · слот ${pallet.position + 1}`,
          })),
        ...boxes
          .filter((box) => levelBoxIds.has(box.id))
          .map((box) => ({
            objectType: 'box' as const,
            id: box.id,
            name: box.name || box.id,
            meta: `Коробка · ${items.filter((item) => item.boxId === box.id).length} тов.`,
          })),
        ...items
          .filter((item) => item.shelfId === shelfId && (item.shelfLevel ?? 0) === level)
          .map((item) => ({
            objectType: 'item' as const,
            id: item.id,
            name: getOneCDisplayName(oneCProducts, item.name || item.id, item.name || item.id),
            meta: `${item.kind === 'coil' ? 'Бублик' : 'Товар'} · слот ${(item.shelfSlot ?? 0) + 1} · ${item.quantity ?? 1} шт.`,
          })),
      ];
    }

    if (selectedObjectType === 'zone' && 'minX' in selectedObject) {
      const inZone = (pos?: [number, number] | null) =>
        !!pos &&
        pos[0] >= selectedObject.minX &&
        pos[0] <= selectedObject.maxX &&
        pos[1] >= selectedObject.minZ &&
        pos[1] <= selectedObject.maxZ;
      const zoneShelves = shelves.filter((shelf) => inZone([shelf.position[0], shelf.position[2]]));
      const zoneShelfIds = new Set(zoneShelves.map((shelf) => shelf.id));
      const zonePalletIds = new Set(pallets.filter((pallet) => zoneShelfIds.has(pallet.shelfId)).map((pallet) => pallet.id));
      const zoneShelfBoxIds = new Set(boxes.filter((box) => box.shelfId && zoneShelfIds.has(box.shelfId)).map((box) => box.id));
      const belongsToZone = (item: { floorZoneId?: string | null; palletId?: string | null; boxId?: string | null; groundPosition?: [number, number] | null }) =>
        item.floorZoneId === selectedObject.id ||
        (!item.floorZoneId &&
          ((!!item.palletId && zonePalletIds.has(item.palletId)) ||
            (!!item.boxId && zoneShelfBoxIds.has(item.boxId)) ||
            (!item.palletId && !item.boxId && inZone(item.groundPosition))));
      return [
        ...zoneShelves.map((shelf) => ({
          objectType: 'shelf' as const,
          id: shelf.id,
          name: shelf.name || shelf.id,
          meta: `Стеллаж · ${pallets.filter((pallet) => pallet.shelfId === shelf.id).length} палет · ${boxes.filter((box) => box.shelfId === shelf.id).length} коробок`,
        })),
        ...pallets
          .filter((pallet) => zonePalletIds.has(pallet.id))
          .map((pallet) => ({
            objectType: 'pallet' as const,
            id: pallet.id,
            name: pallet.name || pallet.id,
            meta: `Палета на стеллаже · ${items.filter((item) => item.palletId === pallet.id && !item.boxId).length} тов.`,
          })),
        ...boxes
          .filter((box) => inZone(box.groundPosition) || (box.shelfId && zoneShelfIds.has(box.shelfId)))
          .map((box) => ({
            objectType: 'box' as const,
            id: box.id,
            name: box.name || box.id,
            meta: `${box.shelfId ? 'Коробка на стеллаже' : 'Коробка на полу'} · ${items.filter((item) => item.boxId === box.id).length} тов.`,
          })),
        ...items
          .filter((item) => belongsToZone(item))
          .map((item) => ({
            objectType: 'item' as const,
            id: item.id,
            name: getOneCDisplayName(oneCProducts, item.name || item.id, item.name || item.id),
            meta: `${item.kind === 'coil' ? 'Бублик' : 'Товар'} ${
              item.boxId ? 'в коробке' : item.palletId ? 'на палете' : item.shelfId ? 'на стеллаже' : 'на полу'
            } · ${item.quantity ?? 1} шт.`,
          })),
      ];
    }

    return [];
  }, [boxes, items, oneCProducts, pallets, selectedObject, selectedObjectType]);

  const selectedPrintTemplate = useMemo(
    () => printTemplates.find((template) => template.id === selectedPrintTemplateId) || printTemplates[0],
    [printTemplates, selectedPrintTemplateId],
  );

  const printData = useMemo<PrintObjectData | null>(() => {
    if (!selectedObject || !selectedObjectType) return null;
    const now = new Date();
    const name = selectedName || selectedObject.id;
    const dimensions =
      'sizeW' in selectedObject
        ? `${Math.round(Number(selectedObject.sizeW || 0) * 1000)}x${Math.round(Number(selectedObject.sizeD || 0) * 1000)}x${Math.round(Number(selectedObject.sizeH || 0) * 1000)} мм`
        : selectedObjectType === 'zone' && 'minX' in selectedObject
          ? `${Math.round((selectedObject.maxX - selectedObject.minX) * 1000)}x${Math.round((selectedObject.maxZ - selectedObject.minZ) * 1000)} мм`
          : '';
    const quantity = 'quantity' in selectedObject ? `${selectedObject.quantity ?? 1} шт.` : objectContents.length ? `${objectContents.length} объектов` : '';
    const weight = 'weightKg' in selectedObject && Number(selectedObject.weightKg) > 0 ? `${selectedObject.weightKg} кг` : '';
    return {
      objectType: selectedObjectType === 'shelfLevel' ? 'Полка стеллажа' : getObjectTypeLabel(selectedObjectType),
      objectId: selectedObject.id,
      name,
      qrValue,
      company: user?.companyName || user?.companyId ? String(user?.companyName || `Компания ${user?.companyId}`) : '',
      location: getObjectLocation(selectedObjectType, selectedObject, shelves, pallets, boxes),
      dimensions,
      quantity,
      weight,
      contentsCount: objectContents.length ? `${objectContents.length} объектов` : 'Пусто',
      printedAt: now.toLocaleString('ru-RU'),
    };
  }, [boxes, objectContents.length, pallets, qrValue, selectedName, selectedObject, selectedObjectType, shelves, user?.companyId, user?.companyName]);

  const oneCIds = useMemo(() => {
    if (!selectedObject || !selectedObjectType) return [];
    const ids = new Set<string>();
    const addItemId = (itemIdOrName: string) => {
      const value = String(itemIdOrName || '').trim();
      if (value) ids.add(value);
    };
    if (selectedObjectType === 'item' && 'name' in selectedObject) addItemId(selectedObject.name || selectedObject.id);
    if (selectedObjectType === 'box') items.filter((item) => item.boxId === selectedObject.id).forEach((item) => addItemId(item.name || item.id));
    if (selectedObjectType === 'pallet') items.filter((item) => item.palletId === selectedObject.id || (item.boxId && boxes.some((box) => box.id === item.boxId && box.parentPalletId === selectedObject.id))).forEach((item) => addItemId(item.name || item.id));
    if (selectedObjectType === 'shelf') {
      const shelfPalletIds = new Set(pallets.filter((pallet) => pallet.shelfId === selectedObject.id).map((pallet) => pallet.id));
      const shelfBoxIds = new Set(boxes.filter((box) => box.shelfId === selectedObject.id).map((box) => box.id));
      items
        .filter((item) => item.shelfId === selectedObject.id || (item.palletId && shelfPalletIds.has(item.palletId)) || (item.boxId && shelfBoxIds.has(item.boxId)))
        .forEach((item) => addItemId(item.name || item.id));
    }
    if (selectedObjectType === 'zone' && 'minX' in selectedObject) {
      const inZone = (pos?: [number, number] | null) =>
        !!pos &&
        pos[0] >= selectedObject.minX &&
        pos[0] <= selectedObject.maxX &&
        pos[1] >= selectedObject.minZ &&
        pos[1] <= selectedObject.maxZ;
      const zoneShelfIds = new Set(shelves.filter((shelf) => inZone([shelf.position[0], shelf.position[2]])).map((shelf) => shelf.id));
      const zonePalletIds = new Set(pallets.filter((pallet) => zoneShelfIds.has(pallet.shelfId)).map((pallet) => pallet.id));
      const zoneShelfBoxIds = new Set(boxes.filter((box) => box.shelfId && zoneShelfIds.has(box.shelfId)).map((box) => box.id));
      items
        .filter((item) => {
          const pos = item.groundPosition;
          return (
            item.floorZoneId === selectedObject.id ||
            (!item.floorZoneId &&
              ((!!item.palletId && zonePalletIds.has(item.palletId)) ||
                (!!item.boxId && zoneShelfBoxIds.has(item.boxId)) ||
                (!item.palletId && !item.boxId && inZone(pos))))
          );
        })
        .forEach((item) => addItemId(item.name || item.id));
    }
    return Array.from(ids);
  }, [boxes, items, pallets, selectedObject, selectedObjectType, shelves]);

  useEffect(() => {
    let cancelled = false;
    fetchOneCProducts(oneCIds, token)
      .then((products) => {
        if (!cancelled) setOneCProducts(products);
      })
      .catch(() => {
        if (!cancelled) setOneCProducts({});
      });
    return () => {
      cancelled = true;
    };
  }, [oneCIds, token]);

  useEffect(() => {
    if (!isOpen) return;
    const templates = loadPrintTemplates();
    setPrintTemplates(templates);
    const stored = getSelectedPrintTemplateId();
    setSelectedPrintTemplateIdState(templates.some((template) => template.id === stored) ? stored : templates[0]?.id || '');
  }, [isOpen]);

  const handleClose = () => {
    selectItem(null);
    setCopied(false);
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
    if (selectedPrintTemplate?.id) setSelectedPrintTemplateId(selectedPrintTemplate.id);
    const ok = await printQrSvgDirect(qrContainerRef.current, selectedName || 'QR', qrValue, token, printData || undefined, selectedPrintTemplate);
    if (!ok && printData) await printQrTemplateFallback(qrContainerRef.current, selectedName || 'QR', qrValue, printData, selectedPrintTemplate);
    else if (!ok) printQrSvg(qrContainerRef.current, selectedName || 'QR', qrValue);
  };

  const saveWarehouseStateNow = async () => {
    if (!selectedObject) return;
    const currentId = inputName.trim();
    if (!currentId) {
      toast.error('Введите ID из 1С');
      return;
    }

    setSaving(true);
    try {
      if (token) {
        const s = useWarehouseStore.getState();
        const body = buildWarehouseSnapshotFromState({
          shelves: s.shelves,
          pallets: s.pallets,
          boxes: s.boxes,
          items: s.items,
          layerAddTargetByPallet: s.layerAddTargetByPallet,
          pendingItemDims: s.pendingItemDims,
          floorZones: s.floorZones,
          floorPlan: s.floorPlan,
          rooms: s.rooms,
          activeRoomId: s.activeRoomId,
          activeFloorIndex: s.activeFloorIndex,
          sceneObjects: s.sceneObjects,
          gpsHome: s.gpsHome,
        });
        const res = await fetch('/api/warehouse/state', {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(body),
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
      }
      toast.success('Товар сохранён. Его можно найти по ID из 1С');
      handleClose();
    } catch {
      toast.error('Не удалось сохранить товар');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && handleClose()}>
      <DialogContent className="h-[100dvh] w-screen max-w-none overflow-y-auto overflow-x-hidden rounded-none border-0 bg-[linear-gradient(180deg,#f8fafc_0%,#edf2f8_100%)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))] text-slate-900 shadow-[0_24px_80px_rgba(15,23,42,0.18)] sm:h-auto sm:w-[min(94vw,34rem)] sm:rounded-2xl sm:border sm:border-white/70 sm:bg-white/95 sm:p-5 sm:backdrop-blur-md sm:max-h-[90vh]">
        <DialogHeader className="space-y-2 pr-8">
          <DialogTitle className="flex items-center gap-2 font-['Inter'] text-base font-extrabold tracking-[-0.01em] text-slate-950">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-950 text-white">
              <QrCode className="h-4 w-4" />
            </span>
            {title}
          </DialogTitle>
          <DialogDescription className="font-['Inter'] text-xs leading-relaxed text-slate-500">
            ID из 1С сохраняется в объекте склада. QR открывает мобильную карточку этого объекта.
          </DialogDescription>
        </DialogHeader>

        {selectedObject && (
          <div className="space-y-4 pt-1">
            <div className="space-y-2">
              <Label htmlFor="item-one-c-id" className="font-['Inter'] text-xs font-semibold text-slate-700">
                ID из 1С
              </Label>
              <Input
                id="item-one-c-id"
                value={inputName}
                onChange={(e) => handleNameChange(e.target.value)}
                disabled={selectedObjectType === 'shelfLevel'}
                className="h-11 rounded-xl border-slate-200 bg-white font-mono text-sm shadow-sm"
                placeholder="Например: 00-00012345"
                autoFocus
              />
            </div>

            {selectedObjectType !== 'box' && 'sizeW' in selectedObject && (
              <div className="space-y-2">
                <div className="grid grid-cols-3 gap-2">
                  {[
                    [selectedIsCoil ? 'Диам., мм' : 'Шир., мм', 'sizeW'],
                    [selectedIsCoil ? 'Длина, мм' : 'Глуб., мм', 'sizeD'],
                    [selectedIsCoil ? 'Выс., мм' : 'Выс., мм', 'sizeH'],
                  ].map(([label, key]) => (
                    <div key={key} className="space-y-2">
                      <Label className="font-['Inter'] text-[11px] font-semibold text-slate-600">{label}</Label>
                      <Input
                        type="number"
                        min={50}
                        value={Math.round(Number(selectedObject[key as 'sizeW' | 'sizeD' | 'sizeH']) * 1000)}
                        onChange={(e) =>
                          updateItemFields(selectedObject.id, {
                            [key]: Math.max(50, Number(e.target.value) || 50) / 1000,
                          })
                        }
                        className="h-10 rounded-xl border-slate-200 bg-white font-mono text-xs shadow-sm"
                      />
                    </div>
                  ))}
                </div>
                {selectedObjectType === 'item' && 'weightKg' in selectedObject && (
                  <div className="max-w-[12rem] space-y-2">
                    <Label className="font-['Inter'] text-[11px] font-semibold text-slate-600">Масса, кг</Label>
                    <Input
                      type="number"
                      min={0}
                      step={0.1}
                      value={Number(selectedObject.weightKg) || 0}
                      onChange={(e) =>
                        updateItemFields(selectedObject.id, {
                          weightKg: Math.max(0, Number.parseFloat(e.target.value.replace(',', '.')) || 0),
                        })
                      }
                      className="h-10 rounded-xl border-slate-200 bg-white font-mono text-xs shadow-sm"
                    />
                  </div>
                )}
                {selectedIsCoil && (
                  <p className="rounded-xl bg-slate-50 px-3 py-2 font-['Inter'] text-[11px] leading-relaxed text-slate-500">
                    Штабель: на 2 нижних бублика ставится 1 сверху, на 3 нижних - 2 сверху, дальше по той же схеме.
                  </p>
                )}
              </div>
            )}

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
                {qrValue || 'Введите ID из 1С'}
              </p>
            </div>

            {selectedObjectType !== 'item' && (
              <div className="space-y-3 rounded-2xl border border-white/70 bg-white/85 p-3 shadow-[0_14px_36px_rgba(15,23,42,0.06)] sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-['Inter'] text-xs font-semibold text-slate-700">
                    <PackageOpen className="h-4 w-4 text-sky-700" />
                    Что внутри
                  </div>
                  <span className="rounded-full bg-slate-100 px-2 py-1 font-mono text-[10px] font-semibold text-slate-500">
                    {objectContents.length}
                  </span>
                </div>
                {objectContents.length > 0 ? (
                  <div className="max-h-44 space-y-2 overflow-y-auto pr-1">
                    {objectContents.map((content) => (
                      <div key={`${content.objectType}-${content.id}`} className="flex items-center gap-2 rounded-xl border border-slate-100 bg-slate-50 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-['Inter'] text-xs font-bold text-slate-900">{content.name}</div>
                          <div className="mt-0.5 truncate font-['Inter'] text-[10px] text-slate-500">{content.meta}</div>
                        </div>
                        <Button
                          type="button"
                          variant="outline"
                          size="icon"
                          className="h-9 w-9 shrink-0 rounded-xl border-slate-200 bg-white text-slate-600 shadow-sm hover:text-slate-950"
                          onClick={() => selectItem(content.id, content.objectType, true)}
                          title="Открыть QR-код"
                        >
                          <QrCode className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-4 text-center font-['Inter'] text-xs text-slate-500">
                    Внутри пока ничего нет
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 gap-2 min-[390px]:grid-cols-2">
              <Button
                type="button"
                variant="outline"
                onClick={handleClose}
                className="h-11 w-full rounded-xl border-slate-200 bg-white font-['Inter'] text-xs font-semibold text-slate-700 shadow-sm"
              >
                <X className="mr-1.5 h-4 w-4" />
                Закрыть
              </Button>
              <Button
                type="button"
                onClick={saveWarehouseStateNow}
                disabled={saving}
                className="h-11 w-full rounded-xl bg-slate-950 font-['Inter'] text-xs font-bold text-white shadow-sm hover:bg-slate-800"
              >
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? 'Сохранение...' : 'Сохранить'}
              </Button>
            </div>
            </div>
        )}
      </DialogContent>
    </Dialog>
  );
};
