import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Bot, ExternalLink } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '24'

export function TelegramPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [botToken, setBotToken] = useState('7123456789:AAHq_DemoBotTokenXYZ')
  const [botUsername, setBotUsername] = useState('pos_store_bot')
  const [notifyDebt, setNotifyDebt] = useState(true)
  const [notifyReceipt, setNotifyReceipt] = useState(true)
  const [allowOrder, setAllowOrder] = useState(false)
  const [saved, setSaved] = useState(false)

  if (!allowed) return <Navigate to="/" replace />

  const handleSave = () => {
    setSaved(true)
    setTimeout(() => setSaved(false), 3000)
  }

  return (
    <PageShell
      title="Telegram bot va shaxsiy kabinet"
      description="Mijozlar uchun Telegram bot integratsiyasi, xabarnomalar va shaxsiy kabinet."
    >
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Bot Sozlamalari */}
        <div className="lg:col-span-7 space-y-3">
          <Box title="Telegram Bot parametrlari">
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 font-medium">Bot Token (BotFather dan olingan)</label>
                <input
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder="123456789:ABCDefgh..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 font-mono text-xs outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-slate-600 font-medium">Bot Username (@sizning_botingiz)</label>
                <div className="mt-1 flex items-center rounded-lg border border-slate-200 bg-white px-2">
                  <span className="text-slate-400 font-semibold">@</span>
                  <input
                    value={botUsername}
                    onChange={(e) => setBotUsername(e.target.value)}
                    placeholder="magazin_pos_bot"
                    className="w-full p-2 text-xs font-semibold outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-100">
                <p className="font-bold text-slate-800">Bot imkoniyatlari:</p>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyReceipt}
                    onChange={(e) => setNotifyReceipt(e.target.checked)}
                    className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Elektron chekni xaridor Telegramiga avtomatik yuborish</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyDebt}
                    onChange={(e) => setNotifyDebt(e.target.checked)}
                    className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Nasiya va qarzdorlik haqida eslatma yuborish</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowOrder}
                    onChange={(e) => setAllowOrder(e.target.checked)}
                    className="h-4 w-4 rounded text-emerald-600 focus:ring-emerald-500"
                  />
                  <span>Mijoz bot orqali mahsulotlarni ko‘rib buyurtma berishi (Online Market)</span>
                </label>
              </div>

              <div className="pt-2">
                <Button type="button" onClick={handleSave} className="!h-9 font-bold">
                  {saved ? 'Sozlamalar saqlandi!' : 'Sozlamalarni saqlash'}
                </Button>
              </div>
            </div>
          </Box>
        </div>

        {/* Holat va Statistika */}
        <div className="lg:col-span-5 space-y-3">
          <Box title="Bot holati">
            <div className="space-y-3 text-xs">
              <div className="flex items-center gap-3 rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-600 text-white">
                  <Bot size={22} />
                </div>
                <div>
                  <p className="font-bold text-emerald-900">@{botUsername || 'bot'}</p>
                  <p className="text-[11px] text-emerald-700">Webhook faol · 24/7 aloqada</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                  <p className="text-[11px] text-slate-400">Ulangan mijozlar</p>
                  <p className="text-base font-black text-slate-800 mt-0.5">142 ta</p>
                </div>
                <div className="rounded-lg border border-slate-200 p-2.5 bg-slate-50">
                  <p className="text-[11px] text-slate-400">Yuborilgan cheklar</p>
                  <p className="text-base font-black text-emerald-700 mt-0.5">583 ta</p>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 p-3 bg-white space-y-2">
                <p className="font-semibold text-slate-700">Mijozlar uchun havola:</p>
                <div className="flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 p-2 text-[11px] text-slate-600 font-mono">
                  <span>https://t.me/{botUsername}</span>
                  <a
                    href={`https://t.me/${botUsername}`}
                    target="_blank"
                    rel="noreferrer"
                    className="text-emerald-600 hover:text-emerald-700"
                  >
                    <ExternalLink size={14} />
                  </a>
                </div>
              </div>
            </div>
          </Box>
        </div>
      </div>
    </PageShell>
  )
}
