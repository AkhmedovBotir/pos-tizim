import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Plus, Smartphone } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '21'

type Device = {
  id: string
  name: string
  courier: string
  balance: number
  status: 'online' | 'offline'
  lastSync: string
}

type InkassatsiyaItem = {
  id: number
  time: string
  courier: string
  amount: number
  note: string
}

function money(n: number) {
  return n.toLocaleString('uz-UZ')
}

export function MobilePosPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [devices] = useState<Device[]>([
    {
      id: 'MOB-01',
      name: 'Samsung Galaxy A15 (Kuryer 1)',
      courier: 'Jahongir Aliyev',
      balance: 1450000,
      status: 'online',
      lastSync: '5 daqiqa oldin',
    },
    {
      id: 'MOB-02',
      name: 'Redmi 12 (Kuryer 2)',
      courier: 'Bobur Mirzayev',
      balance: 820000,
      status: 'online',
      lastSync: '12 daqiqa oldin',
    },
  ])

  const [history] = useState<InkassatsiyaItem[]>([
    {
      id: 1,
      time: 'Bugun, 18:30',
      courier: 'Jahongir Aliyev',
      amount: 1200000,
      note: 'Kechki tushum inkassatsiyasi',
    },
    {
      id: 2,
      time: 'Kecha, 20:00',
      courier: 'Bobur Mirzayev',
      amount: 950000,
      note: 'Kunlik qoldiq topshirildi',
    },
  ])

  if (!allowed) return <Navigate to="/" replace />

  const totalHeldCash = devices.reduce((s, d) => s + d.balance, 0)

  return (
    <PageShell
      title="Mobil kassa va inkassatsiya"
      description="Yetkazib berishdagi kuryerlar mobil kassa hisobi va naqd pul inkassatsiyasi."
    >
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Yuqori kartalar */}
        <div className="lg:col-span-12 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Kuryerlar qo‘lidagi naqd pul</p>
            <p className="text-xl font-black text-emerald-700 mt-1">{money(totalHeldCash)} so‘m</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <p className="text-xs font-medium text-slate-500">Faol mobil qurilmalar</p>
            <p className="text-xl font-black text-slate-800 mt-1">{devices.length} ta terminal</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500">Inkassatsiya amali</p>
              <p className="text-xs text-slate-400 mt-1">Kuryerdan pul qabul qilish</p>
            </div>
            <Button className="!text-xs !py-1.5 !h-8 flex items-center gap-1">
              <Plus size={14} /> Qabul qilish
            </Button>
          </div>
        </div>

        {/* Mobil qurilmalar ro'yxati */}
        <div className="lg:col-span-7 space-y-3">
          <Box title="Biriktirilgan mobil kassa qurilmalari">
            <div className="space-y-2.5">
              {devices.map((d) => (
                <div
                  key={d.id}
                  className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-3 hover:border-emerald-300 transition"
                >
                  <div className="flex items-center gap-3">
                    <div className="grid h-10 w-10 place-items-center rounded-xl bg-slate-100 text-slate-700">
                      <Smartphone size={20} />
                    </div>
                    <div>
                      <p className="text-xs font-bold text-slate-900">{d.name}</p>
                      <p className="text-[11px] text-slate-500">
                        Mas’ul: <span className="font-semibold text-slate-700">{d.courier}</span> · {d.lastSync}
                      </p>
                    </div>
                  </div>

                  <div className="text-right">
                    <p className="text-xs font-extrabold text-emerald-700">{money(d.balance)} so‘m</p>
                    <span className="inline-block rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                      Online
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </Box>
        </div>

        {/* Inkassatsiya tarixi */}
        <div className="lg:col-span-5 space-y-3">
          <Box title="Oxirgi inkassatsiya tushumlari">
            <div className="space-y-2 text-xs">
              {history.map((h) => (
                <div key={h.id} className="rounded-lg border border-slate-100 bg-slate-50/70 p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-800">{h.courier}</span>
                    <span className="font-bold text-emerald-700">+{money(h.amount)} so‘m</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{h.note}</span>
                    <span>{h.time}</span>
                  </div>
                </div>
              ))}
            </div>
          </Box>
        </div>
      </div>
    </PageShell>
  )
}
