import { useEffect, useEffectEvent, useState } from 'react'
import { Bot, Eye } from 'lucide-react'
import { api, type AgentDraft } from '@/shared/lib/api'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Pagination } from '@/shared/ui/Pagination'
import { AgentDraftModal } from './AgentDraftModal'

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
      <Box title="Bot kirimlari" actions={<Bot size={18} className="text-teal-600" />}>
        <div className="mb-4 flex flex-wrap gap-2">
          {(
            [
              ['pending', 'Kutilmoqda'],
              ['approved', 'Qabul'],
              ['rejected', 'Bekor'],
              ['', 'Barchasi'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val || 'all'}
              type="button"
              onClick={() => {
                setStatus(val)
                setPage(1)
              }}
              className={`rounded-full px-3 py-1 text-xs font-medium ${
                status === val
                  ? 'bg-teal-600 text-white'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {loading ? <p className="text-sm text-slate-500">Yuklanmoqda…</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error ? (
          <div className="space-y-3">
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-3 py-2.5">#</th>
                    <th className="px-3 py-2.5">Vaqt</th>
                    <th className="px-3 py-2.5">Telegram</th>
                    <th className="px-3 py-2.5">Rejim</th>
                    <th className="px-3 py-2.5">Qatorlar</th>
                    <th className="px-3 py-2.5">Holat</th>
                    <th className="px-3 py-2.5 text-right">Amal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {items.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50/80">
                      <td className="px-3 py-2.5 font-medium text-slate-800">{d.id}</td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {new Date(d.created_at).toLocaleString('uz-UZ')}
                      </td>
                      <td className="px-3 py-2.5 text-slate-700">
                        @{d.telegram_username || '—'}
                      </td>
                      <td className="px-3 py-2.5">{d.input_mode}</td>
                      <td className="px-3 py-2.5">{d.lines?.length || 0}</td>
                      <td className="px-3 py-2.5">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            d.status === 'pending'
                              ? 'bg-amber-50 text-amber-700'
                              : d.status === 'approved'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <Button
                          variant="secondary"
                          className="!px-2.5 !py-1 text-xs"
                          onClick={() => setActive(d)}
                        >
                          <Eye size={14} />
                          Ko‘rish
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {items.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Hozircha bot kirimi yo‘q.
              </p>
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
