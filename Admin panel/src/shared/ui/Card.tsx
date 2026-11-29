import type { ReactNode } from 'react'

type CardProps = {
  children: ReactNode
  className?: string
}

/** @deprecated Prefer Box — saqlangan moslashuv uchun */
export function Card({ children, className = '' }: CardProps) {
  return (
    <div
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-[var(--color-border)] dark:bg-[var(--color-surface)] dark:shadow-black/30 ${className}`}
    >
      {children}
    </div>
  )
}
