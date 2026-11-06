import { Navigate } from 'react-router-dom'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'

const MODULE_ID = '30'

const DAYS = ['Dushanba', 'Seshanba', 'Chorshanba', 'Payshanba', 'Juma', 'Shanba', 'Yakshanba']
const HOURS = ['08:00', '10:00', '12:00', '14:00', '16:00', '18:00', '20:00', '22:00']

// Simulated traffic intensity (1-4)
const TRAFFIC_MATRIX: number[][] = [
  [1, 2, 3, 2, 2, 4, 3, 1], // Du
  [1, 2, 3, 2, 3, 4, 3, 1], // Se
  [1, 2, 3, 2, 2, 4, 3, 1], // Cho
  [1, 2, 3, 2, 3, 4, 4, 2], // Pay
  [2, 3, 4, 3, 4, 4, 4, 2], // Ju
  [3, 4, 4, 4, 4, 4, 4, 3], // Sha
  [3, 4, 4, 4, 4, 4, 3, 2], // Ya
]

function getHeatColor(val: number) {
  switch (val) {
    case 4:
      return 'bg-rose-500 text-white' // Peak
    case 3:
      return 'bg-amber-400 text-slate-900' // High
    case 2:
      return 'bg-emerald-300 text-slate-900' // Medium
    default:
      return 'bg-slate-100 text-slate-600' // Low
  }
}

export function AiTrafficPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title="AI mijozlar oqimi tahlili"
      description="Do‘kondagi xaridorlar oqimi, soatlar va kunlar bo‘yicha gavjumlik (Heatmap) tahlili."
    >
      <div className="space-y-4">
        {/* Yuqori xulosa kartalari */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Eng gavjum soatlar (Pik vaqt)</p>
            <p className="text-xl font-black text-rose-600 mt-1">18:00 — 20:30</p>
            <span className="text-[11px] text-slate-400 mt-1 block">Barcha kassalarni ochish tavsiya etiladi</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Eng faol savdo kuni</p>
            <p className="text-xl font-black text-violet-700 mt-1">Shanba va Yakshanba</p>
            <span className="text-[11px] text-emerald-600 mt-1 block font-semibold">+42% xaridlar oqimi</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Smena xodimlari tavsiyasi</p>
            <p className="text-xl font-black text-slate-800 mt-1">Kamida 2 ta kassir</p>
            <span className="text-[11px] text-slate-400 mt-1 block">Navbat kutish vaqtini 60% ga kamaytiradi</span>
          </div>
        </div>

        {/* Heat Map jadvali */}
        <Box title="Haftalik gavjumlik xaritasi (Heatmap)">
          <div className="overflow-x-auto">
            <table className="min-w-full text-xs">
              <thead>
                <tr>
                  <th className="p-2 text-left font-semibold text-slate-500">Kun / Soat</th>
                  {HOURS.map((h) => (
                    <th key={h} className="p-2 text-center font-semibold text-slate-500">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {DAYS.map((day, dIdx) => (
                  <tr key={day}>
                    <td className="p-2.5 font-bold text-slate-800 whitespace-nowrap">{day}</td>
                    {HOURS.map((_, hIdx) => {
                      const val = TRAFFIC_MATRIX[dIdx]?.[hIdx] ?? 1
                      return (
                        <td key={hIdx} className="p-1">
                          <div
                            className={`rounded-lg py-2.5 text-center font-bold text-[11px] transition ${getHeatColor(
                              val,
                            )}`}
                          >
                            {val === 4 ? 'Pik' : val === 3 ? 'Katta' : val === 2 ? 'O‘rta' : 'Past'}
                          </div>
                        </td>
                      )
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex items-center justify-end gap-3 text-[11px] text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-slate-100 inline-block" /> Past
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-emerald-300 inline-block" /> O‘rta
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-amber-400 inline-block" /> Katta
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-3 w-3 rounded bg-rose-500 inline-block" /> Pik (Tirband)
            </span>
          </div>
        </Box>
      </div>
    </PageShell>
  )
}
