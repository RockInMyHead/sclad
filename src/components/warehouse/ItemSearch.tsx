import { useEffect, useState, useRef } from 'react';
import { useAuthStore } from '@/store/authStore';
import { useWarehouseStore } from '@/store/warehouseStore';
import { Input } from '@/components/ui/input';
import { Search, MapPin } from 'lucide-react';
import { toast } from 'sonner';

export interface ItemSearchHit {
  itemId: string;
  itemName: string;
  itemDescription: string;
  layer: number;
  positionInLayer: number;
  palletId: string;
  palletName: string;
  shelfLevel: number;
  palletSlot: number;
  shelfId: string;
  shelfName: string;
}

export const ItemSearch = () => {
  const token = useAuthStore((s) => s.token);
  const selectShelf = useWarehouseStore((s) => s.selectShelf);
  const selectItem = useWarehouseStore((s) => s.selectItem);
  const setTool = useWarehouseStore((s) => s.setTool);

  const [q, setQ] = useState('');
  const [results, setResults] = useState<ItemSearchHit[]>([]);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setResults([]);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  useEffect(() => {
    if (!token || q.trim().length < 1) {
      setResults([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const t = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(
            `/api/warehouse/items/search?q=${encodeURIComponent(q.trim())}`,
            { headers: { Authorization: `Bearer ${token}` } },
          );
          if (!res.ok) throw new Error('search');
          const data = (await res.json()) as { results?: ItemSearchHit[] };
          setResults(data.results ?? []);
        } catch {
          setResults([]);
          toast.error('Поиск недоступен');
        } finally {
          setLoading(false);
        }
      })();
    }, 280);

    return () => clearTimeout(t);
  }, [q, token]);

  const onPick = (hit: ItemSearchHit) => {
    setTool('select');
    selectShelf(hit.shelfId);
    selectItem(hit.itemId);
    setQ('');
    setResults([]);
    toast.success(
      `${hit.itemName}: ${hit.shelfName}, ${hit.palletName}, ярус ${hit.shelfLevel + 1}, слот ${hit.palletSlot + 1}, слой ${hit.layer + 1}`,
    );
  };

  return (
    <div ref={wrapRef} className="relative">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#66473B]" />
        <Input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Поиск товара (название, id, описание)…"
          className="h-9 border-[#66473B] bg-[#181818] pl-8 font-mono text-xs text-[#EBDCC4] placeholder:text-[#66473B] focus-visible:ring-[#DC9F85]"
          disabled={!token}
        />
      </div>
      {loading && q.trim().length > 0 && (
        <p className="mt-1 font-mono text-[10px] text-[#B6A596]">Поиск…</p>
      )}
      {results.length > 0 && (
        <div className="absolute left-0 right-0 top-full z-20 mt-1 max-h-56 overflow-y-auto rounded-[4px] border border-[#66473B] bg-[#181818] shadow-none">
          {results.map((hit) => (
            <button
              key={hit.itemId}
              type="button"
              onClick={() => onPick(hit)}
              className="w-full border-b border-[#35211A] px-2.5 py-2 text-left text-xs text-[#EBDCC4] transition-colors last:border-0 hover:bg-[#35211A]"
            >
              <div className="truncate font-medium">{hit.itemName}</div>
              <div className="mt-0.5 flex items-start gap-1 font-mono text-[10px] leading-snug text-[#B6A596]">
                <MapPin className="w-3 h-3 shrink-0 mt-0.5" />
                <span>
                  {hit.shelfName} · {hit.palletName}
                  <br />
                  Ярус стеллажа {hit.shelfLevel + 1}, поз. в ряду {hit.palletSlot + 1} · слой коробок{' '}
                  {hit.layer + 1}
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
