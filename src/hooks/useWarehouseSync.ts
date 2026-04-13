import { useEffect, useRef } from 'react';
import {
  useWarehouseStore,
  buildWarehouseSnapshotFromState,
  type WarehouseSnapshot,
} from '@/store/warehouseStore';

const DEBOUNCE_MS = 750;

function putWarehouseState(token: string) {
  const s = useWarehouseStore.getState();
  const body = buildWarehouseSnapshotFromState({
    shelves: s.shelves,
    pallets: s.pallets,
    items: s.items,
    layerAddTargetByPallet: s.layerAddTargetByPallet,
    pendingItemDims: s.pendingItemDims,
    floorZones: s.floorZones,
    gpsHome: s.gpsHome,
  });
  return fetch('/api/warehouse/state', {
    method: 'PUT',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

/**
 * Загрузка склада с сервера при наличии token и автосохранение (debounce).
 * Если пользователь успел изменить склад до ответа GET (например удалить стеллаж),
 * снимок с сервера не применяется — иначе ответ перезаписал бы локальные правки.
 */
export function useWarehouseSync(token: string | null) {
  const hydrated = useRef(false);
  const userEditedWhileLoading = useRef(false);
  const isApplyingSnapshot = useRef(false);

  useEffect(() => {
    hydrated.current = false;
    userEditedWhileLoading.current = false;
    isApplyingSnapshot.current = false;
    if (!token) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/warehouse/state', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = (await res.json()) as WarehouseSnapshot;
        if (cancelled) return;

        if (userEditedWhileLoading.current) {
          hydrated.current = true;
          void putWarehouseState(token).catch((err) =>
            console.error('Склад: не удалось сохранить после локальных правок до загрузки', err),
          );
          return;
        }

        isApplyingSnapshot.current = true;
        try {
          useWarehouseStore.getState().applyServerSnapshot({
            shelves: data.shelves ?? [],
            pallets: data.pallets ?? [],
            items: data.items ?? [],
            layerAddTargetByPallet: data.layerAddTargetByPallet ?? {},
            nextId: data.nextId ?? 1,
            pendingItemDims: data.pendingItemDims ?? null,
            floorZones: data.floorZones,
            gpsHome: data.gpsHome,
          });
        } finally {
          isApplyingSnapshot.current = false;
        }
      } catch (e) {
        console.error('Склад: не удалось загрузить', e);
      } finally {
        if (!cancelled) hydrated.current = true;
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  /** Любое изменение стора до гидрации — не затирать ответом GET. */
  useEffect(() => {
    if (!token) return;
    const unsub = useWarehouseStore.subscribe(() => {
      if (hydrated.current || isApplyingSnapshot.current) return;
      userEditedWhileLoading.current = true;
    });
    return unsub;
  }, [token]);

  useEffect(() => {
    if (!token) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const save = () => {
      if (!hydrated.current) return;
      void putWarehouseState(token).catch((err) => console.error('Склад: не удалось сохранить', err));
    };

    const unsub = useWarehouseStore.subscribe(() => {
      if (!hydrated.current) return;
      if (timer) clearTimeout(timer);
      timer = setTimeout(save, DEBOUNCE_MS);
    });

    return () => {
      unsub();
      if (timer) clearTimeout(timer);
    };
  }, [token]);
}
