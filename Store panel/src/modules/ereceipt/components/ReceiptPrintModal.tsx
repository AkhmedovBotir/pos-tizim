import { useState } from 'react'
import { Printer } from 'lucide-react'
import type { ReceiptPreview } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { ReceiptTicket } from './ReceiptTicket'
import { openReceiptPrintWindow, printReceipt } from '../lib/receiptPrinter'

export { openReceiptPrintWindow }

export function ReceiptPrintModal({
  open,
  onClose,
  preview,
  title = 'Chiqarib ko‘rish',
}: {
  open: boolean
  onClose: () => void
  preview: ReceiptPreview | null
  title?: string
}) {
  const [printing, setPrinting] = useState(false)
  const [status, setStatus] = useState('')

  const onPrint = async () => {
    if (!preview) return
    setPrinting(true)
    setStatus('')
    try {
      const res = await printReceipt(preview)
      if (!res.ok) {
        setStatus(`Chop bo‘lmadi: ${res.detail || 'noma’lum xato'}`)
      } else if (res.mode === 'backend') {
        setStatus(`Vertikal chek yuborildi (${res.detail || 'TSPL/RAW'})`)
      } else if (res.mode === 'electron') {
        setStatus('Chop yuborildi (desktop, vertikal raster)')
      } else {
        setStatus(
          res.detail ||
            'Chop oynasida: Vertikal (Portrait), masshtab 100%, keyin Pechat.',
        )
      }
    } catch (err) {
      setStatus(err instanceof Error ? err.message : 'Chop xatosi')
    } finally {
      setPrinting(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      <div className="space-y-3">
        <ReceiptTicket preview={preview} />
        {status ? (
          <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-700">{status}</p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Yopish
          </Button>
          <Button type="button" disabled={!preview || printing} onClick={() => void onPrint()}>
            <Printer size={14} />
            {printing ? 'Chop…' : 'Chop etish'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
