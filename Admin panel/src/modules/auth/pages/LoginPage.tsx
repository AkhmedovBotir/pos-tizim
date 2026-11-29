import { useEffect, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { LockKeyhole, ShieldAlert, X } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { consumeAuthFlash } from '@/shared/lib/authFlash'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { ThemeToggle } from '@/shared/theme/ThemeContext'

export function LoginPage() {
  const { t } = useTranslation('auth')
  const { admin, loading, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [snackbar, setSnackbar] = useState<string | null>(null)

  useEffect(() => {
    const fromState =
      location.state && typeof location.state === 'object' && 'authFlash' in location.state
        ? String((location.state as { authFlash?: unknown }).authFlash || '')
        : ''
    const fromFlash = consumeAuthFlash() || ''
    const msg = (fromState || fromFlash).trim()
    if (!msg) return
    setSnackbar(msg)
    navigate(location.pathname, { replace: true, state: null })
  }, [location.pathname, location.state, navigate])

  useEffect(() => {
    if (!snackbar) return
    const t = window.setTimeout(() => setSnackbar(null), 4500)
    return () => window.clearTimeout(t)
  }, [snackbar])

  if (!loading && admin) {
    return <Navigate to="/" replace />
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : t('invalidCredentials', { defaultValue: 'Login yoki parol noto‘g‘ri' }),
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[var(--color-bg)] px-4 py-8">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 70% 45% at 50% -10%, rgba(16,185,129,0.16), transparent 60%), radial-gradient(ellipse 50% 35% at 100% 100%, rgba(14,165,233,0.08), transparent)',
        }}
      />
      <div className="absolute right-4 top-4 z-10">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35, ease: 'easeOut' }}
        className="relative w-full max-w-md rounded-3xl border border-slate-200/90 bg-white p-7 shadow-xl shadow-slate-900/8 dark:border-[var(--color-border)] dark:bg-[var(--color-surface)] dark:shadow-black/55 sm:p-8"
      >
        <div className="mb-7 text-center">
          <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/35">
            <LockKeyhole size={26} />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            {t('adminLoginTitle', { defaultValue: 'Admin kirish' })}
          </h1>
          <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400">
            {t('adminLoginHint', {
              defaultValue: 'Platforma boshqaruvi uchun tizimga kiring',
            })}
          </p>
        </div>

        <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
          <Input
            label={t('username', { defaultValue: 'Username' })}
            name="username"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="admin"
            required
            autoComplete="username"
          />
          <Input
            label={t('password', { defaultValue: 'Parol' })}
            name="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            required
            autoComplete="current-password"
          />
          {error ? (
            <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </p>
          ) : null}
          <Button type="submit" className="mt-1 w-full" disabled={submitting}>
            {submitting
              ? t('loggingIn', { defaultValue: 'Kirilmoqda...' })
              : t('login', { defaultValue: 'Kirish' })}
          </Button>
        </form>
      </motion.div>

      {snackbar ? (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 flex max-w-sm items-start gap-3 rounded-xl border border-amber-200 bg-white px-4 py-3 shadow-2xl dark:border-amber-900/50 dark:bg-slate-900"
        >
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
            <ShieldAlert size={18} />
          </div>
          <div className="min-w-0 pt-0.5">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              {t('authNoticeTitle', { defaultValue: 'Avtorizatsiya' })}
            </p>
            <p className="mt-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400">{snackbar}</p>
          </div>
          <button
            type="button"
            onClick={() => setSnackbar(null)}
            className="ml-1 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800"
            aria-label={t('close', { defaultValue: 'Yopish' })}
          >
            <X size={14} />
          </button>
        </div>
      ) : null}
    </div>
  )
}
