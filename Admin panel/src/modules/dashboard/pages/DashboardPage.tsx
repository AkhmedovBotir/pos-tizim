import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Building2, Puzzle, Users } from 'lucide-react'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { useAuth } from '@/shared/auth/AuthContext'

const cards = [
  {
    label: 'Adminlar',
    desc: 'CRUD: name, phone, username, password',
    to: '/admins',
    icon: Users,
  },
  {
    label: 'Do‘konlar',
    desc: 'Tenantlar ro‘yxati',
    to: '/tenants',
    icon: Building2,
  },
  {
    label: 'Modullar',
    desc: 'Operatsion modul ruxsatlari',
    to: '/modules',
    icon: Puzzle,
  },
]

export function DashboardPage() {
  const { t } = useTranslation('pages')
  const { admin } = useAuth()
  const name = admin?.name ?? 'Admin'

  return (
    <PageShell
      title={t('dashboard.titleGreeting', {
        name,
        defaultValue: `Salom, ${name}`,
      })}
      description={t('dashboard.description', {
        defaultValue: 'Oq + yashil + teal — platforma boshqaruvi.',
      })}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        {cards.map((card) => (
          <Box key={card.to} className="space-y-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <card.icon size={20} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-900">{card.label}</h3>
              <p className="mt-1 text-sm text-slate-500">{card.desc}</p>
            </div>
            <Link to={card.to}>
              <Button variant="secondary" className="w-full">
                Ochish
              </Button>
            </Link>
          </Box>
        ))}
      </div>
    </PageShell>
  )
}
