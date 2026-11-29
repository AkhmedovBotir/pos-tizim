import { useEffect, useState } from 'react'
import { Bot, Pencil, Plus, Shield, Trash2 } from 'lucide-react'
import {
  api,
  type PlatformAgentSettings,
  type Role,
} from '@/shared/lib/api'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { RoleFormModal } from '@/modules/settings/components/RoleFormModal'
import { RoleDeleteModal } from '@/modules/settings/components/RoleDeleteModal'
import { useTranslation } from 'react-i18next'

export function SettingsPage() {
  const { t } = useTranslation('common')

  const [roles, setRoles] = useState<Role[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Role | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState<Role | null>(null)

  const [agent, setAgent] = useState<PlatformAgentSettings | null>(null)
  const [agentLoading, setAgentLoading] = useState(true)
  const [agentError, setAgentError] = useState('')
  const [agentInfo, setAgentInfo] = useState('')
  const [agentSaving, setAgentSaving] = useState(false)
  const [botToken, setBotToken] = useState('')
  const [ovozKey, setOvozKey] = useState('')
  const [ovozSecret, setOvozSecret] = useState('')
  const [botActive, setBotActive] = useState(false)

  const load = async () => {
    setLoading(true)
    setError('')
    try {
      setRoles(await api.listRoles())
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  }

  const loadAgent = async () => {
    setAgentLoading(true)
    setAgentError('')
    try {
      const s = await api.getPlatformAgentSettings()
      setAgent(s)
      setBotActive(Boolean(s.agent_bot_active))
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Agent sozlamalari yuklanmadi')
    } finally {
      setAgentLoading(false)
    }
  }

  useEffect(() => {
    void load()
    void loadAgent()
  }, [])

  const openCreate = () => {
    setEditing(null)
    setFormOpen(true)
  }

  const openEdit = (item: Role) => {
    setEditing(item)
    setFormOpen(true)
  }

  const openDelete = (item: Role) => {
    setDeleting(item)
    setDeleteOpen(true)
  }

  const saveAgent = async () => {
    setAgentSaving(true)
    setAgentError('')
    setAgentInfo('')
    try {
      const payload: Parameters<typeof api.updatePlatformAgentSettings>[0] = {
        agent_bot_active: botActive,
      }
      if (botToken.trim()) payload.agent_bot_token = botToken.trim()
      if (ovozKey.trim()) payload.ovozai_api_key = ovozKey.trim()
      if (ovozSecret.trim()) payload.ovozai_webhook_secret = ovozSecret.trim()
      const s = await api.updatePlatformAgentSettings(payload)
      setAgent(s)
      setBotToken('')
      setOvozKey('')
      setOvozSecret('')
      setAgentInfo('Saqlandi')
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setAgentSaving(false)
    }
  }

  const verifyBot = async () => {
    setAgentSaving(true)
    setAgentError('')
    setAgentInfo('')
    try {
      const res = await api.verifyPlatformAgentBot()
      if (res.ok) {
        setAgentInfo(`Bot ulandi: @${res.username || '—'}`)
        await loadAgent()
      } else {
        setAgentError(res.detail || 'Tekshiruv muvaffaqiyatsiz')
      }
    } catch (err) {
      setAgentError(err instanceof Error ? err.message : 'Tekshiruv xatosi')
    } finally {
      setAgentSaving(false)
    }
  }

  return (
    <PageShell
      title="Sozlamalar"
      description="Platforma rollari va Agent bot / OvozAI."
      actions={
        <Button onClick={openCreate}>
          <Plus size={16} />
          Yangi rol
        </Button>
      }
    >
      <Box title="Agent bot / OvozAI" actions={<Bot size={18} className="text-teal-600" />}>
        {agentLoading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {agentError ? <p className="mb-2 text-sm text-rose-600">{agentError}</p> : null}
        {agentInfo ? <p className="mb-2 text-sm text-emerald-700">{agentInfo}</p> : null}

        {!agentLoading ? (
          <div className="space-y-4">
            <label className="flex items-center gap-2 text-sm text-slate-700">
              <input
                type="checkbox"
                checked={botActive}
                onChange={(e) => setBotActive(e.target.checked)}
              />
              Agent bot faol (polling)
            </label>

            <div className="grid gap-3 md:grid-cols-2">
              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">Telegram bot token</span>
                <input
                  type="password"
                  value={botToken}
                  onChange={(e) => setBotToken(e.target.value)}
                  placeholder={
                    agent?.agent_bot_token_set
                      ? `Mavjud: ${agent.agent_bot_token_masked || '***'}`
                      : '123456:AA...'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
                {agent?.agent_bot_username ? (
                  <span className="mt-1 block text-xs text-slate-500">@{agent.agent_bot_username}</span>
                ) : null}
              </label>

              <label className="block text-sm">
                <span className="mb-1 block text-slate-600">OvozAI API key</span>
                <input
                  type="password"
                  value={ovozKey}
                  onChange={(e) => setOvozKey(e.target.value)}
                  placeholder={
                    agent?.ovozai_api_key_set
                      ? `Mavjud: ${agent.ovozai_api_key_masked || '***'}`
                      : 'ovz_...'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>

              <label className="block text-sm md:col-span-2">
                <span className="mb-1 block text-slate-600">OvozAI webhook secret</span>
                <input
                  type="password"
                  value={ovozSecret}
                  onChange={(e) => setOvozSecret(e.target.value)}
                  placeholder={
                    agent?.ovozai_webhook_secret_set ? 'Mavjud (yashirin)' : 'whsec_...'
                  }
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button disabled={agentSaving} onClick={() => void saveAgent()}>
                Saqlash
              </Button>
              <Button
                variant="secondary"
                disabled={agentSaving || !agent?.agent_bot_token_set}
                onClick={() => void verifyBot()}
              >
                Botni tekshirish
              </Button>
            </div>
          </div>
        ) : null}
      </Box>

      <Box title="Rollar ro‘yxati" actions={<Shield size={18} className="text-emerald-600" />}>
        {loading ? <p className="text-sm text-slate-500">{t('common:loading')}</p> : null}
        {error ? <p className="text-sm text-rose-600">{error}</p> : null}

        {!loading && !error ? (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-500">
                  <th className="px-2 py-3 font-medium">Nom</th>
                  <th className="px-2 py-3 font-medium">Code</th>
                  <th className="px-2 py-3 font-medium">Holat</th>
                  <th className="px-2 py-3 font-medium">Amallar</th>
                </tr>
              </thead>
              <tbody>
                {roles.map((item) => (
                  <tr key={item.id} className="border-b border-slate-50 last:border-0">
                    <td className="px-2 py-3">
                      <p className="font-medium text-slate-800">{item.name}</p>
                      {item.description ? (
                        <p className="mt-0.5 text-xs text-slate-500">{item.description}</p>
                      ) : null}
                    </td>
                    <td className="px-2 py-3 font-mono text-xs text-slate-600">{item.code}</td>
                    <td className="px-2 py-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          item.is_active
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {item.is_active ? 'Faol' : 'Nofaol'}
                      </span>
                    </td>
                    <td className="px-2 py-3">
                      <div className="flex gap-2">
                        <Button
                          variant="secondary"
                          className="!px-3 !py-2"
                          onClick={() => openEdit(item)}
                        >
                          <Pencil size={14} />
                        </Button>
                        <Button
                          variant="danger"
                          className="!px-3 !py-2"
                          onClick={() => openDelete(item)}
                        >
                          <Trash2 size={14} />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {roles.length === 0 ? (
              <p className="py-6 text-center text-sm text-slate-500">
                Hali rol yo‘q. «Yangi rol» tugmasini bosing.
              </p>
            ) : null}
          </div>
        ) : null}
      </Box>

      <RoleFormModal
        open={formOpen}
        role={editing}
        onClose={() => setFormOpen(false)}
        onSaved={() => void load()}
      />

      <RoleDeleteModal
        open={deleteOpen}
        role={deleting}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => void load()}
      />
    </PageShell>
  )
}
