import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { API_BASE } from '@/shared/lib/config'
import type { ReceiptPreview } from '@/shared/lib/api'
import { ReceiptTicket } from '@/modules/ereceipt/components/ReceiptTicket'

/** SMS havolasi — login talab qilinmaydi. */
export function PublicReceiptPage() {
  const { saleId, token } = useParams<{ saleId: string; token: string }>()
  const [preview, setPreview] = useState<ReceiptPreview | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!saleId || !token) {
      setError('Havola noto‘g‘ri')
      setLoading(false)
      return
    }
    let alive = true
    setLoading(true)
    setError('')
    void fetch(`${API_BASE}/sales/ereceipt/public/${saleId}/${token}`, {
      headers: { Accept: 'application/json' },
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}))
        if (!res.ok) {
          throw new Error(
            typeof data?.detail === 'string' ? data.detail : 'Chek topilmadi',
          )
        }
        return data as ReceiptPreview
      })
      .then((data) => {
        if (alive) setPreview(data)
      })
      .catch((err) => {
        if (alive) setError(err instanceof Error ? err.message : 'Yuklanmadi')
      })
      .finally(() => {
        if (alive) setLoading(false)
      })
    return () => {
      alive = false
    }
  }, [saleId, token])

  return (
    <div className="min-h-dvh bg-slate-100 px-3 py-6">
      <div className="mx-auto w-full max-w-md space-y-3">
        <h1 className="text-center text-lg font-semibold text-slate-900">
          Elektron chek {saleId ? `#${saleId}` : ''}
        </h1>
        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-center text-sm text-rose-700">
            {error}
          </p>
        ) : null}
        <div className="rounded-2xl bg-white p-3 shadow-sm">
          <ReceiptTicket preview={preview} loading={loading} />
        </div>
      </div>
    </div>
  )
}
