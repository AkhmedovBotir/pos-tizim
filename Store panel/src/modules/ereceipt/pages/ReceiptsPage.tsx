import { Navigate } from 'react-router-dom'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { ReceiptSimpleEditor } from '@/modules/ereceipt/components/ReceiptSimpleEditor'

const MODULE_ID = '15'

export function ReceiptsPage() {
  const { hasModule } = useAuth()
  if (!hasModule(MODULE_ID)) return <Navigate to="/" replace />

  return (
    <PageShell
      title="Elektron chek"
      description="Logo qo‘ying, matnlarni o‘zgartiring yoki olib tashlang. Shablonlar kerak emas."
    >
      <ReceiptSimpleEditor />
    </PageShell>
  )
}
