import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode, Html5QrcodeSupportedFormats } from 'html5-qrcode'
import {
  Camera,
  CheckCircle2,
  FlipHorizontal,
  Loader2,
  Package,
  Volume2,
  VolumeX,
  X,
  Zap,
  ZapOff,
  AlertTriangle,
} from 'lucide-react'
import { Haptics, ImpactStyle } from '@capacitor/haptics'

export interface ScanResultFeedback {
  success: boolean
  title?: string
  message?: string
  code?: string
}

interface BarcodeCameraScannerModalProps {
  isOpen: boolean
  onClose: () => void
  onScan: (code: string) => Promise<ScanResultFeedback>
}

// Pleasant POS beep via Web Audio API
function playBeepSound() {
  try {
    const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioContextClass) return
    const ctx = new AudioContextClass()
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = 'sine'
    osc.frequency.setValueAtTime(880, ctx.currentTime) // A5 note
    gain.gain.setValueAtTime(0.18, ctx.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.14)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    osc.stop(ctx.currentTime + 0.14)
  } catch {
    // ignore
  }
}

export function BarcodeCameraScannerModal({
  isOpen,
  onClose,
  onScan,
}: BarcodeCameraScannerModalProps) {
  const [cameras, setCameras] = useState<{ id: string; label: string }[]>([])
  const [selectedCameraId, setSelectedCameraId] = useState<string>('')
  const [scanning, setScanning] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string>('')
  const [processing, setProcessing] = useState(false)
  const [torchOn, setTorchOn] = useState(false)
  const [hasTorch, setHasTorch] = useState(false)
  const [soundEnabled, setSoundEnabled] = useState(true)
  const [lastFeedback, setLastFeedback] = useState<ScanResultFeedback | null>(null)
  const [sessionCount, setSessionCount] = useState(0)

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null)
  const lastScannedRef = useRef<{ code: string; time: number }>({ code: '', time: 0 })
  const isProcessingRef = useRef(false)
  const readerElementId = 'pos-camera-barcode-reader'

  // Initialize camera & scanner
  useEffect(() => {
    if (!isOpen) return

    let isMounted = true
    setErrorMsg('')
    setLastFeedback(null)
    setSessionCount(0)

    const initScanner = async () => {
      try {
        const devices = await Html5Qrcode.getCameras()
        if (!isMounted) return

        if (!devices || devices.length === 0) {
          setErrorMsg('Qurilmada kamera topilmadi yoki ruxsat berilmadi')
          return
        }

        setCameras(devices)
        // Prefer back / environment camera
        const backCamera =
          devices.find((d) => /back|rear|environment|orqa/i.test(d.label)) ||
          devices[devices.length - 1]
        const camId = backCamera ? backCamera.id : devices[0].id
        setSelectedCameraId(camId)

        await startScanner(camId)
      } catch (err) {
        if (!isMounted) return
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Kamerani ishga tushirib bo‘lmadi. Brauzerda kamera ruxsatini tekshiring.',
        )
      }
    }

    void initScanner()

    return () => {
      isMounted = false
      void stopScanner()
    }
  }, [isOpen])

  const startScanner = async (cameraId: string) => {
    try {
      await stopScanner()

      const scanner = new Html5Qrcode(readerElementId, {
        verbose: false,
        formatsToSupport: [
          Html5QrcodeSupportedFormats.EAN_13,
          Html5QrcodeSupportedFormats.EAN_8,
          Html5QrcodeSupportedFormats.CODE_128,
          Html5QrcodeSupportedFormats.CODE_39,
          Html5QrcodeSupportedFormats.CODE_93,
          Html5QrcodeSupportedFormats.UPC_A,
          Html5QrcodeSupportedFormats.UPC_E,
          Html5QrcodeSupportedFormats.QR_CODE,
          Html5QrcodeSupportedFormats.DATA_MATRIX,
          Html5QrcodeSupportedFormats.ITF,
        ],
      })
      html5QrCodeRef.current = scanner

      const config = {
        fps: 15,
        qrbox: (viewfinderWidth: number, viewfinderHeight: number) => {
          const minEdge = Math.min(viewfinderWidth, viewfinderHeight)
          const qrboxSize = Math.floor(minEdge * 0.75)
          return {
            width: Math.max(200, Math.min(320, qrboxSize)),
            height: Math.max(160, Math.min(240, Math.floor(qrboxSize * 0.75))),
          }
        },
        aspectRatio: 1.0,
      }

      await scanner.start(
        cameraId ? { deviceId: { exact: cameraId } } : { facingMode: 'environment' },
        config,
        (decodedText) => {
          void handleDecoded(decodedText)
        },
        () => {
          // scanner progress, ignore minor scan errors
        },
      )

      setScanning(true)

      // Check torch support
      try {
        const capabilities = scanner.getRunningTrackCapabilities() as { torch?: boolean } | undefined
        if (capabilities && capabilities.torch) {
          setHasTorch(true)
        } else {
          setHasTorch(false)
        }
      } catch {
        setHasTorch(false)
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Kamerani ochib bo‘lmadi. Boshqa ilova kameradan foydalanmayotganini tekshiring.',
      )
      setScanning(false)
    }
  }

  const stopScanner = async () => {
    const scanner = html5QrCodeRef.current
    if (scanner) {
      try {
        if (scanner.isScanning) {
          await scanner.stop()
        }
        scanner.clear()
      } catch {
        // ignore
      }
      html5QrCodeRef.current = null
    }
    setScanning(false)
    setTorchOn(false)
  }

  const handleDecoded = async (rawCode: string) => {
    const code = rawCode.trim()
    if (!code) return

    const now = Date.now()
    // Debounce duplicate scans within 1.8 seconds
    if (
      isProcessingRef.current ||
      (lastScannedRef.current.code === code && now - lastScannedRef.current.time < 1800)
    ) {
      return
    }

    lastScannedRef.current = { code, time: now }
    isProcessingRef.current = true
    setProcessing(true)

    // Trigger haptics & audio
    try {
      void Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {
        if (navigator.vibrate) {
          navigator.vibrate([60, 40, 60])
        }
      })
    } catch {
      // ignore
    }

    if (soundEnabled) {
      playBeepSound()
    }

    try {
      const result = await onScan(code)
      setLastFeedback(result)
      if (result.success) {
        setSessionCount((prev) => prev + 1)
      }
    } catch (err) {
      setLastFeedback({
        success: false,
        code,
        message: err instanceof Error ? err.message : 'Qidiruvda xatolik',
      })
    } finally {
      setProcessing(false)
      setTimeout(() => {
        isProcessingRef.current = false
      }, 800)
    }
  }

  const toggleTorch = async () => {
    const scanner = html5QrCodeRef.current
    if (!scanner || !scanner.isScanning) return
    const next = !torchOn
    try {
      await scanner.applyVideoConstraints({
        advanced: [{ torch: next } as MediaTrackConstraintSet],
      })
      setTorchOn(next)
    } catch {
      // ignore
    }
  }

  const switchCamera = async () => {
    if (cameras.length <= 1) return
    const currentIndex = cameras.findIndex((c) => c.id === selectedCameraId)
    const nextIndex = (currentIndex + 1) % cameras.length
    const nextCamera = cameras[nextIndex]
    setSelectedCameraId(nextCamera.id)
    await startScanner(nextCamera.id)
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-0 sm:p-4 animate-in fade-in duration-200">
      <div className="relative flex flex-col h-full w-full sm:h-auto sm:max-h-[92vh] sm:max-w-md sm:rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden text-white">
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3 bg-slate-900/90 border-b border-slate-800 z-10 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/20 text-emerald-400">
              <Camera size={18} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-white leading-tight">
                Kamera skaner
              </h3>
              <p className="text-[11px] text-slate-400">
                Shtrix-kod yoki QR kodni skanerlang
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            {/* Sound toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((v) => !v)}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
              title={soundEnabled ? 'Ovozni o‘chirish' : 'Ovozni yoqish'}
            >
              {soundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>

            {/* Flashlight toggle */}
            {hasTorch && (
              <button
                type="button"
                onClick={() => void toggleTorch()}
                className={`p-2 rounded-lg transition ${
                  torchOn
                    ? 'text-amber-400 bg-amber-500/20'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800'
                }`}
                title="Chiroqni yoqish / o‘chirish"
              >
                {torchOn ? <Zap size={18} /> : <ZapOff size={18} />}
              </button>
            )}

            {/* Switch camera */}
            {cameras.length > 1 && (
              <button
                type="button"
                onClick={() => void switchCamera()}
                className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition"
                title="Kamerani almashtirish (old/orqa)"
              >
                <FlipHorizontal size={18} />
              </button>
            )}

            {/* Close button */}
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition ml-1"
              title="Yopish"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* Video Viewport Area */}
        <div className="relative flex-1 min-h-[300px] sm:min-h-[380px] bg-black flex items-center justify-center overflow-hidden">
          {/* HTML5 QR Code Container */}
          <div
            id={readerElementId}
            className="w-full h-full [&>video]:w-full [&>video]:h-full [&>video]:object-cover"
          />

          {/* Futuristic Laser Frame Overlay */}
          {scanning && !errorMsg && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
              <div className="relative w-64 h-48 sm:w-72 sm:h-52 rounded-xl">
                {/* 4 Corner Markers */}
                <div className="absolute top-0 left-0 w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
                <div className="absolute top-0 right-0 w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
                <div className="absolute bottom-0 left-0 w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
                <div className="absolute bottom-0 right-0 w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />

                {/* Animated Green Scanning Line */}
                <div className="absolute left-1 right-1 top-1 h-0.5 bg-linear-to-r from-transparent via-emerald-400 to-transparent shadow-[0_0_12px_#34d399] animate-bounce duration-1000" />

                {/* Subtitle inside frame */}
                <div className="absolute -bottom-8 left-0 right-0 text-center">
                  <span className="inline-block bg-black/60 backdrop-blur-xs text-slate-200 text-xs px-2.5 py-1 rounded-full font-medium border border-white/10">
                    Shtrix-kodni ramka ichiga qarating
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Processing loader */}
          {processing && (
            <div className="absolute inset-0 bg-black/50 backdrop-blur-xs flex flex-col items-center justify-center gap-2 z-20">
              <Loader2 size={36} className="animate-spin text-emerald-400" />
              <span className="text-sm font-semibold text-white">
                Mahsulot qidirilmoqda...
              </span>
            </div>
          )}

          {/* Error Message */}
          {errorMsg && (
            <div className="absolute inset-0 p-6 flex flex-col items-center justify-center text-center bg-slate-900 z-20">
              <div className="h-12 w-12 rounded-full bg-red-500/20 text-red-400 flex items-center justify-center mb-3">
                <AlertTriangle size={24} />
              </div>
              <h4 className="text-base font-bold text-white mb-1">
                Kameraga ulanib bo‘lmadi
              </h4>
              <p className="text-xs text-slate-400 max-w-xs mb-5">
                {errorMsg}
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setErrorMsg('')
                    if (selectedCameraId) void startScanner(selectedCameraId)
                  }}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg transition"
                >
                  Qayta urinish
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg transition"
                >
                  Yopish
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Feedback and Status */}
        <div className="p-3 bg-slate-900 border-t border-slate-800 flex flex-col gap-2 shrink-0">
          {/* Result Alert Pill */}
          {lastFeedback ? (
            <div
              className={`flex items-start gap-2.5 p-2.5 rounded-xl border text-xs transition animate-in fade-in slide-in-from-bottom-2 ${
                lastFeedback.success
                  ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-500/40 text-rose-200'
              }`}
            >
              {lastFeedback.success ? (
                <CheckCircle2
                  size={16}
                  className="text-emerald-400 shrink-0 mt-0.5"
                />
              ) : (
                <AlertTriangle
                  size={16}
                  className="text-rose-400 shrink-0 mt-0.5"
                />
              )}
              <div className="flex-1 min-w-0">
                <div className="font-bold truncate">
                  {lastFeedback.title || (lastFeedback.success ? 'Mahsulot topildi!' : 'Topilmadi')}
                </div>
                {lastFeedback.message && (
                  <div className="text-[11px] opacity-80 mt-0.5 break-all">
                    {lastFeedback.message}
                  </div>
                )}
              </div>
              {lastFeedback.code && (
                <span className="font-mono text-[10px] bg-white/10 px-1.5 py-0.5 rounded text-slate-300 shrink-0">
                  {lastFeedback.code}
                </span>
              )}
            </div>
          ) : (
            <div className="flex items-center justify-between text-xs text-slate-400 px-1">
              <span>Skaner faol holatda</span>
              <span>Ketma-ket skanerlash mumkin</span>
            </div>
          )}

          {/* Action Footer */}
          <div className="flex items-center gap-2 pt-1">
            <div className="flex items-center gap-1.5 text-xs text-slate-300 font-medium px-2 py-1.5 rounded-lg bg-slate-800/80 shrink-0">
              <Package size={14} className="text-emerald-400" />
              <span>Qo‘shildi:</span>
              <strong className="text-emerald-400">{sessionCount} ta</strong>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.98] text-white text-xs font-bold transition text-center shadow-md shadow-emerald-900/30"
            >
              Savatga o‘tish (Yakunlash)
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

