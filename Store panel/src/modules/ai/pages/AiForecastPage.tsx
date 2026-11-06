import { Navigate } from 'react-router-dom'
import { Brain, TrendingUp } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'

const MODULE_ID = '27'

export function AiForecastPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  if (!allowed) return <Navigate to="/" replace />

  return (
    <PageShell
      title="AI savdo va talab bashorati"
      description="Sun’iy intellekt yordamida o‘tgan davr savdolari asosida talab va ehtiyoj bashorati."
    >
      <div className="space-y-4">
        {/* Banner */}
        <div className="rounded-2xl border border-violet-200 bg-gradient-to-r from-violet-50 to-indigo-50 p-4 sm:p-5 flex items-start gap-4">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-violet-600 text-white shadow-md">
            <Brain size={24} />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Kelgusi 7 kunlik savdo bashorati
            </h3>
            <p className="mt-1 text-xs text-slate-600 max-w-2xl leading-relaxed">
              Tizim o‘tgan haftalardagi sotuv sur’ati, ob-havo va mavsumiylik ma’lumotlarini tahlil qilib, eng ko‘p talab bo‘ladigan mahsulotlar va zarur zaxira miqdorini hisoblab chiqdi.
            </p>
          </div>
        </div>

        {/* 3 ta Karta */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Kutilayotgan haftalik tushum</p>
            <p className="text-xl font-black text-slate-900 mt-1">28,450,000 so‘m</p>
            <span className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-600 mt-1">
              <TrendingUp size={13} /> +8.4% o‘sish kutilmoqda
            </span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Eng yuqori talab toifasi</p>
            <p className="text-xl font-black text-violet-700 mt-1">Ichimliklar va muzqaymoq</p>
            <span className="text-[11px] text-slate-400 mt-1 block">Issiq havo kutilayotganligi sababli</span>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-semibold text-slate-500">Tugash xavfi bor tovarlar</p>
            <p className="text-xl font-black text-amber-600 mt-1">4 xil mahsulot</p>
            <span className="text-[11px] text-amber-700 mt-1 block font-medium">3 kun ichida zaxirani to‘ldiring</span>
          </div>
        </div>

        {/* Bashorat jadvali */}
        <Box title="Mahsulotlar kesimida talab bashorati">
          <div className="overflow-x-auto rounded-xl border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
              <thead className="bg-slate-50 font-semibold text-slate-600">
                <tr>
                  <th className="px-3.5 py-3">Mahsulot</th>
                  <th className="px-3.5 py-3 text-center">Hozirgi qoldiq</th>
                  <th className="px-3.5 py-3 text-center">Bashorat qilingan talab</th>
                  <th className="px-3.5 py-3 text-center">Yetishmovchilik</th>
                  <th className="px-3.5 py-3">Tavsiya</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white text-slate-700">
                {[
                  { name: 'Coca-Cola 1.5L', stock: 18, demand: 45, deficit: 27, action: 'Kirim qilish zarur' },
                  { name: 'Nestle sut 1L', stock: 32, demand: 28, deficit: 0, action: 'Zaxira yetarli' },
                  { name: 'Lipton ko‘k choy 0.5L', stock: 10, demand: 30, deficit: 20, action: 'Kirim qilish zarur' },
                  { name: 'Pishiriq vafli 200g', stock: 15, demand: 18, deficit: 3, action: 'Nazorat ostida' },
                ].map((row, i) => (
                  <tr key={i} className="hover:bg-slate-50">
                    <td className="px-3.5 py-3 font-semibold text-slate-900">{row.name}</td>
                    <td className="px-3.5 py-3 text-center font-medium">{row.stock} dona</td>
                    <td className="px-3.5 py-3 text-center font-bold text-violet-700">{row.demand} dona</td>
                    <td className="px-3.5 py-3 text-center font-bold text-rose-600">
                      {row.deficit > 0 ? `-${row.deficit} dona` : '0'}
                    </td>
                    <td className="px-3.5 py-3">
                      <span
                        className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          row.deficit > 0
                            ? 'bg-rose-100 text-rose-800'
                            : 'bg-emerald-100 text-emerald-800'
                        }`}
                      >
                        {row.action}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Box>
      </div>
    </PageShell>
  )
}
