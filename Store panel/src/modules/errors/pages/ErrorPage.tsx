import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  ArrowLeft,
  Home,
  Lock,
  LogIn,
  ServerCrash,
  ShieldOff,
  TriangleAlert,
} from 'lucide-react'
import { Button } from '@/shared/ui/Button'

export type ErrorCode = 401 | 403 | 404 | 500

const COPY: Record<
  ErrorCode,
  {
    title: string
    description: string
    hint: string
    Icon: typeof Lock
    accent: string
  }
> = {
  401: {
    title: 'Avtorizatsiya talab qilinadi',
    description: 'Sessiya tugagan yoki tizimga kirmagansiz. Davom etish uchun qayta kiring.',
    hint: '401 Unauthorized',
    Icon: Lock,
    accent: 'from-amber-500/15 to-orange-500/5 text-amber-800 border-amber-200',
  },
  403: {
    title: 'Ruxsat yo‘q',
    description:
      'Bu sahifa yoki amalga kirish uchun sizda yetarli huquq yo‘q. Do‘kon va xodim modullari Admin / Xodimlar da ochilganini tekshiring.',
    hint: '403 Forbidden',
    Icon: ShieldOff,
    accent: 'from-rose-500/15 to-pink-500/5 text-rose-800 border-rose-200',
  },
  404: {
    title: 'Sahifa topilmadi',
    description: 'Qidirilgan manzil mavjud emas yoki ko‘chirilgan bo‘lishi mumkin.',
    hint: '404 Not Found',
    Icon: TriangleAlert,
    accent: 'from-sky-500/15 to-cyan-500/5 text-sky-900 border-sky-200',
  },
  500: {
    title: 'Server xatosi',
    description: 'Ichki xatolik yuz berdi. Bir ozdan keyin qayta urinib ko‘ring.',
    hint: '500 Internal Server Error',
    Icon: ServerCrash,
    accent: 'from-slate-500/15 to-slate-500/5 text-slate-800 border-slate-200',
  },
}

export function ErrorPage({ code }: { code: ErrorCode }) {
  const meta = COPY[code]
  const Icon = meta.Icon

  return (
    <div className="relative grid min-h-dvh place-items-center overflow-hidden bg-[var(--color-bg)] px-4 py-10 pt-safe pb-safe">
      <div
        className="pointer-events-none absolute inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(ellipse 80% 50% at 50% -20%, rgba(16,185,129,0.18), transparent), radial-gradient(ellipse 60% 40% at 100% 100%, rgba(14,165,233,0.12), transparent)',
        }}
      />
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.35 }}
        className={`relative w-full max-w-lg rounded-3xl border bg-gradient-to-br p-8 shadow-sm ${meta.accent}`}
      >
        <div className="mb-6 flex items-start justify-between gap-4">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-white/80 text-current shadow-sm">
            <Icon size={28} />
          </span>
          <p className="font-mono text-4xl font-black tracking-tight opacity-80">{code}</p>
        </div>

        <p className="text-xs font-semibold uppercase tracking-wider opacity-70">{meta.hint}</p>
        <h1 className="mt-2 text-2xl font-bold text-slate-900">{meta.title}</h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">{meta.description}</p>

        <div className="mt-8 flex flex-wrap gap-2">
          {code === 401 ? (
            <Link to="/login">
              <Button type="button">
                <LogIn size={16} />
                Kirish
              </Button>
            </Link>
          ) : (
            <Link to="/">
              <Button type="button">
                <Home size={16} />
                Bosh sahifa
              </Button>
            </Link>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => window.history.back()}
          >
            <ArrowLeft size={16} />
            Orqaga
          </Button>
        </div>

        <p className="mt-6 text-[11px] text-slate-500">
          Ko‘rish: <code className="rounded bg-white/70 px-1.5 py-0.5">/{code}</code>
        </p>
      </motion.div>
    </div>
  )
}

export function UnauthorizedPage() {
  return <ErrorPage code={401} />
}
export function ForbiddenPage() {
  return <ErrorPage code={403} />
}
export function NotFoundPage() {
  return <ErrorPage code={404} />
}
export function ServerErrorPage() {
  return <ErrorPage code={500} />
}
