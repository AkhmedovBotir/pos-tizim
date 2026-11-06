import { useEffect, useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Clock3, Lock, Unlock } from 'lucide-react'
import { api, type Shift } from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { ShiftOpenModal } from '@/modules/shifts/components/ShiftOpenModal'
import { ShiftCloseModal } from '@/modules/shifts/components/ShiftCloseModal'

const MODULE_ID = '05'

function money(value: string | number | null | undefined) {
  const n = Number(value ?? 0)
  if (Number.isNaN(n)) return '0'
  return n.toLocaleString('uz-UZ')
}

function formatDt(value: string | null | undefined) {
  if (!value) return '—'
  try {
    return new Date(value).toLocaleString('uz-UZ')
  } catch {
    return value
  }
}

export function ShiftsPage() {
  const { hasModule } = useAuth()
  const [current, setCurrent] = useState<Shift | null>(null)
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [openModal, setOpenModal] = useState(false)
  const [closeModal, setCloseModal] = useState(false)

  const allowed = hasModule(MODULE_ID)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      const [cur, list] = await Promise.all([api.currentShift(), api.listShifts()])
      setCurrent(cur)
      setShifts(list)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (!allowed) return
    void load()
  }, [allowed])

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title="Smena boshqaruvi"
      description="Kassani ochish / yopish. Bir vaqtda bitta ochiq smena."
      actions={
        current ? (
          <Button variant="danger" onClick={() => setCloseModal(true)}>
            <Lock size={16} />
            Smena yopish
          </Button>
        ) : (
          <Button onClick={() => setOpenModal(true)}>
            <Unlock size={16} />
            Smena ochish
          </Button>
        )
      }
    >
      <Box title="Hozirgi smena" actions={<Clock3 size={18} className="text-emerald-600" />}>
        {loading ? <p className="text-sm text-slate-500">Yuklanmoqda...</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error && !current ? (
          <p className="text-sm text-slate-500">
            Ochiq smena yo‘q. Savdo qilishdan oldin smena oching.
          </p>
        ) : null}

        {!loading && current ? (
          <dl className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-slate-500">Holat</dt>
              <dd>
                <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-medium text-emerald-700">
                  Ochiq
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-slate-500">Ochgan</dt>
              <dd className="font-medium text-slate-900">{current.opened_by_name}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Ochilgan vaqt</dt>
              <dd className="text-slate-800">{formatDt(current.opened_at)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Boshlang‘ich naqd</dt>
              <dd className="font-medium text-slate-900">{money(current.opening_cash)} so‘m</dd>
            </div>
            {current.note ? (
              <div className="sm:col-span-2">
                <dt className="text-slate-500">Izoh</dt>
                <dd className="text-slate-700">{current.note}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}
      </Box>

      <Box title="Smenalar tarixi">
        {!loading && !error ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="px-2 py-3 font-medium">#</th>
                  <th className="px-2 py-3 font-medium">Ochgan</th>
                  <th className="px-2 py-3 font-medium">Ochilgan</th>
                  <th className="px-2 py-3 font-medium">Yopilgan</th>
                  <th className="px-2 py-3 font-medium">Bosh / Yakun</th>
                  <th className="px-2 py-3 font-medium">Farq</th>
                  <th className="px-2 py-3 font-medium">Holat</th>
                </tr>
              </thead>
              <tbody>
                {shifts.map((item) => {
                  const diff = Number(item.difference ?? 0)
                  return (
                    <tr key={item.id} className="border-b border-slate-50 last:border-0">
                      <td className="px-2 py-3 text-slate-500">{item.id}</td>
                      <td className="px-2 py-3 font-medium text-slate-800">{item.opened_by_name}</td>
                      <td className="px-2 py-3 text-slate-600">{formatDt(item.opened_at)}</td>
                      <td className="px-2 py-3 text-slate-600">{formatDt(item.closed_at)}</td>
                      <td className="px-2 py-3 text-slate-600">
                        {money(item.opening_cash)}
                        {item.closing_cash != null ? ` / ${money(item.closing_cash)}` : ''}
                      </td>
                      <td
                        className={`px-2 py-3 font-medium ${
                          item.difference == null
                            ? 'text-slate-400'
                            : diff === 0
                              ? 'text-emerald-700'
                              : diff > 0
                                ? 'text-teal-700'
                                : 'text-rose-700'
                        }`}
                      >
                        {item.difference == null
                          ? '—'
                          : `${diff > 0 ? '+' : ''}${money(item.difference)}`}
                      </td>
                      <td className="px-2 py-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            item.status === 'open'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {item.status === 'open' ? 'Ochiq' : 'Yopiq'}
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            {shifts.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">Hali smena yo‘q.</p>
            ) : null}
          </div>
        ) : null}
      </Box>

      <ShiftOpenModal
        open={openModal}
        onClose={() => setOpenModal(false)}
        onSaved={() => void load()}
      />
      <ShiftCloseModal
        open={closeModal}
        shift={current}
        onClose={() => setCloseModal(false)}
        onSaved={() => void load()}
      />
    </PageShell>
  )
}
