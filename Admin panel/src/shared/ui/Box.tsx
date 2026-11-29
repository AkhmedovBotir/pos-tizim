import type { ReactNode } from 'react'

type BoxProps = {
  children: ReactNode
  className?: string
  title?: string
  actions?: ReactNode
}

export function Box({ children, className = '', title, actions }: BoxProps) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm shadow-slate-200/60 transition-colors dark:border-[var(--color-border)] dark:bg-[var(--color-surface)] dark:shadow-black/30 ${className}`}
    >
      {(title || actions) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-3">
          {title ? (
            <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">{title}</h2>
          ) : (
            <span />
          )}
          {actions}
        </header>
      )}
      {children}
    </section>
  )
}
