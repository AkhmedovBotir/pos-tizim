import type { Shift, StockItem, StoreSession } from '@/shared/lib/api'
import { idbGet, idbGetAll, idbSet } from './db'
import type { CachedSessionPayload, CachedStock } from './types'

const SESSION_KEY = 'session'
const SHIFT_KEY = 'current_shift'

export async function cacheSession(session: StoreSession): Promise<void> {
  const payload: CachedSessionPayload = {
    session,
    cached_at: new Date().toISOString(),
  }
  await idbSet('meta', { key: SESSION_KEY, value: payload })
}

export async function loadCachedSession(): Promise<StoreSession | null> {
  const row = await idbGet<{ key: string; value: CachedSessionPayload }>('meta', SESSION_KEY)
  return row?.value?.session ?? null
}

export async function cacheCurrentShift(shift: Shift | null): Promise<void> {
  await idbSet('meta', {
    key: SHIFT_KEY,
    value: { shift, cached_at: new Date().toISOString() },
  })
}

export async function loadCachedCurrentShift(): Promise<Shift | null> {
  const row = await idbGet<{ key: string; value: { shift: Shift | null } }>('meta', SHIFT_KEY)
  return row?.value?.shift ?? null
}

export async function cacheStockItems(items: StockItem[]): Promise<void> {
  const now = new Date().toISOString()
  for (const item of items) {
    const row: CachedStock = { ...item, cached_at: now }
    await idbSet('stock_cache', row)
  }
}

export async function cacheStockItem(item: StockItem): Promise<void> {
  await cacheStockItems([item])
}

export async function lookupCachedStock(params: {
  barcode?: string
  q?: string
}): Promise<StockItem | null> {
  const all = await idbGetAll<CachedStock>('stock_cache')
  const barcode = params.barcode?.trim()
  if (barcode) {
    const hit = all.find(
      (x) => (x.product_barcode || '').toLowerCase() === barcode.toLowerCase(),
    )
    return hit ?? null
  }
  const q = params.q?.trim().toLowerCase()
  if (!q) return null
  const hit = all.find(
    (x) =>
      x.product_name.toLowerCase().includes(q) ||
      (x.product_barcode || '').toLowerCase().includes(q) ||
      String(x.product_id).includes(q),
  )
  return hit ?? null
}

export async function listCachedStock(): Promise<CachedStock[]> {
  return idbGetAll<CachedStock>('stock_cache')
}

export async function searchCachedStock(q: string, limit = 20): Promise<StockItem[]> {
  const needle = q.trim().toLowerCase()
  if (!needle) return []
  const all = await listCachedStock()
  return all
    .filter(
      (x) =>
        x.is_active !== false &&
        Number(x.qty) > 0 &&
        (x.product_name.toLowerCase().includes(needle) ||
          (x.product_barcode || '').toLowerCase().includes(needle) ||
          String(x.product_id).includes(needle)),
    )
    .slice(0, limit)
}
