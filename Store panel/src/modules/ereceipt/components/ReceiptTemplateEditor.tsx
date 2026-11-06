import { useEffect, useEffectEvent, useState } from 'react'
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Eye,
  ImagePlus,
  LayoutTemplate,
  Plus,
  Save,
  Star,
  Trash2,
} from 'lucide-react'
import {
  api,
  ereceiptImageSrc,
  type ReceiptBlock,
  type ReceiptPlaceholder,
  type ReceiptPreset,
  type ReceiptPreview,
  type ReceiptTemplate,
  type ReceiptTextStats,
} from '@/shared/lib/api'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { ReceiptCanvas } from './ReceiptCanvas'
import { ReceiptRichTextEditor } from './ReceiptRichTextEditor'
import { ReceiptPrintModal } from './ReceiptPrintModal'

function newId() {
  return Math.random().toString(36).slice(2, 10)
}

function emptyTextBlock(): ReceiptBlock {
  return {
    id: newId(),
    type: 'text',
    content: '',
    align: 'center',
    bold: false,
    size: 'md',
  }
}

const META_OPTIONS = [
  { id: 'sale_id', label: 'Chek №' },
  { id: 'date', label: 'Sana' },
  { id: 'time', label: 'Vaqt' },
  { id: 'cashier', label: 'Kassir' },
  { id: 'branch', label: 'Filial' },
  { id: 'payment', label: 'To‘lov' },
  { id: 'customer', label: 'Mijoz' },
]

const ITEM_OPTIONS = [
  { id: 'header', label: 'Sarlavha' },
  { id: 'qty', label: 'Miqdor' },
  { id: 'price', label: 'Narx (@)' },
  { id: 'total', label: 'Jami ustun' },
]

const TOTAL_OPTIONS = [
  { id: 'subtotal', label: 'Oraliq' },
  { id: 'discount', label: 'Chegirma' },
  { id: 'total', label: 'JAMI' },
  { id: 'cash', label: 'Naqd' },
  { id: 'card', label: 'Karta' },
  { id: 'change', label: 'Qaytim' },
  { id: 'payment', label: 'To‘lov turi' },
]

const ADD_BLOCKS: { type: ReceiptBlock['type']; label: string }[] = [
  { type: 'text', label: 'Matn' },
  { type: 'logo', label: 'Logo' },
  { type: 'divider', label: 'Chiziq' },
  { type: 'meta', label: 'Meta' },
  { type: 'items', label: 'Mahsulot' },
  { type: 'totals', label: 'Jami' },
]

function toggleField(fields: string[] | null | undefined, id: string, fallback: string[]) {
  const cur = new Set(fields?.length ? fields : fallback)
  if (cur.has(id)) cur.delete(id)
  else cur.add(id)
  return [...cur]
}

