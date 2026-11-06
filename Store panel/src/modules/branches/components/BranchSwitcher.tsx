import { Building2 } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'

export function BranchSwitcher() {
  const { multiBranchEnabled, branches, activeBranch, setActiveBranch } = useAuth()

  if (!multiBranchEnabled || branches.length <= 1) return null

  return (
    <label className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700">
      <Building2 size={16} className="shrink-0 text-emerald-600" />
      <select
        className="max-w-[160px] bg-transparent text-sm font-medium outline-none sm:max-w-[220px]"
        value={activeBranch?.id ?? ''}
        onChange={(e) => {
          const id = Number(e.target.value)
          if (id) void setActiveBranch(id)
        }}
        aria-label="Filial"
      >
        {branches.map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
            {b.is_main ? ' (asosiy)' : ''}
          </option>
        ))}
      </select>
    </label>
  )
}
