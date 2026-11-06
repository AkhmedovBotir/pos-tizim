import { LogOut, Menu } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { Button } from '@/shared/ui/Button'
import { detectPlatform } from '@/shared/lib/platform'
import { ThemeToggle } from '@/shared/theme/ThemeContext'

type TopNavProps = {
  onMenuClick: () => void
}

export function TopNav({ onMenuClick }: TopNavProps) {
  const { admin, logout } = useAuth()
  const platform = detectPlatform()

  return (
    <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95 md:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 md:hidden"
          onClick={onMenuClick}
          aria-label="Menyu"
        >
          <Menu size={18} />
        </button>
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Boshqaruv paneli</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Platform: <span className="text-teal-700 dark:text-teal-400">{platform}</span>
          </p>
        </div>
      </div>

      <div className="flex items-center gap-2 sm:gap-3">
        <ThemeToggle />

        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">{admin?.name}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{admin?.phone}</p>
        </div>
        <Button variant="secondary" onClick={logout}>
          <LogOut size={16} />
          <span className="hidden sm:inline">Chiqish</span>
        </Button>
      </div>
    </header>
  )
}
