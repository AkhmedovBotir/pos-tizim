import { useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { Sidebar } from '@/app/layout/Sidebar'
import { TopNav } from '@/app/layout/TopNav'
import { OfflineBanner } from '@/app/layout/OfflineBanner'
import { ModuleHotkeysModal } from '@/app/layout/ModuleHotkeysModal'
import { useModuleHotkeys } from '@/shared/lib/useModuleHotkeys'
import { useTranslation } from 'react-i18next'

export function AppLayout() {
  const { t } = useTranslation(['common', 'auth'])

  const { tenant, loading } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(() => typeof window !== 'undefined' && window.innerWidth >= 768)
  const { toast, setToast, cheatSheetOpen, setCheatSheetOpen } = useModuleHotkeys()

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center text-slate-600">{t('common:loading')}</div>
    )
  }

  if (!tenant) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          authFlash: t('auth:sessionRequired', {
            defaultValue: 'Avtorizatsiya talab qilinadi. Qayta kiring.',
          }),
        }}
      />
    )
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--color-bg)] pt-safe pb-safe pl-safe pr-safe">
      <div className="hidden h-full shrink-0 md:flex">
        <Sidebar open={sidebarOpen} onToggle={() => setSidebarOpen((v) => !v)} />
      </div>

      {sidebarOpen ? (
        <div className="fixed inset-0 z-20 flex md:hidden">
          <button
            type="button"
            className="absolute inset-0 bg-slate-900/30"
            onClick={() => setSidebarOpen(false)}
            aria-label="Yopish"
          />
          <div className="relative z-10 h-full">
            <Sidebar open onToggle={() => setSidebarOpen(false)} onNavigate={() => setSidebarOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-hidden">
        <TopNav
          onMenuClick={() => setSidebarOpen(true)}
          onOpenHotkeys={() => setCheatSheetOpen(true)}
        />
        <OfflineBanner />
        <motion.main layout className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-2.5 sm:p-4 md:p-6">
          <div className="mx-auto max-w-6xl w-full min-w-0">
            <Outlet />
          </div>
        </motion.main>
      </div>

      <ModuleHotkeysModal
        open={cheatSheetOpen}
        onClose={() => setCheatSheetOpen(false)}
      />

      {toast ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-2xl animate-in slide-in-from-bottom-2 duration-200"
        >
          {toast.type === 'success' ? (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-100 text-emerald-700">
              <CheckCircle2 size={18} />
            </div>
          ) : (
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-100 text-rose-700">
              <ShieldAlert size={18} />
            </div>
          )}
          <div>
            <p className="text-xs font-semibold text-slate-800">{toast.title}</p>
            <p className="text-[11px] text-slate-500">{toast.message}</p>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X size={14} />
          </button>
        </div>
      ) : null}
    </div>
  )
}
