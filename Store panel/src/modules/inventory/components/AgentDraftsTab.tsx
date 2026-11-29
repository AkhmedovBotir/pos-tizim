import { useEffect, useEffectEvent, useState } from 'react'
import { Bot, Eye, Keyboard, Mic, RefreshCw } from 'lucide-react'
import { api, type AgentDraft } from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Pagination } from '@/shared/ui/Pagination'
import { AgentDraftModal } from './AgentDraftModal'

const STATUS_FILTERS = [
  { val: 'pending', label: 'Kutilmoqda' },
  { val: 'approved', label: 'Qabul' },
  { val: 'rejected', label: 'Bekor' },
  { val: '', label: 'Barchasi' },
] as const

function statusLabel(status: string) {
  if (status === 'pending') return 'Kutilmoqda'
  if (status === 'approved') return 'Qabul qilingan'
  if (status === 'rejected') return 'Bekor qilingan'
  return status
}

function statusClass(status: string) {
  if (status === 'pending') {
    return 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/50 dark:text-amber-200 dark:ring-amber-800'
  }
  if (status === 'approved') {
    return 'bg-emerald-50 text-emerald-800 ring-1 ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-200 dark:ring-emerald-800'
  }
  return 'bg-slate-100 text-slate-600 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700'
}

function formatWhen(iso: string) {
  try {
    return new Date(iso).toLocaleString('uz-UZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    })
  } catch {
    return iso
  }
}

function money(v: string | number | null | undefined) {
  const n = Number(v ?? 0)
  if (!Number.isFinite(n) || n <= 0) return null
  return new Intl.NumberFormat('uz-UZ').format(n)
}

function linePreview(d: AgentDraft) {
  const lines = d.lines || []
  if (!lines.length) return { title: 'Mahsulot yo‘q', meta: '' }
  const first = lines[0]?.product_name?.trim() || 'Mahsulot'
  const extra = lines.length > 1 ? ` +${lines.length - 1}` : ''
  const qtySum = lines.reduce((s, ln) => s + (Number(ln.qty) || 0), 0)
  const buySum = lines.reduce((s, ln) => {
    const q = Number(ln.qty) || 0
    const p = Number(ln.buy_price) || 0
    return s + q * p
  }, 0)
  const buyTxt = money(buySum)
  const meta = [
    `${lines.length} qator`,
    qtySum > 0 ? `jami ${qtySum} dona` : null,
    buyTxt ? `≈ ${buyTxt} so‘m` : null,
  ]
    .filter(Boolean)
    .join(' · ')
  return { title: `${first}${extra}`, meta }
}

export function AgentDraftsTab() {
  const [items, setItems] = useState<AgentDraft[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(25)
  const [pages, setPages] = useState(1)
  const [total, setTotal] = useState(0)
  const [status, setStatus] = useState('pending')
  const [active, setActive] = useState<AgentDraft | null>(null)

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const data = await api.listAgentDrafts({
        page,
        page_size: pageSize,
        status: status || 'all',
      })
      setItems(data.items)
      setTotal(data.total)
      setPages(data.pages)
      setPage(data.page)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [page, pageSize, status])

  return (
    <>
      <Box
        title="Bot kirimlari"
        actions={
          <div className="flex items-center gap-2">
            <Button
              type="button"
              variant="secondary"
              className="!px-2.5 !py-1.5 text-xs"
              disabled={loading}
              onClick={() => void load()}
            >
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
              Yangilash
            </Button>
            <Bot size={18} className="text-teal-600 dark:text-teal-400" />
          </div>
        }
      >
        <p className="mb-3 text-sm text-slate-500 dark:text-slate-400">
          Telegram Agent botdan kelgan kirimlar. Kutilayotganlarni ko‘rib chiqing, bog‘lang va
          qabul qiling.
        </p>

        <div className="mb-4 flex flex-wrap gap-2">
          {STATUS_FILTERS.map(({ val, label }) => (
            <button
              key={val || 'all'}
              type="button"
              onClick={() => {
                setStatus(val)
                setPage(1)
              }}
              className={`rounded-full px-3 py-1.5 text-xs font-semibold transition ${
                status === val
                  ? 'bg-teal-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
              }`}
            >
              {label}
              {status === val && total > 0 ? (
                <span className="ml-1.5 rounded-full bg-white/20 px-1.5 py-0.5 text-[10px]">
                  {total}
                </span>
              ) : null}
            </button>
          ))}
        </div>

        {loading ? <p className="text-sm text-slate-500">Yuklanmoqda…</p> : null}
        {error ? <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p> : null}

        {!loading && !error ? (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-700">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500 dark:bg-slate-800/80 dark:text-slate-400">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Vaqt</th>
                    <th className="px-3 py-2.5">Mahsulot</th>
                    <th className="px-3 py-2.5">Telegram</th>
                    <th className="px-3 py-2.5">Rejim</th>
                    <th className="px-3 py-2.5">Holat</th>
                    <th className="px-3 py-2.5 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white dark:divide-slate-800 dark:bg-slate-900">
                  {items.map((d) => {
                    const preview = linePreview(d)
                    const isVoice = (d.input_mode || '').toLowerCase() === 'voice'
                    return (
                      <tr
                        key={d.id}
                        className="cursor-pointer hover:bg-teal-50/40 dark:hover:bg-teal-950/20"
                        onClick={() => setActive(d)}
                      >
                        <td className="px-3 py-3 font-semibold text-slate-800 dark:text-slate-100">
                          {d.id}
                        </td>
                        <td className="whitespace-nowrap px-3 py-3 text-slate-600 dark:text-slate-300">
                          {formatWhen(d.created_at)}
                        </td>
                        <td className="max-w-[220px] px-3 py-3">
                          <p className="truncate font-medium text-slate-900 dark:text-slate-100">
                            {preview.title}
                          </p>
                          <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {preview.meta}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-slate-700 dark:text-slate-200">
                          {d.telegram_username ? `@${d.telegram_username}` : '—'}
                        </td>
                        <td className="px-3 py-3">
                          <span className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            {isVoice ? <Mic size={12} /> : <Keyboard size={12} />}
                            {isVoice ? 'Ovoz' : 'Matn'}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusClass(d.status)}`}
                          >
                            {statusLabel(d.status)}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-right">
                          <Button
                            variant="secondary"
                            className="!px-2.5 !py-1 text-xs"
                            onClick={(e) => {
                              e.stopPropagation()
                              setActive(d)
                            }}
                          >
                            <Eye size={14} />
                            Ko‘rish
                          </Button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {items.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/80 px-4 py-10 text-center dark:border-slate-700 dark:bg-slate-800/40">
                <Bot className="mx-auto mb-2 text-slate-400" size={28} />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Hozircha bot kirimi yo‘q
                </p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Agent bot orqali kirim yuborilganda shu yerda paydo bo‘ladi.
                </p>
              </div>
            ) : null}

            <Pagination
              page={page}
              pages={pages}
              total={total}
              pageSize={pageSize}
              disabled={loading}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size)
                setPage(1)
              }}
            />
          </div>
        ) : null}
      </Box>

      <AgentDraftModal
        draft={active}
        open={Boolean(active)}
        onClose={() => setActive(null)}
        onChanged={() => void load()}
      />
    </>
  )
}
