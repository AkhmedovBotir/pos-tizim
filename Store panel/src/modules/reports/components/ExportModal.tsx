import { useEffect, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Loader2,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { api, type ReportExport, type SaleListParams } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'

function money(n: number | string | null | undefined) {
  const num = Number(n ?? 0)
  return num.toLocaleString('uz-UZ', { maximumFractionDigits: 0 })
}

function formatDate(dtStr: string) {
  try {
    const d = new Date(dtStr)
    return d.toLocaleString('uz-UZ', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return dtStr
  }
}

export function ExportModal({
  open,
  onClose,
  currentFilters,
  filteredCount,
}: {
  open: boolean
  onClose: () => void
  currentFilters: SaleListParams
  filteredCount: number
}) {
  const [exportsList, setExportsList] = useState<ReportExport[]>([])
  const [loading, setLoading] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [downloadingId, setDownloadingId] = useState<string | null>(null)
  const [scope, setScope] = useState<'filtered' | 'all'>('filtered')
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  const loadExports = async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listExports(30)
      setExportsList(data)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eksportlar yuklanmadi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (open) {
      void loadExports()
      setSuccessMsg('')
    }
  }, [open])

  const handleSendExport = async () => {
    setSubmitting(true)
    setError('')
    setSuccessMsg('')
    try {
      const res = await api.createExport({
        scope,
        filters: scope === 'filtered' ? (currentFilters as Record<string, unknown>) : {},
      })
      setSuccessMsg(`"${res.id}" raqamli eksport so'rovi muvaffaqiyatli tayyorlandi!`)
      await loadExports()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Eksport so‘rovida xatolik yuz berdi')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownload = async (item: ReportExport) => {
    setDownloadingId(item.id)
    try {
      await api.downloadExport(item.id, item.file_name || undefined)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklab olishda xatolik')
    } finally {
      setDownloadingId(null)
    }
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm("Rostdan ham ushbu eksport so'rovini o'chirmoqchimisiz?")) return
    try {
      await api.deleteExport(id)
      setExportsList((prev) => prev.filter((x) => x.id !== id))
    } catch (err) {
      setError(err instanceof Error ? err.message : "O'chirishda xatolik")
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Excel eksport so‘rovlari markazi"
      description="Savdolarni to‘liq yoki filtrlar asosida Excel formatida yuklab olish va kelgan javoblarni boshqarish."
    >
      <div className="space-y-5">
        {/* So'rov yuborish bloki */}
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-sm font-semibold text-emerald-950 flex items-center gap-1.5">
              <FileSpreadsheet size={18} className="text-emerald-600" />
              Yangi Excel eksport so‘rovi yuborish
            </span>
          </div>

          <div className="grid gap-2 sm:grid-cols-2 mb-3">
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                scope === 'filtered'
                  ? 'border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-500/20'
                  : 'border-emerald-200/60 bg-emerald-50/40 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name="export_scope"
                checked={scope === 'filtered'}
                onChange={() => setScope('filtered')}
                className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <p className="text-xs font-semibold text-slate-800">Filtrlangan savdolar</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Joriy tanlangan filtrlar bo‘yicha ({filteredCount} ta savdo)
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3 transition ${
                scope === 'all'
                  ? 'border-emerald-500 bg-white shadow-sm ring-1 ring-emerald-500/20'
                  : 'border-emerald-200/60 bg-emerald-50/40 hover:bg-white'
              }`}
            >
              <input
                type="radio"
                name="export_scope"
                checked={scope === 'all'}
                onChange={() => setScope('all')}
                className="mt-0.5 text-emerald-600 focus:ring-emerald-500"
              />
              <div>
                <p className="text-xs font-semibold text-slate-800">Barcha savdolar</p>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Do‘kondagi barcha tarixiy savdolar (to‘liq baza)
                </p>
              </div>
            </label>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-xs text-emerald-800 font-medium">
              Format: <span className="font-semibold">.XLSX</span> (Savdolar + Xulosa jadvali)
            </span>
            <Button
              type="button"
              onClick={() => void handleSendExport()}
              disabled={submitting}
              className="!py-2 !px-4 text-xs font-semibold gap-1.5"
            >
              {submitting ? (
                <>
                  <Loader2 size={14} className="animate-spin" />
                  Eksport so‘rovi yuborilmoqda...
                </>
              ) : (
                <>
                  <FileSpreadsheet size={14} />
                  Eksport so‘rovi yuborish
                </>
              )}
            </Button>
          </div>
        </div>

        {error ? (
          <div className="flex items-center gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-700">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        {successMsg ? (
          <div className="flex items-center gap-2 rounded-xl bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            <CheckCircle2 size={15} className="shrink-0 text-emerald-600" />
            <span>{successMsg}</span>
          </div>
        ) : null}

        {/* Yuborilgan so'rovlar va kelgan javoblar ro'yxati */}
        <div>
          <div className="mb-2.5 flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Yuborilgan so‘rovlar va javoblar tarixi ({exportsList.length})
            </h4>
            <button
              type="button"
              onClick={() => void loadExports()}
              disabled={loading}
              className="inline-flex items-center gap-1 text-xs text-slate-500 hover:text-emerald-700 transition"
              title="Yangilash"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              <span>Yangilash</span>
            </button>
          </div>

          {loading && exportsList.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 flex flex-col items-center gap-2">
              <Loader2 size={20} className="animate-spin text-emerald-600" />
              <span>So‘rovlar tarixi yuklanmoqda...</span>
            </div>
          ) : exportsList.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-400">
              Hozircha hech qanday eksport so‘rovi yuborilmagan.
            </div>
          ) : (
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {exportsList.map((item) => {
                const isReady = item.status === 'completed'
                const isFailed = item.status === 'failed'
                const isDownloading = downloadingId === item.id

                return (
                  <div
                    key={item.id}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-xs hover:border-slate-300 transition"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-bold text-slate-800">
                          {item.id}
                        </span>
                        {isReady ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 border border-emerald-200/60">
                            <CheckCircle2 size={11} /> Tayyor
                          </span>
                        ) : isFailed ? (
                          <span className="inline-flex items-center gap-1 rounded-md bg-rose-50 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                            <AlertCircle size={11} /> Xatolik
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                            <Clock size={11} className="animate-spin" /> Tayyorlanmoqda...
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400">
                          {formatDate(item.created_at)}
                        </span>
                      </div>

                      <p className="mt-1 text-xs text-slate-600 font-medium truncate">
                        {item.filters_summary || 'Barcha savdolar'}
                      </p>

                      <div className="mt-1 flex items-center gap-3 text-[11px] text-slate-500">
                        <span>
                          Qatorlar: <strong className="text-slate-700">{item.total_rows} ta</strong>
                        </span>
                        <span>
                          Summa:{' '}
                          <strong className="text-emerald-700">
                            {money(item.total_amount)} so‘m
                          </strong>
                        </span>
                        {item.file_name ? (
                          <span className="hidden md:inline font-mono text-[10px] text-slate-400 truncate max-w-[12rem]">
                            {item.file_name}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 self-end sm:self-center shrink-0">
                      {isReady ? (
                        <Button
                          type="button"
                          variant="primary"
                          onClick={() => void handleDownload(item)}
                          disabled={isDownloading}
                          className="!py-1.5 !px-3 !text-xs gap-1.5 shadow-xs"
                        >
                          {isDownloading ? (
                            <Loader2 size={13} className="animate-spin" />
                          ) : (
                            <Download size={13} />
                          )}
                          <span>Yuklab olish</span>
                        </Button>
                      ) : null}

                      <button
                        type="button"
                        onClick={() => void handleDelete(item.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        title="O‘chirish"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-100">
          <Button variant="secondary" onClick={onClose}>
            Yopish
          </Button>
        </div>
      </div>
    </Modal>
  )
}

