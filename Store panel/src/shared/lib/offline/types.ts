import type { SaleCreateInput, StockItem, StoreSession } from '@/shared/lib/api'

export type PendingSaleStatus = 'pending' | 'syncing' | 'failed' | 'synced'

export type PendingSale = {
  id: string
  client_uuid: string
  payload: SaleCreateInput
  /** UI uchun qisqa ko‘rinish */
  preview: {
    total: number
    lines_count: number
    payment_method: string
    note?: string
  }
  status: PendingSaleStatus
  error: string | null
  created_at: string
  synced_sale_id: number | null
  branch_id: number | null
}

export type CachedStock = StockItem & {
  cached_at: string
}

export type OfflineMeta = {
  key: string
  value: unknown
}

export type CachedSessionPayload = {
  session: StoreSession
  cached_at: string
}
