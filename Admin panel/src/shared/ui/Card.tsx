import type { ReactNode } from 'react'

type CardProps = {
  children: ReactNode
  className?: string
}

/** @deprecated Prefer Box — saqlangan moslashuv uchun */
export function Card({ children, className = '' }: CardProps) {
  return (
    <div className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm ${className}`}>
      {children}
    </div>
  )
}
