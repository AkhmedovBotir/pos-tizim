import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useSearchParams } from 'react-router-dom'
import { RotateCcw } from 'lucide-react'
import {
  api,
  type PaymentMethod,
  type ReturnReason,
  type Sale,
  type SaleReturn,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ExcelExportButton } from '@/shared/ui/ExcelExportButton'
import { Input } from '@/shared/ui/Input'
import { Modal } from '@/shared/ui/Modal'
import { SalesHistorySection } from '@/modules/sales/components/SalesHistorySection'

const MODULE_ID = '17'

const REASON_OPTIONS: { value: ReturnReason; label: string }[] = [
  { value: 'defective', label: 'Nuqsonli' },
  { value: 'wrong', label: 'Noto‘g‘ri mahsulot' },
  { value: 'warranty', label: 'Kafolat' },
  { value: 'other', label: 'Boshqa' },
]

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

function num(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  return Number.isNaN(n) ? 0 : n
}

export function ReturnsPage() {
  const { t } = useTranslation('pages')
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const [searchParams, setSearchParams] = useSearchParams()

  const [historyKey, setHistoryKey] = useState(0)
  const [selected, setSelected] = useState<Sale | null>(null)
  const [returnQtys, setReturnQtys] = useState<Record<number, string>>({})
  const [reasonType, setReasonType] = useState<ReturnReason>('other')
  const [refundMethod, setRefundMethod] = useState<PaymentMethod>('cash')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState('')
  const [error, setError] = useState('')
  const [lastReturn, setLastReturn] = useState<SaleReturn | null>(null)
  const [recentReturns, setRecentReturns] = useState<SaleReturn[]>([])

  const loadReturns = useEffectEvent(async () => {
    try {
      setRecentReturns(await api.listReturns({ limit: 15 }))
    } catch {
      /* ignore sidebar list errors */
    }
  })

  useEffect(() => {
    if (!allowed) return
    void loadReturns()
  }, [allowed, historyKey])

  const openSale = useEffectEvent(async (saleId: number) => {
    setFormError('')
    setLastReturn(null)
    setError('')
    try {
      const sale = await api.getSale(saleId)
      setSelected(sale)
      const qtys: Record<number, string> = {}
      for (const line of sale.lines) {
        const ret = num(line.qty_returnable)
        qtys[line.id] = ret > 0 ? String(ret) : '0'
      }
      setReturnQtys(qtys)
      setReasonType('other')
      setRefundMethod('cash')
      setNote('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Savdo ochilmadi')
    }
  })

  useEffect(() => {
    if (!allowed) return
    const raw = searchParams.get('sale')
    if (!raw) return
    const id = Number(raw)
    if (!Number.isFinite(id) || id <= 0) return
    void openSale(id)
    setSearchParams({}, { replace: true })
  }, [allowed, searchParams, setSearchParams])

  const refundPreview = useMemo(() => {
    if (!selected) return 0
    return selected.lines.reduce((sum, line) => {
      const qty = Math.min(num(returnQtys[line.id]), num(line.qty_returnable))
      if (qty <= 0) return sum
      return sum + qty * num(line.unit_price)
    }, 0)
  }, [selected, returnQtys])

  const submitReturn = async () => {
    if (!selected) return
    const lines = selected.lines
      .map((line) => ({
        sale_line_id: line.id,
        qty: Math.min(num(returnQtys[line.id]), num(line.qty_returnable)),
      }))
      .filter((l) => l.qty > 0)

    if (lines.length === 0) {
      setFormError('Qaytariladigan miqdor tanlang')
      return
    }

    setSaving(true)
    setFormError('')
    try {
      const created = await api.createReturn({
        sale_id: selected.id,
        lines,
        reason_type: reasonType,
        refund_method: refundMethod,
        note: note.trim() || null,
      })
      setLastReturn(created)
      setSelected(null)
      setHistoryKey((k) => k + 1)
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Qaytarish xatosi')
    } finally {
      setSaving(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title={t('returns.title', { defaultValue: 'Kafolat va qaytarishlar' })}
      description={t('returns.description', {
        defaultValue: 'Savdodan vozvrat — omborga qaytarish va pulni qaytarish.',
      })}
      actions={
        <ExcelExportButton
          scope="returns"
          filters={{}}
          label="Excel eksport"
          readyLabel="Excelni yuklab olish"
        />
      }
    >
      {error ? (
        <p className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : null}
      {lastReturn ? (
        <p className="mb-4 rounded-xl bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
          Qaytarish #{lastReturn.id} saqlandi — {money(num(lastReturn.refund_amount))} so‘m
          (savdo #{lastReturn.sale_id})
        </p>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <SalesHistorySection
            refreshKey={historyKey}
            canReturn
            canCancel={hasModule('14')}
            onReturnClick={(saleId) => void openSale(saleId)}
          />
        </div>

        <Box title="So‘nggi qaytarishlar" actions={<RotateCcw size={18} className="text-emerald-600" />}>
          {recentReturns.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">Hali qaytarish yo‘q</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm">
              {recentReturns.map((r) => (
                <li key={r.id} className="space-y-1 py-2.5">
                  <div className="flex justify-between gap-2">
                    <span className="font-medium text-slate-800">#{r.id}</span>
                    <span className="font-semibold text-rose-700">
                      −{money(num(r.refund_amount))}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Savdo #{r.sale_id} · {r.created_by_name} ·{' '}
                    {new Date(r.created_at).toLocaleString('uz-UZ')}
                  </p>
                  <p className="text-xs text-slate-600">
                    {REASON_OPTIONS.find((o) => o.value === r.reason_type)?.label ?? r.reason_type}
                    {' · '}
                    {r.refund_method}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Box>
      </div>

      <Modal
        open={Boolean(selected)}
        onClose={() => !saving && setSelected(null)}
        title={selected ? `Qaytarish — chek #${selected.id}` : 'Qaytarish'}
        size="lg"
      >
        {selected ? (
          <div className="space-y-4">
            <p className="text-sm text-slate-600">
              {selected.sold_by_name} · {new Date(selected.created_at).toLocaleString('uz-UZ')} ·{' '}
              jami {money(num(selected.total))} so‘m
            </p>

            <ul className="max-h-64 space-y-2 overflow-y-auto">
              {selected.lines.map((line) => {
                const returnable = num(line.qty_returnable)
                const disabled = returnable <= 0
                return (
                  <li
                    key={line.id}
                    className={`rounded-xl border px-3 py-2 ${
                      disabled ? 'border-slate-100 bg-slate-50 opacity-60' : 'border-slate-200'
                    }`}
                  >
                    <div className="mb-1 flex justify-between gap-2 text-sm">
                      <span className="font-medium text-slate-800">{line.product_name}</span>
                      <span className="text-slate-600">{money(num(line.unit_price))}</span>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                      <span>
                        Sotilgan: {num(line.qty)} · Qaytarilgan: {num(line.qty_returned)} · Qolgan:{' '}
                        {returnable}
                      </span>
                      <label className="flex items-center gap-1.5 text-slate-700">
                        Miqdor
                        <input
                          type="number"
                          min={0}
                          max={returnable}
                          step={1}
                          disabled={disabled || saving}
                          value={returnQtys[line.id] ?? '0'}
                          onChange={(e) =>
                            setReturnQtys((prev) => ({ ...prev, [line.id]: e.target.value }))
                          }
                          className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-sm"
                        />
                      </label>
                    </div>
                  </li>
                )
              })}
            </ul>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">Sabab</span>
                <select
                  value={reasonType}
                  onChange={(e) => setReasonType(e.target.value as ReturnReason)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  {REASON_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">To‘lov qaytarish</span>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value as PaymentMethod)}
                  className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-emerald-500"
                >
                  <option value="cash">Naqd</option>
                  <option value="card">Karta</option>
                  <option value="mixed">Aralash</option>
                </select>
              </label>
            </div>

            <Input
              label="Izoh"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Ixtiyoriy"
            />

            <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2.5 text-sm">
              <span className="text-slate-600">Qaytariladigan summa</span>
              <span className="text-base font-semibold text-rose-700">
                {money(refundPreview)} so‘m
              </span>
            </div>

            {formError ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{formError}</p>
            ) : null}

            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" disabled={saving} onClick={() => setSelected(null)}>
                Bekor
              </Button>
              <Button
                type="button"
                disabled={saving || refundPreview <= 0}
                onClick={() => void submitReturn()}
              >
                {saving ? 'Saqlanmoqda...' : 'Qaytarishni tasdiqlash'}
              </Button>
            </div>
          </div>
        ) : null}
      </Modal>
    </PageShell>
  )
}
