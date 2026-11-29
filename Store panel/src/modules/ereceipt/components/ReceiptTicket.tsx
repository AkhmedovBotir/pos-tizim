import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ereceiptImageSrc, type ReceiptPreview } from '@/shared/lib/api'
import { qrDataUrlFromText } from '../lib/qrDataUrl'

type Props = {
  preview: ReceiptPreview | null
  loading?: boolean
  maxHeightClass?: string
  className?: string
}

/** Qoshida uslubidagi ekran preview — chop bilan bir xil layout */
export function ReceiptTicket({
  preview,
  loading,
  maxHeightClass = 'max-h-[55vh]',
  className = '',
}: Props) {
  const { t } = useTranslation(['ereceipt', 'common'])
  const mm = preview?.paper_width_mm === 58 ? 58 : 80
  const widthPx = mm === 80 ? 280 : 220
  const ticket = preview?.ticket
  const [clientQr, setClientQr] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setClientQr(null)
    const url = ticket?.market_url?.trim()
    if (!url || ticket?.qr_image_data_url?.trim()) return
    void qrDataUrlFromText(url).then((dataUrl) => {
      if (!cancelled && dataUrl) setClientQr(dataUrl)
    })
    return () => {
      cancelled = true
    }
  }, [ticket?.market_url, ticket?.qr_image_data_url])

  const qrSrc = ticket?.qr_image_data_url?.trim()
    ? ereceiptImageSrc(ticket.qr_image_data_url)
    : clientQr

  return (
    <div className={`flex flex-col items-center ${className}`}>
      <div
        className={`${maxHeightClass} overflow-y-auto rounded-sm border border-dashed border-slate-300 bg-slate-100/80 p-3`}
      >
        <div
          className="mx-auto bg-white px-3 py-3 text-[12px] leading-[1.3] text-black shadow-sm ring-1 ring-slate-200"
          style={{
            width: widthPx,
            fontFamily:
              '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif',
          }}
          data-receipt-ticket
          data-paper-mm={mm}
        >
          {loading ? (
            <p className="py-6 text-center text-slate-500">
              {t('common:loading', { defaultValue: 'Yuklanmoqda...' })}
            </p>
          ) : !preview || !ticket ? (
            <p className="py-6 text-center text-slate-500">
              {t('ereceipt:noReceipt', { defaultValue: 'Chek yo‘q' })}
            </p>
          ) : (
            <>
              <div className="mb-1 flex justify-between text-[11px] font-bold">
                <span>{ticket.check_label}</span>
                <span>{ticket.datetime}</span>
              </div>
              {ticket.logo_url ? (
                <div className="mb-1 flex justify-center">
                  <img
                    src={ereceiptImageSrc(ticket.logo_url)}
                    alt=""
                    className="object-contain"
                    style={{
                      width: `${Math.min(100, Math.max(15, ticket.logo_width_percent || 40))}%`,
                      maxHeight: 48,
                    }}
                  />
                </div>
              ) : null}
              <h1 className="m-0 text-center text-[15px] font-extrabold tracking-wide">
                {ticket.shop_name}
              </h1>
              <p className="m-0 mb-0.5 text-center text-[11px]">
                {t('ereceipt:seller', { defaultValue: 'Sotuvchi: {{name}}', name: ticket.seller_name })}
              </p>
              {(ticket.header_extra || []).map((t, i) => (
                <p key={i} className="m-0 text-center text-[11px]">
                  {t}
                </p>
              ))}
              {ticket.customer_line ? (
                <p className="m-0 text-left text-[11px]">{ticket.customer_line}</p>
              ) : null}

              {ticket.show_items ? (
                <>
                  <hr className="my-1.5 border-0 border-t border-dashed border-black" />
                  <table className="w-full border-collapse text-[11px]">
                    <thead>
                      <tr className="border-b border-dashed border-black">
                        <th className="pb-1 text-left font-bold">{t('ereceipt:product', { defaultValue: 'Mahsulot' })}</th>
                        <th className="pb-1 text-right font-bold">{t('ereceipt:qty', { defaultValue: 'Soni' })}</th>
                        <th className="pb-1 text-right font-bold">{t('ereceipt:price', { defaultValue: 'Narxi' })}</th>
                        <th className="pb-1 text-right font-bold">{t('ereceipt:lineTotal', { defaultValue: 'Jami' })}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(ticket.items || []).map((it, i) => (
                        <tr key={i}>
                          <td className="py-0.5 pr-1 align-top break-words">{it.name}</td>
                          <td className="py-0.5 text-right align-top">{it.qty}</td>
                          <td className="py-0.5 text-right align-top">{it.price}</td>
                          <td className="py-0.5 text-right align-top font-bold">{it.total}</td>
                        </tr>
                      ))}
                      {!ticket.items?.length ? (
                        <tr>
                          <td colSpan={4} className="py-2 text-center text-slate-500">
                            {t('ereceipt:noItems', { defaultValue: 'Mahsulot yo‘q' })}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </>
              ) : null}

              {ticket.show_totals ? (
                <>
                  <hr className="my-1.5 border-0 border-t border-dashed border-black" />
                  <div className="flex justify-between text-[13px] font-extrabold">
                    <span>{t('ereceipt:grandTotal', { defaultValue: "JAMI TO'LOV:" })}</span>
                    <span>
                      {ticket.total} {t('ereceipt:sum', { defaultValue: "so'm" })}
                    </span>
                  </div>
                  <div className="mt-0.5 flex justify-between text-[11.5px]">
                    <span>{t('ereceipt:paymentType', { defaultValue: "To'lov turi:" })}</span>
                    <span className="font-bold">{ticket.payment_label}</span>
                  </div>
                  {ticket.discount ? (
                    <div className="flex justify-between text-[11.5px]">
                      <span>{t('ereceipt:discount', { defaultValue: 'Chegirma:' })}</span>
                      <span>
                        {ticket.discount} {t('ereceipt:sum', { defaultValue: "so'm" })}
                      </span>
                    </div>
                  ) : null}
                  {ticket.cash_amount ? (
                    <div className="flex justify-between text-[11.5px]">
                      <span>{t('ereceipt:cash', { defaultValue: 'Qabul qilindi:' })}</span>
                      <span>
                        {ticket.cash_amount} {t('ereceipt:sum', { defaultValue: "so'm" })}
                      </span>
                    </div>
                  ) : null}
                  {ticket.card_amount ? (
                    <div className="flex justify-between text-[11.5px]">
                      <span>{t('ereceipt:card', { defaultValue: 'Karta:' })}</span>
                      <span>
                        {ticket.card_amount} {t('ereceipt:sum', { defaultValue: "so'm" })}
                      </span>
                    </div>
                  ) : null}
                  {ticket.change_amount ? (
                    <div className="flex justify-between text-[11.5px] font-bold">
                      <span>{t('ereceipt:change', { defaultValue: 'Qaytim:' })}</span>
                      <span>
                        {ticket.change_amount} {t('ereceipt:sum', { defaultValue: "so'm" })}
                      </span>
                    </div>
                  ) : null}
                </>
              ) : null}

              <hr className="my-1.5 border-0 border-t border-dashed border-black" />
              <p className="m-0 text-center text-[12px] font-extrabold tracking-wide">
                {ticket.status_text}
              </p>
              {(ticket.footer_lines || []).map((t, i) => (
                <p key={i} className="m-0 mt-1 text-center text-[11px] font-semibold">
                  {t}
                </p>
              ))}
              {qrSrc || ticket.market_url ? (
                <div className="mt-2 text-center">
                  {ticket.qr_caption ? (
                    <p className="m-0 mb-1 text-[10.5px] font-semibold leading-snug">
                      {ticket.qr_caption}
                    </p>
                  ) : null}
                  {qrSrc ? (
                    <img
                      src={qrSrc}
                      alt="QR"
                      className="mx-auto mt-0.5 w-[42%] max-w-[160px]"
                      style={{ imageRendering: 'pixelated' }}
                    />
                  ) : ticket.market_url ? (
                    <p className="m-0 break-all text-[9px]">{ticket.market_url}</p>
                  ) : null}
                </div>
              ) : null}
              <hr className="mt-2 border-0 border-t-[1.5px] border-dashed border-black" />
            </>
          )}
        </div>
      </div>
      {preview ? (
        <p className="mt-2 text-center text-[11px] text-slate-500">
          {t('ereceipt:previewCaption', { defaultValue: 'Qoshida dizayn · {{mm}} mm', mm })}
        </p>
      ) : null}
    </div>
  )
}
