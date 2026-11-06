import { useEffect, useState } from 'react'
import { Printer, Send } from 'lucide-react'
import { api, type ReceiptPreview } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { ReceiptTicket } from './ReceiptTicket'
import { printReceipt } from '../lib/receiptPrinter'

export function SaleReceiptModal({
  saleId,
  open,
  onClose,
}: {
  saleId: number | null
  open: boolean
  onClose: () => void
}) {
  const [preview, setPreview] = useState<ReceiptPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [msg, setMsg] = useState('')
  const [error, setError] = useState('')
  const [printing, setPrinting] = useState(false)

  useEffect(() => {
    if (!open || !saleId) return
    setLoading(true)
    setError('')
    setMsg('')
    void api
      .renderSaleReceipt(saleId)
      .then(setPreview)
      .catch((err) => setError(err instanceof Error ? err.message : 'Chek yuklanmadi'))
      .finally(() => setLoading(false))
  }, [open, saleId])

  const send = async (channels: ('print' | 'sms' | 'telegram')[]) => {
    if (!saleId) return
    setError('')
    try {
      const res = await api.sendSaleReceipt(saleId, { channels })
      setMsg(
        res.results.map((r) => `${r.channel}: ${r.status}${r.detail ? ` — ${r.detail}` : ''}`).join('\n'),
      )
      if (channels.includes('print') && preview) {
        setPrinting(true)
        try {
          await printReceipt(preview)
        } finally {
          setPrinting(false)
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuborish xatosi')
    }
  }

  const onPrint = async () => {
    if (!preview) {
      void send(['print'])
      return
    }
    setPrinting(true)
    setError('')
    try {
      const res = await printReceipt(preview)
      if (!res.ok) setError(res.detail || 'Chop bo‘lmadi')
      else if (res.mode === 'backend') setMsg(`Vertikal chek chop etildi (${res.detail || 'printer'})`)
      else if (res.mode === 'electron') setMsg('Chop yuborildi (vertikal)')
      else setMsg(res.detail || 'Chop oynasi ochildi — Vertikal / 100% ni tanlang')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chop xatosi')
    } finally {
      setPrinting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={saleId ? `Elektron chek #${saleId}` : 'Chek'}
      size="md"
    >
      <div className="space-y-3">
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}
        {msg ? <p className="whitespace-pre-wrap text-xs text-emerald-700">{msg}</p> : null}
        <ReceiptTicket preview={preview} loading={loading} />
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            Yopish
          </Button>
          <Button type="button" variant="secondary" onClick={() => void send(['sms'])}>
            <Send size={14} />
            SMS
          </Button>
          <Button type="button" variant="secondary" onClick={() => void send(['telegram'])}>
            <Send size={14} />
            Telegram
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
