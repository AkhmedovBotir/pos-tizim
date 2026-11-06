import type { Sale, SaleCreateInput } from '@/shared/lib/api'
import { getActiveBranchId } from '@/shared/lib/api'
import { idbDelete, idbGet, idbGetAll, idbSet } from './db'
import type { PendingSale, PendingSaleStatus } from './types'

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `off-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

export async function enqueueSale(
  payload: SaleCreateInput,
  preview: { total: number; lines_count: number; payment_method: string },
): Promise<PendingSale> {
  const client_uuid = payload.client_uuid || uuid()
  const row: PendingSale = {
    id: client_uuid,
    client_uuid,
    payload: { ...payload, client_uuid },
    preview,
    status: 'pending',
    error: null,
    created_at: new Date().toISOString(),
    synced_sale_id: null,
    branch_id: getActiveBranchId(),
  }
  await idbSet('pending_sales', row)
  return row
}

export async function listPendingSales(): Promise<PendingSale[]> {
  const all = await idbGetAll<PendingSale>('pending_sales')
  return all
    .filter((x) => x.status !== 'synced')
    .sort((a, b) => a.created_at.localeCompare(b.created_at))
}

export async function countPendingSales(): Promise<number> {
  const list = await listPendingSales()
  return list.length
}

export async function updatePending(
  id: string,
  patch: Partial<Pick<PendingSale, 'status' | 'error' | 'synced_sale_id'>>,
): Promise<void> {
  const row = await idbGet<PendingSale>('pending_sales', id)
  if (!row) return
  await idbSet('pending_sales', { ...row, ...patch })
}

export async function removePending(id: string): Promise<void> {
  await idbDelete('pending_sales', id)
}

export async function markSynced(id: string, saleId: number): Promise<void> {
  await updatePending(id, { status: 'synced', synced_sale_id: saleId, error: null })
  // saqlab qo‘yamiz, keyin tozalash mumkin — darhol o‘chiramiz
  await removePending(id)
}

export function pendingToLocalSale(row: PendingSale): Sale {
  const total = row.preview.total
  return {
    id: -Math.abs(hashId(row.id)),
    tenant_id: 0,
    shift_id: 0,
    sold_by_actor: 'offline',
    sold_by_id: null,
    sold_by_name: 'Oflayn',
    subtotal: total,
    discount: row.payload.discount ?? 0,
    total,
    payment_method: row.payload.payment_method,
    cash_amount: row.payload.cash_amount ?? 0,
    card_amount: row.payload.card_amount ?? 0,
    change_amount: 0,
    credit_amount: 0,
    customer_id: row.payload.customer_id ?? null,
    customer_name: null,
    note: `Oflayn navbat · ${row.client_uuid.slice(0, 8)}`,
    status: 'offline_pending',
    created_at: row.created_at,
    lines: row.payload.lines.map((l, i) => ({
      id: -(i + 1),
      stock_item_id: l.stock_item_id,
      product_id: 0,
      product_name: `Mahsulot #${l.stock_item_id}`,
      product_barcode: null,
      mxik_code: null,
      qty: l.qty,
      unit_price: 0,
      line_total: 0,
    })),
  }
}

function hashId(s: string): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h) || 1
}

export type { PendingSaleStatus }
