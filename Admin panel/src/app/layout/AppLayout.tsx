import { useState } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { motion } from 'framer-motion'
import { useAuth } from '@/shared/auth/AuthContext'
import { Sidebar } from '@/app/layout/Sidebar'
import { TopNav } from '@/app/layout/TopNav'

export function AppLayout() {
  const { admin, loading } = useAuth()
  const [sidebarOpen, setSidebarOpen] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  )

  if (loading) {
    return (
      <div className="grid min-h-screen place-items-center bg-[var(--color-bg)] text-slate-600">
        Yuklanmoqda...
      </div>
    )
  }

  if (!admin) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ authFlash: 'Avtorizatsiya talab qilinadi. Qayta kiring.' }}
      />
    )
  }

  return (
    <div className="flex h-dvh overflow-hidden bg-[var(--color-bg)]">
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
            <Sidebar open onToggle={() => setSidebarOpen(false)} />
          </div>
        </div>
      ) : null}

      <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <TopNav onMenuClick={() => setSidebarOpen(true)} />
        <motion.main layout className="min-h-0 flex-1 overflow-y-auto p-4 md:p-6">
          <div className="mx-auto max-w-6xl">
            <Outlet />
          </div>
        </motion.main>
      </div>
    </div>
  )
}
