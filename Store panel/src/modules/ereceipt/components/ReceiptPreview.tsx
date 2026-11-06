import type { ReceiptPreview as Preview } from '@/shared/lib/api'
import { ReceiptTicket } from './ReceiptTicket'

/** Shablon editor / modal uchun — ReceiptTicket wrapper */
export function ReceiptPreviewPane({
  preview,
  loading,
}: {
  preview: Preview | null
  loading?: boolean
}) {
  return <ReceiptTicket preview={preview} loading={loading} />
}
