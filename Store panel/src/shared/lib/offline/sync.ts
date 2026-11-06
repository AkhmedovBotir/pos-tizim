import { API_BASE, getActiveBranchId, getToken, type Sale, type SaleCreateInput } from '@/shared/lib/api'
import { isBrowserOnline, isOfflineModuleEnabled } from './flags'
import { listPendingSales, markSynced, updatePending } from './queue'

type SyncListener = (info: { pending: number; lastError: string | null }) => void

const listeners = new Set<SyncListener>()
let syncing = false

export function subscribeSync(fn: SyncListener): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

async function emit() {
  const pending = await listPendingSales()
  const failed = pending.find((p) => p.status === 'failed')
  for (const fn of listeners) {
    fn({ pending: pending.length, lastError: failed?.error ?? null })
  }
}

async function postSale(payload: SaleCreateInput): Promise<Sale> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  }
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  const branchId = getActiveBranchId()
  if (branchId) headers['X-Branch-Id'] = String(branchId)

  const response = await fetch(`${API_BASE}/sales/sales`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : `API xato ${response.status}`
    throw new Error(detail)
  }
  return data as Sale
}

export async function syncPendingSales(): Promise<{ ok: number; fail: number }> {
  if (!isOfflineModuleEnabled()) return { ok: 0, fail: 0 }
  if (!isBrowserOnline()) return { ok: 0, fail: 0 }
  if (syncing) return { ok: 0, fail: 0 }
  syncing = true
  let ok = 0
  let fail = 0
  try {
    const list = await listPendingSales()
    for (const row of list) {
      if (row.status === 'syncing') continue
      await updatePending(row.id, { status: 'syncing', error: null })
      try {
        // client_uuid allaqachon payloadda — server idempotent
        const sale = await postSale({
          ...row.payload,
          client_uuid: row.client_uuid || row.payload.client_uuid,
        })
        await markSynced(row.id, sale.id)
        ok += 1
      } catch (err) {
        fail += 1
        await updatePending(row.id, {
          status: 'failed',
          error: err instanceof Error ? err.message : 'Sync xatosi',
        })
      }
    }
  } finally {
    syncing = false
    await emit()
  }
  return { ok, fail }
}

export function startOfflineSyncWatch() {
  if (typeof window === 'undefined') return () => {}
  const onOnline = () => {
    void syncPendingSales()
  }
  window.addEventListener('online', onOnline)
  // bir marta urinish
  void syncPendingSales()
  return () => window.removeEventListener('online', onOnline)
}

export async function refreshPendingCount() {
  await emit()
}
