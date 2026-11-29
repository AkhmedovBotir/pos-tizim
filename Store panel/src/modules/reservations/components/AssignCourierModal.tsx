import { useEffect, useState } from 'react'
import { Bike, Check, Phone, UserCheck } from 'lucide-react'
import { api, type Reservation, type Supplier } from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { useTranslation } from 'react-i18next'

type Props = {
  reservation: Reservation | null
  open: boolean
  onClose: () => void
  onAssigned: (updated: Reservation) => void
}

export function AssignCourierModal({
  reservation,
  open,
  onClose,
  onAssigned,
}: Props) {
  const { t } = useTranslation('common')

  const [suppliers, setSuppliers] = useState<Supplier[]>([])
  const [selectedSupplierId, setSelectedSupplierId] = useState<string>('')
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!open) return
    setError('')
    setSelectedSupplierId(reservation?.supplier_id ? String(reservation.supplier_id) : '')
    setLoading(true)
    api
      .listSuppliers({ page: 1, page_size: 100, active_only: true })
      .then((res) => {
        setSuppliers(res.items)
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : 'Yetkazuvchilar yuklanmadi')
      })
      .finally(() => setLoading(false))
  }, [open, reservation])

  if (!open || !reservation) return null

  const handleSave = async () => {
    if (!selectedSupplierId) {
      setError('Iltimos, yetkazib beruvchi (kuryer)ni tanlang')
      return
    }
    const sup = suppliers.find((s) => String(s.id) === selectedSupplierId)
    if (!sup) {
      setError('Tanlangan kuryer topilmadi')
      return
    }

    setSaving(true)
    setError('')
    try {
      const updated = await api.assignReservationCourier(reservation.id, {
        supplier_id: sup.id,
        supplier_name: sup.name,
        supplier_phone: sup.phone || null,
      })
      onAssigned(updated)
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Kuryer biriktirishda xatolik')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Kuryerga berish · Bron #${reservation.id}`}
      description="Buyurtmani yetkazib berish uchun do‘kon yetkazuvchisini biriktiring"
      size="md"
    >
      <div className="space-y-4">
        {error ? (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </div>
        ) : null}

        <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 text-xs text-slate-600 space-y-1">
          <p>
            <span className="font-semibold text-slate-800">Mijoz:</span>{' '}
            {reservation.customer_name || '—'} {reservation.customer_phone ? `(${reservation.customer_phone})` : ''}
          </p>
          <p>
            <span className="font-semibold text-slate-800">Jami summa:</span>{' '}
            {Number(reservation.subtotal).toLocaleString('uz-UZ')} so‘m
          </p>
          {reservation.supplier_name ? (
            <p className="text-emerald-700 font-medium">
              Hozirgi biriktirilgan: <b>{reservation.supplier_name}</b>
            </p>
          ) : null}
        </div>

        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500 mb-1.5">
            Yetkazib beruvchi / Kuryer tanlang <span className="text-rose-500">*</span>
          </label>
          {loading ? (
            <p className="text-sm text-slate-400 py-3 text-center">{t('common:loading')}</p>
          ) : suppliers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 p-4 text-center text-xs text-amber-800">
              <p className="font-semibold">Yetkazib beruvchilar mavjud emas</p>
              <p className="mt-1">
                Kengaytirish &rarr; Yetkazib beruvchilar sahifasida avval kuryer/yetkazuvchi qo‘shing.
              </p>
            </div>
          ) : (
            <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 p-1.5 bg-white">
              {suppliers.map((s) => {
                const isSelected = String(s.id) === selectedSupplierId
                return (
                  <div
                    key={s.id}
                    onClick={() => setSelectedSupplierId(String(s.id))}
                    className={`flex items-center justify-between p-2.5 rounded-lg cursor-pointer border transition-colors ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/60 ring-1 ring-emerald-500'
                        : 'border-slate-100 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 ${
                          isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        <Bike size={16} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 truncate">{s.name}</p>
                        {s.phone ? (
                          <p className="text-xs text-slate-500 flex items-center gap-1">
                            <Phone size={11} /> {s.phone}
                          </p>
                        ) : null}
                      </div>
                    </div>
                    {isSelected ? (
                      <span className="h-5 w-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check size={12} strokeWidth={3} />
                      </span>
                    ) : null}
                  </div>
                )
              })}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Bekor qilish
          </Button>
          <Button
            onClick={() => void handleSave()}
            disabled={saving || !selectedSupplierId || suppliers.length === 0}
            className="flex items-center gap-1.5"
          >
            <UserCheck size={16} />
            {saving ? 'Biriktirilmoqda...' : 'Kuryerga berish'}
          </Button>
        </div>
      </div>
    </Modal>
  )
}
