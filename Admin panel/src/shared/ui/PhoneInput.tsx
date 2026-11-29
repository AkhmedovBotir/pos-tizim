import type { InputHTMLAttributes } from 'react'

export interface PhoneInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'size'> {
  label?: string
  error?: string
  value?: string
  onChange?: (value: string) => void
  size?: 'sm' | 'md'
}

export function extractPhoneDigits(value: string | null | undefined): string {
  if (!value) return ''
  let str = String(value).trim()

  if (str.startsWith('+998')) {
    str = str.slice(4)
  } else if (str.startsWith('+')) {
    str = str.slice(1)
  } else if (str.startsWith('998') && str.replace(/\D/g, '').length > 9) {
    const allDigits = str.replace(/\D/g, '')
    return allDigits.slice(3, 12)
  }

  const digits = str.replace(/\D/g, '')
  return digits.slice(0, 9)
}

export function formatPhoneDigits(digits: string): string {
  const clean = digits.replace(/\D/g, '').slice(0, 9)
  if (!clean) return ''
  const parts: string[] = []
  if (clean.length > 0) parts.push(clean.slice(0, 2))
  if (clean.length > 2) parts.push(clean.slice(2, 5))
  if (clean.length > 5) parts.push(clean.slice(5, 7))
  if (clean.length > 7) parts.push(clean.slice(7, 9))
  return parts.join(' ')
}

export function PhoneInput({
  label,
  error,
  value = '',
  onChange,
  className = '',
  id,
  placeholder = '90 123 45 67',
  disabled,
  required,
  size = 'md',
  ...props
}: PhoneInputProps) {
  const inputId = id ?? props.name ?? label
  const digits = extractPhoneDigits(value)
  const displayValue = formatPhoneDigits(digits)
  const isSmall = size === 'sm' || className.includes('!text-xs') || className.includes('text-xs')

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const rawVal = e.target.value
    const newDigits = extractPhoneDigits(rawVal)
    if (!newDigits) {
      onChange?.('')
    } else {
      onChange?.(`+998${newDigits}`)
    }
  }

  return (
    <label className="block space-y-1.5" htmlFor={inputId}>
      {label ? (
        <span className={`block font-medium text-slate-700 dark:text-slate-300 ${isSmall ? 'text-xs' : 'text-sm'}`}>
          {label}
          {required ? <span className="ml-1 text-rose-500">*</span> : null}
        </span>
      ) : null}
      <div
        className={`flex items-center overflow-hidden border bg-white transition focus-within:border-emerald-500 focus-within:ring-2 focus-within:ring-emerald-500/20 dark:border-[var(--color-border)] dark:bg-[var(--color-surface-elevated)] ${
          isSmall ? 'rounded-lg text-xs' : 'rounded-xl text-sm'
        } ${error ? 'border-rose-400 dark:border-rose-500' : 'border-slate-200'} ${
          disabled ? 'opacity-60 cursor-not-allowed bg-slate-50 dark:bg-[var(--color-surface-hover)]' : ''
        }`}
      >
        <span
          className={`inline-flex shrink-0 items-center border-r border-slate-200 bg-slate-50 font-semibold text-slate-700 select-none dark:border-[var(--color-border)] dark:bg-[var(--color-surface-hover)] dark:text-slate-300 ${
            isSmall ? 'px-2 py-1 text-xs' : 'px-3.5 py-2.5 text-sm'
          }`}
        >
          +998
        </span>
        <input
          id={inputId}
          type="tel"
          inputMode="numeric"
          autoComplete="tel-national"
          disabled={disabled}
          required={required}
          value={displayValue}
          onChange={handleChange}
          placeholder={placeholder}
          className={`w-full bg-transparent font-medium text-slate-900 tracking-wide outline-none placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 dark:text-slate-100 dark:placeholder:text-slate-500 disabled:cursor-not-allowed ${
            isSmall ? 'px-2 py-1 text-xs' : 'px-3.5 py-2.5 text-sm'
          } ${className}`}
          {...props}
        />
      </div>
      {error ? <span className="text-xs text-rose-600 dark:text-rose-400">{error}</span> : null}
    </label>
  )
}
