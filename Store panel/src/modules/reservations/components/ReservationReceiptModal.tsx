import { useEffect, useState } from 'react'
import { Bike, Printer } from 'lucide-react'
import { api, type ReceiptPreview, type Reservation } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { ReceiptTicket } from '@/modules/ereceipt/components/ReceiptTicket'
import { printReceipt } from '@/modules/ereceipt/lib/receiptPrinter'

type Props = {
  reservation: Reservation | null
  open: boolean
  onClose: () => void
}

export function ReservationReceiptModal({ reservation, open, onClose }: Props) {
  const [preview, setPreview] = useState<ReceiptPreview | null>(null)
  const [loading, setLoading] = useState(false)
  const [printing, setPrinting] = useState(false)
  const [error, setError] = useState('')
  const [msg, setMsg] = useState('')

  useEffect(() => {
    if (!open || !reservation) {
      setPreview(null)
      return
    }
    setLoading(true)
    setError('')
    setMsg('')
    api
      .getReservationReceipt(reservation.id)
      .then((data) => {
        setPreview(data)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Chek yuklanmadi')
      })
      .finally(() => setLoading(false))
  }, [open, reservation])

  if (!open || !reservation) return null

  const handlePrint = async () => {
    if (!preview) return
    setPrinting(true)
    setError('')
    try {
      const res = await printReceipt(preview)
      if (!res.ok) {
        setError(res.detail || 'Chop etib bo‘lmadi')
      } else if (res.mode === 'backend') {
        setMsg(`Vertikal chek chop etildi (${res.detail || 'printer'})`)
      } else if (res.mode === 'electron') {
        setMsg('Chop buyrug‘i printerga yuborildi')
      } else {
        setMsg(res.detail || 'Chop oynasi ochildi')
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Chop etishda xatolik yuz berdi')
    } finally {
      setPrinting(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Elektron chek · Bron #${reservation.id}`}
      description={
        reservation.supplier_name
          ? `Yetkazib beruvchi (kuryer): ${reservation.supplier_name}`
          : 'Buyurtma chek hujjati'
      }
      size="md"
    >
      <div className="space-y-3">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {error}
          </div>
        ) : null}
        {msg ? (
          <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
            {msg}
          </div>
        ) : null}

        {reservation.supplier_name ? (
          <div className="flex items-center gap-2 rounded-xl bg-sky-50 px-3 py-2 text-xs text-sky-800 border border-sky-100">
            <Bike size={15} className="shrink-0 text-sky-600" />
            <span>
              Biriktirilgan kuryer: <b>{reservation.supplier_name}</b>
              {reservation.supplier_phone ? ` (${reservation.supplier_phone})` : ''}
            </span>
          </div>
        ) : (
          <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 border border-amber-200">
            ⚠️ Ushbu bron buyurtmaga hali kuryer biriktirilmagan.
          </div>
        )}

        <ReceiptTicket preview={preview} loading={loading} />

        <div className="flex flex-wrap items-center justify-between border-t border-slate-100 pt-3">
          <Button type="button" variant="secondary" onClick={onClose}>
            Yopish
          </Button>

          <Button
            type="button"
            disabled={!preview || printing || loading}
            onClick={() => void handlePrint()}
            className="flex items-center gap-2"
          >
            <Printer size={16} />
            {printing ? 'Chop etilmoqda...' : 'Chop etish'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
