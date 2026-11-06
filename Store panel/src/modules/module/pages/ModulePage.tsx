import { Navigate, useParams } from 'react-router-dom'
import { Package } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { POS_MODULES } from '@/shared/lib/posModules'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'

export function ModulePage() {
  const { moduleId } = useParams()
  const { hasModule } = useAuth()
  const mod = POS_MODULES.find((m) => m.id === moduleId)

  if (!mod) return <Navigate to="/" replace />
  if (!hasModule(mod.id)) {
    return (
      <PageShell title="Ruxsat yo‘q">
        <Box className="text-sm text-amber-800">
          Bu modul sizga ochilmagan yoki Admin panel tomonidan yopilgan.
        </Box>
      </PageShell>
    )
  }

  return (
    <PageShell title={mod.name} description={`${mod.group} moduli · #${mod.id}`}>
      <Box className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
        <div className="rounded-2xl bg-emerald-50 p-4 text-emerald-700">
          <Package size={28} />
        </div>
        <p className="font-medium text-slate-800">{mod.name}</p>
        <p className="max-w-md text-sm text-slate-500">
          Modul ishchi oynasi keyingi bosqichda to‘ldiriladi. Hozircha ruxsat ochiq va menyuda
          ko‘rinadi.
        </p>
      </Box>
    </PageShell>
  )
}
