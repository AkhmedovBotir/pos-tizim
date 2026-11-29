import { useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

type InputProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string
  error?: string
}

export function Input({ label, error, className = '', id, type, ...props }: InputProps) {
  const inputId = id ?? props.name ?? label
  const isPassword = type === 'password'
  const [visible, setVisible] = useState(false)
  const inputType = isPassword ? (visible ? 'text' : 'password') : type

  return (
    <label className="block space-y-1.5" htmlFor={inputId}>
      <span className="text-sm font-medium text-slate-700 dark:text-slate-300">{label}</span>
      <div className="relative">
        <input
          id={inputId}
          type={inputType}
          className={`w-full rounded-xl border bg-white px-3.5 py-2.5 text-sm text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/20 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-elevated)] dark:text-slate-100 dark:placeholder:text-slate-500 ${
            isPassword ? 'pr-11' : ''
          } ${error ? 'border-rose-400 dark:border-rose-500' : 'border-slate-200'} ${className}`}
          {...props}
        />
        {isPassword ? (
          <button
            type="button"
            tabIndex={-1}
            onClick={() => setVisible((v) => !v)}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[var(--color-surface-hover)] dark:hover:text-slate-200"
            aria-label={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
            title={visible ? 'Parolni yashirish' : 'Parolni ko‘rsatish'}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        ) : null}
      </div>
      {error ? <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span> : null}
    </label>
  )
}
