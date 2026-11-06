import { Navigate } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'

const MODULE_ID = '28'

export function AiRecommendationsPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  if (!allowed) return <Navigate to="/" replace />

  const pairs = [
    {
      main: 'Kofe Nescafe 3v1',
      recommended: 'Shokoladli batonchik',
      confidence: '84%',
      lift: '+2.4x savdo o‘sishi',
      tip: 'Kofe xarid qilganda kassir shokolad yoki shirinlik taklif qilishi tavsiya etiladi.',
    },
    {
      main: 'Chuchvara 450g',
      recommended: 'Smetana 15%',
      confidence: '92%',
      lift: '+3.1x savdo o‘sishi',
      tip: 'Muzlatilgan yarim tayyor mahsulotlar yoniga smetana va souslar joylashtirish.',
    },
    {
      main: 'Kir yuvish kukuni Ariel 3kg',
      recommended: 'Lenor mato yumshatkich',
      confidence: '78%',
      lift: '+1.9x savdo o‘sishi',
      tip: 'Mijozga birgalikda to‘plam chegirmasi (combo) berish.',
    },
  ]

  return (
    <PageShell
      title="AI shaxsiy tavsiyalar"
      description="Savatchalar tahlili, birga olinuvchi tovarlar (Market Basket Analysis) va kross-savdo tavsiyalari."
    >
      <div className="space-y-4">
        <Box title="Eng kuchli tovar juftliklari (Kross-savdo)">
          <div className="space-y-3">
            {pairs.map((p, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs hover:border-emerald-300 transition"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-800">
                      {p.main}
                    </span>
                    <ArrowRight size={16} className="text-slate-400" />
                    <span className="rounded-lg bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-800">
                      {p.recommended}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                      Birga sotilish ehtimoli: <b>{p.confidence}</b>
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
                      {p.lift}
                    </span>
                  </div>
                </div>

                <p className="mt-2 text-xs text-slate-500 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                  💡 <b>Kassir uchun tavsiya:</b> {p.tip}
                </p>
              </div>
            ))}
          </div>
        </Box>
      </div>
    </PageShell>
  )
}