export function ReceiptTemplateEditor() {
  const [templates, setTemplates] = useState<ReceiptTemplate[]>([])
  const [presets, setPresets] = useState<ReceiptPreset[]>([])
  const [placeholders, setPlaceholders] = useState<ReceiptPlaceholder[]>([])
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [printOpen, setPrintOpen] = useState(false)
  const [draft, setDraft] = useState<{
    name: string
    paper_width_mm: number
    chars_per_line: number
    logo_width_percent: number
    blocks: ReceiptBlock[]
    logo_url: string | null
  } | null>(null)
  const [preview, setPreview] = useState<ReceiptPreview | null>(null)
  const [textStats, setTextStats] = useState<ReceiptTextStats | null>(null)
  const [activeBlockId, setActiveBlockId] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [ok, setOk] = useState('')
  const [presetOpen, setPresetOpen] = useState(false)

  const selectTemplate = (t: ReceiptTemplate) => {
    setSelectedId(t.id)
    setDraft({
      name: t.name,
      paper_width_mm: t.paper_width_mm,
      chars_per_line: t.chars_per_line,
      logo_width_percent: t.logo_width_percent,
      blocks: structuredClone(t.blocks),
      logo_url: t.logo_url,
    })
    setActiveBlockId(t.blocks[0]?.id ?? null)
    setOk('')
  }

  const load = useEffectEvent(async () => {
    setLoading(true)
    setError('')
    try {
      const [t, p, ph] = await Promise.all([
        api.listReceiptTemplates(),
        api.listReceiptPresets(),
        api.listReceiptPlaceholders(),
      ])
      setTemplates(t)
      setPresets(p)
      setPlaceholders(ph)
      const def = t.find((x) => x.is_default) ?? t[0]
      if (def) selectTemplate(def)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yuklash xatosi')
    } finally {
      setLoading(false)
    }
  })

  useEffect(() => {
    void load()
  }, [])

  const refreshPreview = useEffectEvent(async () => {
    if (!draft) return
    try {
      const p = await api.previewReceipt({
        template_id: selectedId,
        paper_width_mm: draft.paper_width_mm,
        chars_per_line: draft.chars_per_line,
        logo_width_percent: draft.logo_width_percent,
        logo_url: draft.logo_url,
        blocks: draft.blocks,
      })
      setPreview(p)
    } catch {
      /* ignore */
    }
  })

  useEffect(() => {
    if (!draft) return
    const t = window.setTimeout(() => void refreshPreview(), 400)
    return () => window.clearTimeout(t)
  }, [draft])

  const activeBlock = draft?.blocks.find((b) => b.id === activeBlockId) ?? null

  useEffect(() => {
    if (!draft || !activeBlock || activeBlock.type !== 'text') {
      setTextStats(null)
      return
    }
    const content = activeBlock.content ?? ''
    const t = window.setTimeout(() => {
      void api
        .receiptTextStats({
          content,
          paper_width_mm: draft.paper_width_mm,
          chars_per_line: draft.chars_per_line,
        })
        .then(setTextStats)
        .catch(() => setTextStats(null))
    }, 200)
    return () => window.clearTimeout(t)
  }, [draft, activeBlock])

  const updateBlock = (id: string, patch: Partial<ReceiptBlock>) => {
    setDraft((d) => {
      if (!d) return d
      return {
        ...d,
        blocks: d.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
      }
    })
  }

  const moveBlock = (id: string, dir: -1 | 1) => {
    setDraft((d) => {
      if (!d) return d
      const idx = d.blocks.findIndex((b) => b.id === id)
      const next = idx + dir
      if (idx < 0 || next < 0 || next >= d.blocks.length) return d
      const blocks = [...d.blocks]
      ;[blocks[idx], blocks[next]] = [blocks[next], blocks[idx]]
      return { ...d, blocks }
    })
  }

  const removeBlock = (id: string) => {
    setDraft((d) => {
      if (!d) return d
      return { ...d, blocks: d.blocks.filter((b) => b.id !== id) }
    })
    if (activeBlockId === id) setActiveBlockId(null)
  }

  const addBlock = (type: ReceiptBlock['type']) => {
    const block: ReceiptBlock =
      type === 'text'
        ? emptyTextBlock()
        : type === 'divider'
          ? { id: newId(), type: 'divider', style: 'dash' }
          : type === 'logo'
            ? { id: newId(), type: 'logo' }
            : type === 'meta'
              ? {
                  id: newId(),
                  type: 'meta',
                  fields: ['sale_id', 'date', 'cashier'],
                  align: 'left',
                  size: 'sm',
                }
              : type === 'items'
                ? {
                    id: newId(),
                    type: 'items',
                    fields: ['header', 'qty', 'price', 'total'],
                  }
                : {
                    id: newId(),
                    type: 'totals',
                    fields: [
                      'subtotal',
                      'discount',
                      'total',
                      'cash',
                      'card',
                      'change',
                      'payment',
                    ],
                  }
    setDraft((d) => (d ? { ...d, blocks: [...d.blocks, block] } : d))
    setActiveBlockId(block.id)
  }

  const insertPlaceholder = (key: string) => {
    if (!activeBlock || activeBlock.type !== 'text') return
    updateBlock(activeBlock.id, { content: `${activeBlock.content ?? ''}${key}` })
  }

  const save = async () => {
    if (!draft || !selectedId) return
    setSaving(true)
    setError('')
    setOk('')
    try {
      const updated = await api.updateReceiptTemplate(selectedId, {
        name: draft.name,
        paper_width_mm: draft.paper_width_mm,
        chars_per_line: draft.chars_per_line,
        logo_width_percent: draft.logo_width_percent,
        blocks: draft.blocks,
      })
      setTemplates((list) => list.map((t) => (t.id === updated.id ? updated : t)))
      selectTemplate(updated)
      setOk('Saqlandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  const createFromPreset = async (key: string) => {
    setError('')
    setOk('')
    setPresetOpen(false)
    try {
      const preset = presets.find((p) => p.key === key)
      const created = await api.createReceiptTemplate({
        name: preset?.name?.replace(/^\d+\.\s*/, '') ?? 'Yangi chek',
        from_preset: key,
      })
      setTemplates((list) => [...list, created])
      selectTemplate(created)
      setOk(`«${created.name}» ochildi — chekni to‘liq sozlang`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Yaratish xatosi')
    }
  }

  const applyPresetToDraft = (key: string) => {
    const preset = presets.find((p) => p.key === key)
    if (!preset || !draft) return
    setPresetOpen(false)
    setDraft({
      ...draft,
      paper_width_mm: preset.paper_width_mm,
      chars_per_line: preset.chars_per_line,
      logo_width_percent: preset.logo_width_percent,
      blocks: structuredClone(preset.blocks).map((b) => ({
        ...b,
        id: newId(),
      })),
    })
    setActiveBlockId(null)
    setOk('Format qo‘llanildi — saqlashni unutmang')
  }

  const makeDefault = async () => {
    if (!selectedId) return
    try {
      const t = await api.setDefaultReceiptTemplate(selectedId)
      setTemplates((list) => list.map((x) => ({ ...x, is_default: x.id === t.id })))
      setOk('Asosiy shablon qilindi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato')
    }
  }

  const removeTemplate = async () => {
    if (!selectedId) return
    if (!window.confirm('Shablon o‘chirilsinmi?')) return
    try {
      await api.deleteReceiptTemplate(selectedId)
      const list = await api.listReceiptTemplates()
      setTemplates(list)
      const def = list.find((x) => x.is_default) ?? list[0]
      if (def) selectTemplate(def)
      else {
        setDraft(null)
        setSelectedId(null)
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'O‘chirish xatosi')
    }
  }

  const onLogo = async (file: File | null) => {
    if (!file || !selectedId) return
    try {
      const t = await api.uploadReceiptLogo(selectedId, file)
      setTemplates((list) => list.map((x) => (x.id === t.id ? t : x)))
      setDraft((d) => (d ? { ...d, logo_url: t.logo_url } : d))
      setOk('Logo yuklandi')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Logo yuklanmadi')
    }
  }

  const clearLogo = async () => {
    if (!selectedId) return
    try {
      const t = await api.clearReceiptLogo(selectedId)
      setDraft((d) => (d ? { ...d, logo_url: null } : d))
      setTemplates((list) => list.map((x) => (x.id === t.id ? t : x)))
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Xato')
    }
  }

  const effectiveChars =
    draft?.chars_per_line && draft.chars_per_line > 0
      ? draft.chars_per_line
      : draft?.paper_width_mm === 80
        ? 48
        : 32

  if (loading) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
        Yuklanmoqda...
      </div>
    )
  }

  if (!draft || !selectedId) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <p className="text-sm text-slate-600">Shablon yo‘q. Formatdan boshlang.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {presets.slice(0, 3).map((p) => (
            <Button key={p.key} type="button" onClick={() => void createFromPreset(p.key)}>
              {p.name.replace(/^\d+\.\s*/, '')}
            </Button>
          ))}
        </div>
      </div>
    )
  }

  const chip = (active: boolean) =>
    `rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
      active
        ? 'bg-emerald-600 text-white'
        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
    }`

  return (
    <div className="space-y-3">
      {error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      ) : null}
      {ok ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {ok}
        </div>
      ) : null}

      {/* Top control bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-slate-200 bg-white px-3 py-2.5 shadow-sm">
        <select
          className="min-w-[160px] flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium"
          value={selectedId}
          onChange={(e) => {
            const t = templates.find((x) => x.id === Number(e.target.value))
            if (t) selectTemplate(t)
          }}
        >
          {templates.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
              {t.is_default ? ' ★' : ''}
            </option>
          ))}
        </select>

        <div className="relative">
          <Button
            type="button"
            variant="secondary"
            onClick={() => setPresetOpen((v) => !v)}
          >
            <LayoutTemplate size={14} />
            10 format
          </Button>
          {presetOpen ? (
            <>
              <button
                type="button"
                className="fixed inset-0 z-10 cursor-default"
                aria-label="Yopish"
                onClick={() => setPresetOpen(false)}
              />
              <div className="absolute right-0 z-20 mt-1 max-h-80 w-72 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl">
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Joriy chekka qo‘llash
                </p>
                {presets.map((p, i) => (
                  <button
                    key={p.key}
                    type="button"
                    className="flex w-full flex-col rounded-lg px-2 py-2 text-left hover:bg-emerald-50"
                    onClick={() => applyPresetToDraft(p.key)}
                  >
                    <span className="text-sm font-medium text-slate-800">
                      {i + 1}. {p.name.replace(/^\d+\.\s*/, '')}
                    </span>
                    <span className="text-[11px] text-slate-500">{p.description}</span>
                  </button>
                ))}
                <div className="my-1 border-t border-slate-100" />
                <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                  Yangi nusxa
                </p>
                {presets.map((p) => (
                  <button
                    key={`new-${p.key}`}
                    type="button"
                    className="w-full rounded-lg px-2 py-1.5 text-left text-xs text-emerald-700 hover:bg-emerald-50"
                    onClick={() => void createFromPreset(p.key)}
                  >
                    + {p.name.replace(/^\d+\.\s*/, '')}
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>

        <Button
          type="button"
          variant="secondary"
          onClick={() => {
            void (async () => {
              await refreshPreview()
              setPrintOpen(true)
            })()
          }}
        >
          <Eye size={14} />
          Chiqarib ko‘rish
        </Button>
        <Button type="button" variant="secondary" onClick={() => void makeDefault()}>
          <Star size={14} />
          Asosiy
        </Button>
        <Button type="button" variant="secondary" onClick={() => void removeTemplate()}>
          <Trash2 size={14} />
        </Button>
        <Button type="button" disabled={saving} onClick={() => void save()}>
          <Save size={14} />
          {saving ? '...' : 'Saqlash'}
        </Button>
      </div>

      {/* Studio: add | paper | inspector */}
      <div className="grid gap-3 lg:grid-cols-[112px_minmax(0,1fr)_minmax(280px,340px)]">
        {/* Add blocks */}
        <aside className="rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
          <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
            Qo‘shish
          </p>
          <div className="flex flex-col gap-1">
            {ADD_BLOCKS.map((b) => (
              <button
                key={b.type}
                type="button"
                onClick={() => addBlock(b.type)}
                className="flex items-center gap-1.5 rounded-xl px-2 py-2 text-left text-xs font-medium text-slate-700 hover:bg-emerald-50 hover:text-emerald-800"
              >
                <Plus size={14} className="shrink-0 text-emerald-600" />
                {b.label}
              </button>
            ))}
          </div>
        </aside>

        {/* Live paper */}
        <div className="flex min-h-[520px] items-start justify-center rounded-2xl border border-slate-200 bg-[radial-gradient(ellipse_at_top,_#e8eef5_0%,_#f1f5f9_45%,_#e2e8f0_100%)] px-4 py-8 shadow-inner">
          <ReceiptCanvas
            blocks={draft.blocks}
            activeBlockId={activeBlockId}
            logoUrl={draft.logo_url}
            logoWidthPercent={draft.logo_width_percent}
            charsPerLine={effectiveChars}
            onSelect={setActiveBlockId}
            onMove={moveBlock}
            onRemove={removeBlock}
          />
        </div>

        {/* Inspector */}
        <aside className="max-h-[calc(100vh-8rem)] space-y-3 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-sm lg:sticky lg:top-20">
          <section className="space-y-2 border-b border-slate-100 pb-3">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              Chek sozlamalari
            </p>
            <Input
              label="Nomi"
              value={draft.name}
              onChange={(e) => setDraft({ ...draft, name: e.target.value })}
            />
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-600">Qog‘oz</label>
              <div className="flex flex-wrap gap-1">
                {[58, 80].map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    className={chip(
                      draft.paper_width_mm === mm && !(draft.chars_per_line > 0),
                    )}
                    onClick={() =>
                      setDraft({
                        ...draft,
                        paper_width_mm: mm,
                        chars_per_line: 0,
                      })
                    }
                  >
                    {mm} mm
                  </button>
                ))}
                <button
                  type="button"
                  className={chip(draft.chars_per_line > 0)}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      paper_width_mm: draft.paper_width_mm || 80,
                      chars_per_line: draft.chars_per_line || 42,
                    })
                  }
                >
                  Maxsus
                </button>
              </div>
            </div>
            {draft.chars_per_line > 0 ? (
              <Input
                label="Belgilar / qator"
                type="number"
                value={String(draft.chars_per_line)}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    chars_per_line: Number(e.target.value) || 0,
                  })
                }
              />
            ) : (
              <p className="text-[11px] text-slate-500">
                Joriy: <strong>{effectiveChars}</strong> belgi/qator
              </p>
            )}

            <div>
              <p className="mb-1 text-xs font-medium text-slate-600">Logo</p>
              <div className="flex items-center gap-2">
                {draft.logo_url ? (
                  <img
                    src={ereceiptImageSrc(draft.logo_url)}
                    alt=""
                    className="h-10 w-10 rounded-lg border object-contain"
                  />
                ) : (
                  <div className="grid h-10 w-10 place-items-center rounded-lg bg-slate-100 text-slate-400">
                    <ImagePlus size={16} />
                  </div>
                )}
                <label className="cursor-pointer text-xs font-medium text-emerald-700 underline">
                  Yuklash
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(e) => void onLogo(e.target.files?.[0] ?? null)}
                  />
                </label>
                {draft.logo_url ? (
                  <button
                    type="button"
                    className="text-xs text-rose-600"
                    onClick={() => void clearLogo()}
                  >
                    O‘chirish
                  </button>
                ) : null}
              </div>
              <label className="mt-2 block text-[11px] text-slate-600">
                Kenglik {draft.logo_width_percent}%
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={draft.logo_width_percent}
                  onChange={(e) =>
                    setDraft({
                      ...draft,
                      logo_width_percent: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full"
                />
              </label>
            </div>

            {preview ? (
              <p className="text-[11px] text-slate-500">
                ~{preview.approx_height_mm} mm · {preview.line_count} qator
              </p>
            ) : null}
          </section>

          <section className="space-y-2">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-slate-400">
              {activeBlock ? `Blok: ${activeBlock.type}` : 'Blok tanlang'}
            </p>

            {!activeBlock ? (
              <p className="text-xs text-slate-500">
                Markazdagi chekda blokni bosing — bu yerda to‘liq sozlanadi.
              </p>
            ) : null}

            {activeBlock?.type === 'text' ? (
              <div className="space-y-2">
                <ReceiptRichTextEditor
                  key={activeBlock.id}
                  value={activeBlock.content ?? ''}
                  align={(activeBlock.align as 'left' | 'center' | 'right') || 'left'}
                  bold={Boolean(activeBlock.bold)}
                  onChange={({ content, align, bold }) =>
                    updateBlock(activeBlock.id, { content, align, bold })
                  }
                />
                {textStats ? (
                  <p
                    className={`text-[11px] ${
                      textStats.fits_one_line ? 'text-emerald-700' : 'text-amber-700'
                    }`}
                  >
                    {textStats.length} belgi · {textStats.lines_needed} qator
                    {!textStats.fits_one_line ? ` (+${textStats.overflow})` : ''}
                  </p>
                ) : null}
                <div className="flex flex-wrap gap-1">
                  {(['sm', 'md', 'lg'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={chip((activeBlock.size ?? 'md') === s)}
                      onClick={() => updateBlock(activeBlock.id, { size: s })}
                    >
                      {s === 'sm' ? 'Kichik' : s === 'md' ? 'Oddiy' : 'Katta'}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1">
                  {placeholders.map((ph) => (
                    <button
                      key={ph.key}
                      type="button"
                      title={ph.label}
                      onClick={() => insertPlaceholder(ph.key)}
                      className="rounded-full bg-slate-50 px-2 py-0.5 font-mono text-[10px] text-slate-600 ring-1 ring-slate-200 hover:ring-emerald-400"
                    >
                      {ph.key}
                    </button>
                  ))}
                </div>
              </div>
            ) : null}

            {activeBlock?.type === 'divider' ? (
              <div className="flex flex-wrap gap-1">
                {(
                  [
                    ['dash', 'Tire'],
                    ['equals', 'Teng'],
                    ['double', 'Ikki'],
                    ['space', 'Bo‘sh'],
                  ] as const
                ).map(([v, label]) => (
                  <button
                    key={v}
                    type="button"
                    className={chip((activeBlock.style ?? 'dash') === v)}
                    onClick={() => updateBlock(activeBlock.id, { style: v })}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}

            {activeBlock?.type === 'meta' ? (
              <div className="space-y-2">
                <div className="flex flex-wrap gap-1">
                  {(
                    [
                      ['left', AlignLeft],
                      ['center', AlignCenter],
                      ['right', AlignRight],
                    ] as const
                  ).map(([a, Icon]) => (
                    <button
                      key={a}
                      type="button"
                      className={chip((activeBlock.align ?? 'left') === a)}
                      onClick={() => updateBlock(activeBlock.id, { align: a })}
                    >
                      <Icon size={14} />
                    </button>
                  ))}
                  {(['sm', 'md', 'lg'] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      className={chip((activeBlock.size ?? 'sm') === s)}
                      onClick={() => updateBlock(activeBlock.id, { size: s })}
                    >
                      {s}
                    </button>
                  ))}
                  <button
                    type="button"
                    className={chip(Boolean(activeBlock.bold))}
                    onClick={() =>
                      updateBlock(activeBlock.id, { bold: !activeBlock.bold })
                    }
                  >
                    Qalin
                  </button>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {META_OPTIONS.map((opt) => {
                    const checked = (activeBlock.fields ?? []).includes(opt.id)
                    return (
                      <label
                        key={opt.id}
                        className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-xs ring-1 ring-slate-200"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            updateBlock(activeBlock.id, {
                              fields: toggleField(activeBlock.fields, opt.id, [
                                'sale_id',
                                'date',
                                'cashier',
                              ]),
                            })
                          }
                        />
                        {opt.label}
                      </label>
                    )
                  })}
                </div>
              </div>
            ) : null}

            {activeBlock?.type === 'items' ? (
              <div className="flex flex-wrap gap-1.5">
                {ITEM_OPTIONS.map((opt) => {
                  const fallback = ['header', 'qty', 'price', 'total']
                  const checked = (activeBlock.fields?.length
                    ? activeBlock.fields
                    : fallback
                  ).includes(opt.id)
                  return (
                    <label
                      key={opt.id}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-xs ring-1 ring-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          updateBlock(activeBlock.id, {
                            fields: toggleField(activeBlock.fields, opt.id, fallback),
                          })
                        }
                      />
                      {opt.label}
                    </label>
                  )
                })}
              </div>
            ) : null}

            {activeBlock?.type === 'totals' ? (
              <div className="flex flex-wrap gap-1.5">
                {TOTAL_OPTIONS.map((opt) => {
                  const fallback = TOTAL_OPTIONS.map((x) => x.id)
                  const checked = (activeBlock.fields?.length
                    ? activeBlock.fields
                    : fallback
                  ).includes(opt.id)
                  return (
                    <label
                      key={opt.id}
                      className="flex items-center gap-1.5 rounded-lg bg-slate-50 px-2 py-1 text-xs ring-1 ring-slate-200"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          updateBlock(activeBlock.id, {
                            fields: toggleField(activeBlock.fields, opt.id, fallback),
                          })
                        }
                      />
                      {opt.label}
                    </label>
                  )
                })}
              </div>
            ) : null}

            {activeBlock?.type === 'logo' ? (
              <p className="text-xs text-slate-500">
                Logo fayli va kengligi yuqoridagi «Chek sozlamalari»da.
              </p>
            ) : null}
          </section>
        </aside>
      </div>

      <ReceiptPrintModal
        open={printOpen}
        onClose={() => setPrintOpen(false)}
        preview={preview}
        title="Chekni chiqarib ko‘rish"
      />
    </div>
  )
}
