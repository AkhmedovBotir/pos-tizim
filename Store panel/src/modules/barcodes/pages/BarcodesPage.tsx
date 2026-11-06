import { useState } from 'react'
import { Navigate } from 'react-router-dom'
import { Printer, RefreshCw } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'

const MODULE_ID = '19'

export function BarcodesPage() {
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)

  const [barcode, setBarcode] = useState('4780012345678')
  const [productName, setProductName] = useState('Coca-Cola 1.5L')
  const [price, setPrice] = useState('12000')
  const [format, setFormat] = useState<'EAN13' | 'CODE128'>('EAN13')
  const [labelSize, setLabelSize] = useState('58x40')
  const [copies, setCopies] = useState(1)

  if (!allowed) return <Navigate to="/" replace />

  const generateRandom = () => {
    const prefix = '478'
    let rest = ''
    for (let i = 0; i < 9; i++) {
      rest += Math.floor(Math.random() * 10)
    }
    // simple checksum digit
    let sum = 0
    const str = prefix + rest
    for (let i = 0; i < str.length; i++) {
      const n = parseInt(str[i], 10)
      sum += i % 2 === 0 ? n : n * 3
    }
    const check = (10 - (sum % 10)) % 10
    setBarcode(str + check)
  }

  const handlePrint = () => {
    window.print()
  }

  return (
    <PageShell
      title="Shtrix-kod generator va etiketka"
      description="Mahsulotlar uchun shtrix-kod yaratish, etiketka shablonlari va chop etish."
    >
      <div className="grid gap-4 lg:grid-cols-12 items-start">
        {/* Parametrlar */}
        <div className="lg:col-span-6 space-y-3">
          <Box title="Etiketka ma’lumotlari">
            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-600 font-medium">Mahsulot nomi</label>
                <input
                  value={productName}
                  onChange={(e) => setProductName(e.target.value)}
                  placeholder="Mahsulot nomini kiriting..."
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-slate-600 font-medium">Narxi (so‘m)</label>
                <input
                  type="number"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="text-slate-600 font-medium">Shtrix-kod (Barcode)</label>
                  <button
                    type="button"
                    onClick={generateRandom}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 hover:text-emerald-700"
                  >
                    <RefreshCw size={12} /> Yangi kod yaratish
                  </button>
                </div>
                <input
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-sm font-mono font-bold tracking-wider outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-600 font-medium">Format</label>
                  <select
                    value={format}
                    onChange={(e) => setFormat(e.target.value as 'EAN13' | 'CODE128')}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="EAN13">EAN-13 (Standart)</option>
                    <option value="CODE128">Code 128 (Matnli/Sonli)</option>
                  </select>
                </div>
                <div>
                  <label className="text-slate-600 font-medium">Etiketka o‘lchami</label>
                  <select
                    value={labelSize}
                    onChange={(e) => setLabelSize(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold outline-none focus:border-emerald-500 bg-white"
                  >
                    <option value="58x40">58 × 40 mm (Katta)</option>
                    <option value="40x30">40 × 30 mm (O‘rtacha)</option>
                    <option value="30x20">30 × 20 mm (Kichik)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-slate-600 font-medium">Nusxalar soni</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={copies}
                  onChange={(e) => setCopies(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="mt-1 w-full rounded-lg border border-slate-200 p-2 text-xs font-semibold outline-none focus:border-emerald-500"
                />
              </div>

              <Button
                type="button"
                onClick={handlePrint}
                className="w-full !h-10 mt-2 flex items-center justify-center gap-2 font-bold"
              >
                <Printer size={16} /> Etiketkani chop etish ({copies} ta)
              </Button>
            </div>
          </Box>
        </div>

        {/* Etiketka ko'rinishi (Preview) */}
        <div className="lg:col-span-6 space-y-3">
          <Box title="Etiketka ko‘rinishi (Live Preview)">
            <div className="flex flex-col items-center justify-center p-6 bg-slate-100 rounded-xl min-h-[300px]">
              <div
                className="bg-white border-2 border-dashed border-slate-300 p-4 rounded-lg shadow-sm flex flex-col items-center text-center justify-between"
                style={{
                  width: labelSize === '58x40' ? '240px' : labelSize === '40x30' ? '190px' : '150px',
                  minHeight: labelSize === '58x40' ? '170px' : labelSize === '40x30' ? '135px' : '100px',
                }}
              >
                <p className="text-xs font-bold text-slate-800 line-clamp-1">{productName || 'Mahsulot'}</p>
                <p className="text-sm font-black text-emerald-800 mt-1">
                  {Number(price || 0).toLocaleString('uz-UZ')} so‘m
                </p>

                {/* Simulated barcode stripes */}
                <div className="my-2 flex items-center justify-center gap-[2px] h-10 w-full px-2">
                  {Array.from({ length: 38 }).map((_, i) => (
                    <div
                      key={i}
                      className="bg-slate-900 h-full"
                      style={{
                        width: i % 4 === 0 ? '3px' : i % 2 === 0 ? '1px' : '2px',
                      }}
                    />
                  ))}
                </div>

                <p className="text-[11px] font-mono font-bold tracking-widest text-slate-700">
                  {barcode || '0000000000000'}
                </p>
              </div>

              <p className="text-xs text-slate-400 mt-3">
                O‘lcham: {labelSize} mm · Format: {format}
              </p>
            </div>
          </Box>
        </div>
      </div>
    </PageShell>
  )
}
