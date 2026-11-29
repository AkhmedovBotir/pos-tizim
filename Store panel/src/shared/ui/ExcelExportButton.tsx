import { useState } from 'react'
import { Download, FileSpreadsheet, Loader2 } from 'lucide-react'
import { api } from '@/shared/lib/api'
import { Button } from '@/shared/ui/Button'

type Phase = 'idle' | 'loading' | 'ready' | 'error'

type ExcelExportButtonProps = {
  scope: string
  filters?: Record<string, unknown>
  label?: string
  readyLabel?: string
  variant?: 'primary' | 'secondary' | 'ghost'
  className?: string
  disabled?: boolean
}

/**
 * Excel eksport: so‘rov → loading → tayyor bo‘lgach yuklab olish.
 */
export function ExcelExportButton({
  scope,
  filters = {},
  label = 'Excel eksport',
  readyLabel = 'Yuklab olish',
  variant = 'secondary',
  className = '',
  disabled = false,
}: ExcelExportButtonProps) {
  const [phase, setPhase] = useState<Phase>('idle')
  const [exportId, setExportId] = useState<string | null>(null)
  const [fileName, setFileName] = useState<string | null>(null)
  const [error, setError] = useState('')

  const reset = () => {
    setPhase('idle')
    setExportId(null)
    setFileName(null)
    setError('')
  }

  const requestExport = async () => {
    setPhase('loading')
    setError('')
    try {
      const res = await api.createExport({ scope, filters })
      if (res.status === 'failed') {
        setPhase('error')
        setError(res.error_message || 'Eksport muvaffaqiyatsiz')
        return
      }
      setExportId(res.id)
      setFileName(res.file_name)
      setPhase('ready')
    } catch (err) {
      setPhase('error')
      setError(err instanceof Error ? err.message : 'Eksport xatosi')
    }
  }

  const download = async () => {
    if (!exportId) return
    setPhase('loading')
    try {
      await api.downloadExport(exportId, fileName || undefined)
      reset()
    } catch (err) {
      setPhase('ready')
      setError(err instanceof Error ? err.message : 'Yuklab olish xatosi')
    }
  }

  if (phase === 'ready') {
    return (
      <div className="inline-flex flex-col items-stretch gap-1">
        <Button
          type="button"
          variant="primary"
          className={className}
          disabled={disabled}
          onClick={() => void download()}
        >
          <Download size={15} />
          {readyLabel}
        </Button>
        <button
          type="button"
          onClick={reset}
          className="text-[10px] text-slate-400 hover:text-slate-600"
        >
          Bekor / yangi so‘rov
        </button>
      </div>
    )
  }

  if (phase === 'loading') {
    return (
      <Button type="button" variant={variant} className={className} disabled>
        <Loader2 size={15} className="animate-spin" />
        Tayyorlanmoqda...
      </Button>
    )
  }

  return (
    <div className="inline-flex flex-col items-stretch gap-1">
      <Button
        type="button"
        variant={variant}
        className={className}
        disabled={disabled}
        onClick={() => void requestExport()}
      >
        <FileSpreadsheet size={15} />
        {label}
      </Button>
      {phase === 'error' && error ? (
        <p className="max-w-[14rem] text-[10px] text-rose-600">{error}</p>
      ) : null}
    </div>
  )
}
