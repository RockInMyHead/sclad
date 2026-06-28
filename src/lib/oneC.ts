export type OneCProduct = {
  id: string;
  name: string;
  description?: string;
  unit?: string;
  weightKg?: number;
};

export async function fetchOneCProducts(ids: string[], token: string | null): Promise<Record<string, OneCProduct>> {
  const uniqueIds = Array.from(new Set(ids.map((id) => id.trim()).filter(Boolean))).slice(0, 80);
  if (!token || uniqueIds.length === 0) return {};
  const response = await fetch(`/api/integrations/1c/products?ids=${encodeURIComponent(uniqueIds.join(','))}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const data = (await response.json().catch(() => ({}))) as { products?: Record<string, OneCProduct> };
  if (!response.ok || !data.products) return {};
  return data.products;
}

export function getOneCDisplayName(products: Record<string, OneCProduct>, id: string, fallback: string) {
  return products[id]?.name || fallback;
}
