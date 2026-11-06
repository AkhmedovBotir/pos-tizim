import { useEffect, useState, type FormEvent } from 'react'
import { ImagePlus, X } from 'lucide-react'
import {
  api,
  productImageSrc,
  type Category,
  type Product,
  type ProductImage,
  type Subcategory,
} from '@/shared/lib/api'
import { Modal } from '@/shared/ui/Modal'
import { Button } from '@/shared/ui/Button'
import { Input } from '@/shared/ui/Input'
import { Select } from '@/shared/ui/Select'

const MAX_IMAGES = 5
const MAX_BYTES = 5 * 1024 * 1024

type PendingImage = {
  key: string
  file: File
  preview: string
}

type ProductFormModalProps = {
  open: boolean
  product: Product | null
  onClose: () => void
  onSaved: () => void
}

export function ProductFormModal({ open, product, onClose, onSaved }: ProductFormModalProps) {
  const isEdit = Boolean(product)
  const [mxikCode, setMxikCode] = useState('')
  const [name, setName] = useState('')
  const [barcode, setBarcode] = useState('')
  const [brand, setBrand] = useState('')
  const [attribute, setAttribute] = useState('')
  const [unitGroup, setUnitGroup] = useState('')
  const [unit, setUnit] = useState('')
  const [packageVal, setPackageVal] = useState('')
  const [recGroup, setRecGroup] = useState('')
  const [recUnit, setRecUnit] = useState('')
  const [privilegeId, setPrivilegeId] = useState('')
  const [isActive, setIsActive] = useState(true)

  const [categoryId, setCategoryId] = useState('')
  const [subcategoryId, setSubcategoryId] = useState('')
  const [categories, setCategories] = useState<Category[]>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [catQ, setCatQ] = useState('')

  const [existingImages, setExistingImages] = useState<ProductImage[]>([])
  const [pending, setPending] = useState<PendingImage[]>([])
  const [removedIds, setRemovedIds] = useState<number[]>([])

  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setError('')
    setRemovedIds([])
    for (const p of pending) URL.revokeObjectURL(p.preview)
    setPending([])
    if (product) {
      setMxikCode(product.mxik_code)
      setName(product.name)
      setBarcode(product.barcode ?? '')
      setBrand(product.brand ?? '')
      setAttribute(product.attribute ?? '')
      setUnitGroup(product.unit_group ?? '')
      setUnit(product.unit ?? '')
      setPackageVal(product.package ?? '')
      setRecGroup(product.recommended_unit_group ?? '')
      setRecUnit(product.recommended_unit ?? '')
      setPrivilegeId(product.privilege_id ?? '')
      setIsActive(product.is_active)
      setCategoryId(product.category_id != null ? String(product.category_id) : '')
      setSubcategoryId(product.subcategory_id != null ? String(product.subcategory_id) : '')
      setExistingImages(product.images ?? [])
    } else {
      setMxikCode('')
      setName('')
      setBarcode('')
      setBrand('')
      setAttribute('')
      setUnitGroup('')
      setUnit('')
      setPackageVal('')
      setRecGroup('')
      setRecUnit('')
      setPrivilegeId('')
      setIsActive(true)
      setCategoryId('')
      setSubcategoryId('')
      setExistingImages([])
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when modal opens / product changes
  }, [open, product])

  useEffect(() => {
    return () => {
      for (const p of pending) URL.revokeObjectURL(p.preview)
    }
  }, [pending])

  useEffect(() => {
    if (!open) return
    const t = window.setTimeout(() => {
      void api.listCategories({ page: 1, page_size: 100, q: catQ || undefined }).then((data) => {
        setCategories(data.items)
      })
    }, 250)
    return () => window.clearTimeout(t)
  }, [open, catQ])

  useEffect(() => {
    if (!open || !categoryId) {
      setSubcategories([])
      return
    }
    void api
      .listSubcategories(Number(categoryId), { page: 1, page_size: 100 })
      .then((data) => setSubcategories(data.items))
      .catch(() => setSubcategories([]))
  }, [open, categoryId])

  const keptExisting = existingImages.filter((img) => !removedIds.includes(img.id))
  const totalCount = keptExisting.length + pending.length
  const slotsLeft = MAX_IMAGES - totalCount

  const onPickFiles = (fileList: FileList | null) => {
    if (!fileList?.length) return
    setError('')
    const next: PendingImage[] = []
    let err = ''
    for (const file of Array.from(fileList)) {
      if (!file.type.startsWith('image/')) {
        err = 'Faqat rasm fayllari (JPEG, PNG, WEBP, GIF)'
        continue
      }
      if (file.size > MAX_BYTES) {
        err = `"${file.name}" 5 MB dan katta`
        continue
      }
      if (keptExisting.length + pending.length + next.length >= MAX_IMAGES) {
        err = `Maksimum ${MAX_IMAGES} ta rasm`
        break
      }
      next.push({
        key: `${file.name}-${file.size}-${file.lastModified}-${Math.random()}`,
        file,
        preview: URL.createObjectURL(file),
      })
    }
    if (next.length) setPending((prev) => [...prev, ...next])
    if (err) setError(err)
  }

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError('')
    if (totalCount > MAX_IMAGES) {
      setError(`Maksimum ${MAX_IMAGES} ta rasm`)
      return
    }
    setSaving(true)
    try {
      const payload = {
        mxik_code: mxikCode.trim(),
        name: name.trim(),
        barcode: barcode.trim() || null,
        brand: brand.trim() || null,
        attribute: attribute.trim() || null,
        subcategory_id: subcategoryId ? Number(subcategoryId) : null,
        unit_group: unitGroup.trim() || null,
        unit: unit.trim() || null,
        package: packageVal.trim() || null,
        recommended_unit_group: recGroup.trim() || null,
        recommended_unit: recUnit.trim() || null,
        privilege_id: privilegeId.trim() || null,
        is_active: isActive,
      }

      let productId: number
      if (isEdit && product) {
        await api.updateProduct(product.id, payload)
        productId = product.id
        for (const imageId of removedIds) {
          await api.deleteProductImage(productId, imageId)
        }
      } else {
        const created = await api.createProduct(payload)
        productId = created.id
      }

      if (pending.length) {
        await api.uploadProductImages(
          productId,
          pending.map((p) => p.file),
        )
      }

      onSaved()
      onClose()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Saqlash xatosi')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEdit ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot'}
      description="Platforma MXIK katalogi"
    >
      <form className="max-h-[70vh] space-y-4 overflow-y-auto pr-1" onSubmit={(e) => void onSubmit(e)}>
        <Input
          label="MXIK kodi"
          value={mxikCode}
          onChange={(e) => setMxikCode(e.target.value)}
          required
        />
        <Input label="Nom" value={name} onChange={(e) => setName(e.target.value)} required />
        <Input label="Shtrix-kod" value={barcode} onChange={(e) => setBarcode(e.target.value)} />
        <Input label="Brend" value={brand} onChange={(e) => setBrand(e.target.value)} />
        <Input label="Atribut" value={attribute} onChange={(e) => setAttribute(e.target.value)} />

        <div className="space-y-2">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm font-medium text-slate-700">Rasmlar</p>
              <p className="text-xs text-slate-500">
                1–{MAX_IMAGES} ta, har biri max 5 MB (JPEG, PNG, WEBP, GIF). Hozir: {totalCount}/
                {MAX_IMAGES}
              </p>
            </div>
            <label
              className={`inline-flex cursor-pointer items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-sm font-medium text-teal-800 hover:bg-teal-100 ${
                slotsLeft <= 0 || saving ? 'pointer-events-none opacity-50' : ''
              }`}
            >
              <ImagePlus size={16} />
              Rasm qo‘shish
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                className="hidden"
                disabled={slotsLeft <= 0 || saving}
                onChange={(e) => {
                  onPickFiles(e.target.files)
                  e.target.value = ''
                }}
              />
            </label>
          </div>

          {totalCount === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 px-3 py-6 text-center text-sm text-slate-400">
              Hali rasm yo‘q
            </p>
          ) : (
            <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {keptExisting.map((img) => (
                <li
                  key={`ex-${img.id}`}
                  className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-50"
                >
                  <img
                    src={productImageSrc(img.url)}
                    alt=""
                    className="aspect-square w-full object-cover"
                  />
                  <button
                    type="button"
                    className="absolute top-1.5 right-1.5 rounded-lg bg-white/90 p-1 text-rose-600 shadow hover:bg-white"
                    onClick={() => setRemovedIds((ids) => [...ids, img.id])}
                    aria-label="O‘chirish"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
              {pending.map((p) => (
                <li
                  key={p.key}
                  className="relative overflow-hidden rounded-xl border border-emerald-200 bg-emerald-50/40"
                >
                  <img src={p.preview} alt="" className="aspect-square w-full object-cover" />
                  <button
                    type="button"
                    className="absolute top-1.5 right-1.5 rounded-lg bg-white/90 p-1 text-rose-600 shadow hover:bg-white"
                    onClick={() => {
                      URL.revokeObjectURL(p.preview)
                      setPending((list) => list.filter((x) => x.key !== p.key))
                    }}
                    aria-label="O‘chirish"
                  >
                    <X size={14} />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Input
          label="Kategoriya qidiruv"
          value={catQ}
          onChange={(e) => setCatQ(e.target.value)}
          placeholder="Nom yoki code..."
        />
        <Select
          label="Kategoriya"
          value={categoryId}
          onChange={(e) => {
            setCategoryId(e.target.value)
            setSubcategoryId('')
          }}
          options={[
            { value: '', label: '— tanlang —' },
            ...categories.map((c) => ({
              value: String(c.id),
              label: c.code ? `${c.name} (${c.code})` : c.name,
            })),
          ]}
        />
        <Select
          label="Subkategoriya"
          value={subcategoryId}
          onChange={(e) => setSubcategoryId(e.target.value)}
          disabled={!categoryId}
          options={[
            { value: '', label: categoryId ? '— tanlang —' : 'Avval kategoriya' },
            ...subcategories.map((s) => ({
              value: String(s.id),
              label: s.code ? `${s.name} (${s.code})` : s.name,
            })),
          ]}
        />

        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="O‘lchov guruhi" value={unitGroup} onChange={(e) => setUnitGroup(e.target.value)} />
          <Input label="O‘lchov birligi" value={unit} onChange={(e) => setUnit(e.target.value)} />
          <Input label="Qadoq" value={packageVal} onChange={(e) => setPackageVal(e.target.value)} />
          <Input label="Imtiyoz ID" value={privilegeId} onChange={(e) => setPrivilegeId(e.target.value)} />
          <Input
            label="Tavsiya o‘lchov guruhi"
            value={recGroup}
            onChange={(e) => setRecGroup(e.target.value)}
          />
          <Input
            label="Tavsiya o‘lchov birligi"
            value={recUnit}
            onChange={(e) => setRecUnit(e.target.value)}
          />
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
          />
          Faol
        </label>

        {error ? (
          <p className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" onClick={onClose} disabled={saving}>
            Bekor
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'Saqlanmoqda...' : 'Saqlash'}
          </Button>
        </div>
      </form>
    </Modal>
  )
}
