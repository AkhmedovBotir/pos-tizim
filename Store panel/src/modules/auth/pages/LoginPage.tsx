import { useState, type FormEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Store } from 'lucide-react'
import { useAuth } from '@/shared/auth/AuthContext'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { PhoneInput } from '@/shared/ui/PhoneInput'
import { ThemeToggle } from '@/shared/theme/ThemeContext'

export function LoginPage() {
  const { tenant, loading, login } = useAuth()
  const navigate = useNavigate()
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (!loading && tenant) return <Navigate to="/" replace />

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      await login(phone.trim(), password)
      navigate('/', { replace: true })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Login xato')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="relative grid min-h-screen place-items-center px-4 py-8 pt-safe pb-safe">
      <div className="absolute right-4 top-4 pt-safe">
        <ThemeToggle />
      </div>

      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md"
      >
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-600 text-white shadow-lg shadow-emerald-600/30">
            <Store size={22} />
          </div>
          <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-100">Savdo paneli</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Xodim yoki do‘kon telefoni va paroli bilan kiring
          </p>
        </div>

        <Box>
          <form className="space-y-4" onSubmit={(e) => void onSubmit(e)}>
            <PhoneInput
              label="Telefon"
              name="phone"
              value={phone}
              onChange={setPhone}
              required
            />
            <Input
              label="Parol"
              name="password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
            {error ? (
              <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">{error}</p>
            ) : null}
            <Button type="submit" className="w-full" disabled={submitting}>
              {submitting ? 'Kirilmoqda...' : 'Kirish'}
            </Button>
          </form>
        </Box>
      </motion.div>
    </div>
  )
}
