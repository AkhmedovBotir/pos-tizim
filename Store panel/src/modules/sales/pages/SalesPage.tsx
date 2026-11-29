import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Navigate, useNavigate } from 'react-router-dom'
import {
  Banknote,
  Camera,
  CheckCircle2,
  CreditCard,
  History,
  Loader2,
  Minus,
  Package,
  PauseCircle,
  Plus,
  Printer,
  RotateCcw,
  ScanBarcode,
  ShoppingCart,
  Trash2,
  WalletCards,
  X,
} from 'lucide-react'
import {
  api,
  stockImageSrc,
  type Customer,
  type LoyaltySettings,
  type PaymentMethod,
  type PosCartPayload,
  type Sale,
  type StockItem,
} from '@/shared/lib/api'
import { useAuth } from '@/shared/auth/AuthContext'
import { PageShell } from '@/shared/ui/PageShell'
import { Box } from '@/shared/ui/Box'
import { Button } from '@/shared/ui/Button'
import { SalesHistorySection } from '@/modules/sales/components/SalesHistorySection'
import { CreditCheckoutPanel } from '@/modules/sales/components/CreditCheckoutPanel'
import { LoyaltyCheckoutPanel } from '@/modules/sales/components/LoyaltyCheckoutPanel'
import { SaleReceiptModal } from '@/modules/ereceipt/components/SaleReceiptModal'
import { printSaleDirect } from '@/modules/ereceipt/lib/receiptPrinter'
import { HeldCartsNav } from '@/modules/sales/components/HeldCartsNav'
import {
  BarcodeCameraScannerModal,
  type ScanResultFeedback,
} from '@/modules/sales/components/BarcodeCameraScannerModal'
import type { HeldCart } from '@/shared/lib/api'

const MODULE_ID = '01'
const ERECEIPT_MODULE = '15'
const LOCAL_CART_KEY = 'pos_active_cart'
const LOCAL_HELD_CARTS_KEY = 'pos_held_carts'

type CartLine = {
  stock_item_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  image_url?: string | null
  sell_price: number
  qty: number
  max_qty: number
}

function money(n: number) {
  return n.toLocaleString('uz-UZ', { maximumFractionDigits: 2 })
}

export function SalesPage() {
  const { t } = useTranslation(['sales', 'common', 'errors'])
  const navigate = useNavigate()
  const { hasModule } = useAuth()
  const allowed = hasModule(MODULE_ID)
  const canEreceipt = hasModule(ERECEIPT_MODULE)

  const [shiftOpen, setShiftOpen] = useState<boolean | null>(null)
  const [receiptOpen, setReceiptOpen] = useState(false)
  const [shiftId, setShiftId] = useState<number | null>(null)
  const [shiftError, setShiftError] = useState('')
  const [shiftWindowAllowed, setShiftWindowAllowed] = useState(true)
  const [shiftWindowReason, setShiftWindowReason] = useState('')

  // Search & Scanner
  const [search, setSearch] = useState('')
  const [results, setResults] = useState<StockItem[]>([])
  const [searching, setSearching] = useState(false)
  const [searchFocused, setSearchFocused] = useState(false)
  const [cameraScannerOpen, setCameraScannerOpen] = useState(false)
  const scanRef = useRef<HTMLInputElement>(null)
  const searchContainerRef = useRef<HTMLDivElement>(null)

  // Cart & Persist state
  const [cart, setCart] = useState<CartLine[]>([])
  const [cartLoaded, setCartLoaded] = useState(false)
  const [cartSyncing, setCartSyncing] = useState(false)
  const [lastSyncTime, setLastSyncTime] = useState<string>('')
  const [heldCarts, setHeldCarts] = useState<HeldCart[]>([])

  useEffect(() => {
    let active = true
    void (async () => {
      // 1. Avval serverdan yuklashga harakat qilamiz
      try {
        const serverHeld = await api.getHeldCarts()
        if (active && Array.isArray(serverHeld)) {
          setHeldCarts(serverHeld)
          try {
            localStorage.setItem(LOCAL_HELD_CARTS_KEY, JSON.stringify(serverHeld))
          } catch {
            // ignore
          }
          return
        }
      } catch {
        // server ulanishida xatolik bo'lsa, localStoragedan olamiz
      }

      // 2. Lokal xotiradan yuklash (offline fallback)
      try {
        const stored = localStorage.getItem(LOCAL_HELD_CARTS_KEY)
        if (stored && active) {
          const parsed = JSON.parse(stored)
          if (Array.isArray(parsed)) {
            setHeldCarts(parsed)
          }
        }
      } catch {
        // ignore
      }
    })()

    return () => {
      active = false
    }
  }, [allowed, shiftOpen])

  // Payment & Details
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash')
  const [cashAmount, setCashAmount] = useState('')
  const [cardAmount, setCardAmount] = useState('')
  const [discount, setDiscount] = useState('0')
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const [saving, setSaving] = useState(false)
  const [lastSale, setLastSale] = useState<Sale | null>(null)
  const [historyKey, setHistoryKey] = useState(0)
  const [tab, setTab] = useState<'kassa' | 'history'>('kassa')
  const [snackbar, setSnackbar] = useState<{
    id: number
    title: string
    detail?: string
    time: string
  } | null>(null)

  useEffect(() => {
    if (!snackbar) return
    const timer = window.setTimeout(() => setSnackbar(null), 4500)
    return () => window.clearTimeout(timer)
  }, [snackbar])

  // Customer & Loyalty
  const [customerQ, setCustomerQ] = useState('')
  const [customerResults, setCustomerResults] = useState<Customer[]>([])
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [newCustomerName, setNewCustomerName] = useState('')
  const [newCustomerPhone, setNewCustomerPhone] = useState('')
  const [redeemPoints, setRedeemPoints] = useState('')
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null)

  const canCredit = hasModule('02')
  const canLoyalty = hasModule('08')

  const subtotal = cart.reduce((s, l) => s + l.sell_price * l.qty, 0)
  const totalQty = cart.reduce((s, l) => s + l.qty, 0)
  const discountN = Math.max(0, Number(discount) || 0)
  const redeemN = Math.max(0, Number(redeemPoints) || 0)
  const redeemDiscount =
    canLoyalty && loyaltySettings && loyaltySettings.is_active !== false
      ? redeemN * (Number(loyaltySettings.redeem_point_value) || 0)
      : 0
  const total = Math.max(0, subtotal - discountN - redeemDiscount)
  const creditPreview =
    paymentMethod === 'credit'
      ? Math.max(0, total - (Number(cashAmount) || 0) - (Number(cardAmount) || 0))
      : 0

  // 1. Smena oynasi + avtomatik ochiq smena (qo‘lda ochish/yopish yo‘q)
  useEffect(() => {
    if (!allowed) return
    void (async () => {
      try {
        let windowOk = true
        let reason = ''
        try {
          const access = await api.shiftAccess()
          windowOk = access.allowed
          reason = access.reason || ''
          setShiftWindowAllowed(access.allowed)
          setShiftWindowReason(reason)
        } catch {
          setShiftWindowAllowed(true)
          setShiftWindowReason('')
        }

        if (!windowOk) {
          setShiftOpen(false)
          setShiftId(null)
          setShiftError(
            reason || t('sales:notYourWindow', { defaultValue: 'Sizning smena vaqtingiz emas' }),
          )
          setSnackbar({
            id: Date.now(),
            title: t('sales:notYourWindow', { defaultValue: 'Sizning smena vaqtingiz emas' }),
            detail: reason || undefined,
            time: new Date().toLocaleTimeString('uz-UZ'),
          })
          return
        }

        try {
          const cur = await api.ensureShift()
          setShiftOpen(true)
          setShiftId(cur.id)
          setShiftError('')
        } catch {
          const cur = await api.currentShift()
          setShiftOpen(Boolean(cur) || true)
          setShiftId(cur?.id ?? null)
          setShiftError('')
        }
      } catch (err) {
        setShiftError(
          err instanceof Error
            ? err.message
            : t('sales:shiftCheckError', { defaultValue: 'Smena tekshiruvi xato' }),
        )
        setShiftOpen(false)
        setShiftId(null)
        setShiftWindowAllowed(false)
        setShiftWindowReason('')
      }
    })()
  }, [allowed, t])

  // 1b. Ombor keshi isitish — skaner keyinroq tezroq ishlaydi
  useEffect(() => {
    if (!allowed || !shiftOpen) return
    void api
      .listStock({
        page: 1,
        page_size: 100,
        in_stock_only: true,
        active_only: true,
        skip_images: true,
      })
      .catch(() => undefined)
  }, [allowed, shiftOpen])

  // 2. Initial Cart Load from API (with fallback to localStorage)
  useEffect(() => {
    if (!allowed || !shiftOpen) return
    let active = true
    void (async () => {
      try {
        const serverCart = await api.getPosCart()
        if (active && serverCart && Array.isArray(serverCart.lines) && serverCart.lines.length > 0) {
          setCart(
            serverCart.lines.map((l) => ({
              stock_item_id: l.stock_item_id,
              product_id: l.product_id,
              product_name: l.product_name,
              product_barcode: l.product_barcode,
              image_url: l.image_url,
              sell_price: Number(l.sell_price),
              qty: Number(l.qty),
              max_qty: Number(l.max_qty || 999999),
            })),
          )
          if (serverCart.payment_method) setPaymentMethod(serverCart.payment_method)
          if (serverCart.discount) setDiscount(serverCart.discount)
          if (serverCart.cash_amount) setCashAmount(serverCart.cash_amount)
          if (serverCart.card_amount) setCardAmount(serverCart.card_amount)
          if (serverCart.redeem_points) setRedeemPoints(serverCart.redeem_points)
          setLastSyncTime(new Date().toLocaleTimeString())
          setCartLoaded(true)
          return
        }
      } catch {
        // server request failed, try local storage fallback
      }

      try {
        const local = localStorage.getItem(LOCAL_CART_KEY)
        if (local && active) {
          const parsed = JSON.parse(local)
          if (parsed && Array.isArray(parsed.lines) && parsed.lines.length > 0) {
            setCart(parsed.lines)
            if (parsed.payment_method) setPaymentMethod(parsed.payment_method)
            if (parsed.discount) setDiscount(parsed.discount)
            if (parsed.cash_amount) setCashAmount(parsed.cash_amount)
            if (parsed.card_amount) setCardAmount(parsed.card_amount)
            if (parsed.redeem_points) setRedeemPoints(parsed.redeem_points)
          }
        }
      } catch {
        // ignore parse error
      }
      if (active) setCartLoaded(true)
    })()

    return () => {
      active = false
    }
  }, [allowed, shiftOpen])

  // 3. Persist Cart to API and LocalStorage whenever cart/payment parameters change
  useEffect(() => {
    if (!cartLoaded) return

    const payload: PosCartPayload = {
      lines: cart.map((l) => ({
        stock_item_id: l.stock_item_id,
        product_id: l.product_id,
        product_name: l.product_name,
        product_barcode: l.product_barcode,
        image_url: l.image_url,
        sell_price: l.sell_price,
        qty: l.qty,
        max_qty: l.max_qty,
      })),
      payment_method: paymentMethod,
      cash_amount: cashAmount,
      card_amount: cardAmount,
      discount: discount,
      customer_id: selectedCustomer?.id,
      redeem_points: redeemPoints,
    }

    try {
      localStorage.setItem(LOCAL_CART_KEY, JSON.stringify(payload))
    } catch {
      // ignore
    }

    const timer = window.setTimeout(async () => {
      setCartSyncing(true)
      try {
        await api.savePosCart(payload)
        setLastSyncTime(new Date().toLocaleTimeString())
      } catch {
        // offline or sync err, stored locally
      } finally {
        setCartSyncing(false)
      }
    }, 400)

    return () => window.clearTimeout(timer)
  }, [
    cart,
    paymentMethod,
    cashAmount,
    cardAmount,
    discount,
    selectedCustomer,
    redeemPoints,
    cartLoaded,
  ])

  // 4. Live Search products (tez: skip_images, in_stock, abort, qisqa debounce)
  useEffect(() => {
    if (!allowed || !shiftOpen) return
    const q = search.trim()
    if (!q) {
      setResults([])
      setSearching(false)
      return
    }
    const digits = q.replace(/\D/g, '').length
    const looksBarcode = q.length >= 4 && digits >= Math.max(4, Math.floor(q.length * 0.7))
    const delay = looksBarcode ? 60 : 120
    const ac = new AbortController()
    const t = window.setTimeout(() => {
      setSearching(true)
      void api
        .listStock({
          page: 1,
          page_size: 12,
          q,
          in_stock_only: true,
          active_only: true,
          skip_images: true,
        })
        .then((data) => {
          if (ac.signal.aborted) return
          setResults(data.items)
        })
        .catch(() => {
          if (!ac.signal.aborted) setResults([])
        })
        .finally(() => {
          if (!ac.signal.aborted) setSearching(false)
        })
    }, delay)
    return () => {
      ac.abort()
      window.clearTimeout(t)
    }
  }, [allowed, shiftOpen, search])

  // 5. Close search popup when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchFocused(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // 6. Loyalty settings & Customer search
  useEffect(() => {
    if (!allowed || !canLoyalty) return
    void api
      .getLoyaltySettings()
      .then(setLoyaltySettings)
      .catch(() => setLoyaltySettings(null))
  }, [allowed, canLoyalty])

  useEffect(() => {
    if (!allowed || !shiftOpen) return
    const needSearch =
      (paymentMethod === 'credit' && canCredit) ||
      (canLoyalty && paymentMethod !== 'credit')
    if (!needSearch) return
    const t = window.setTimeout(() => {
      const q = customerQ.trim()
      if (!q) {
        setCustomerResults([])
        return
      }
      void api
        .listCustomers({ page: 1, page_size: 15, q, debt_only: false })
        .then((data) => setCustomerResults(data.items))
        .catch(() => setCustomerResults([]))
    }, 250)
    return () => window.clearTimeout(t)
  }, [allowed, shiftOpen, paymentMethod, canCredit, canLoyalty, customerQ])

  // Actions
  const addItem = (item: StockItem, qty = 1) => {
    const max = Number(item.qty)
    const price = Number(item.sell_price)
    setCart((prev) => {
      const existing = prev.find((l) => l.stock_item_id === item.id)
      if (existing) {
        const nextQty = Math.min(max, existing.qty + qty)
        return prev.map((l) =>
          l.stock_item_id === item.id
            ? { ...l, qty: nextQty, max_qty: max, image_url: item.image_url || l.image_url }
            : l,
        )
      }
      return [
        ...prev,
        {
          stock_item_id: item.id,
          product_id: item.product_id,
          product_name: item.product_name,
          product_barcode: item.product_barcode,
          image_url: item.image_url,
          sell_price: price,
          qty: Math.min(max, qty),
          max_qty: max,
        },
      ]
    })
    setError('')
    setSearch('')
    setResults([])
    setSearchFocused(false)
    scanRef.current?.focus()
  }

  const onScanEnter = async () => {
    const code = search.trim()
    if (!code) return

    // Avval ochiq natijalardan — tarmoqsiz
    const fromResults =
      results.find((i) => (i.product_barcode || '') === code) ||
      results.find((i) => Number(i.qty) > 0)
    if (fromResults && Number(fromResults.qty) > 0) {
      addItem(fromResults, 1)
      return
    }

    try {
      const found = await api.lookupStock({ barcode: code, q: code })
      if (found && Number(found.qty) > 0) {
        addItem(found, 1)
        return
      }
      setError(t('sales:productNotFoundStock'))
    } catch (err) {
      setError(err instanceof Error ? err.message : t('common:searchFailed'))
    }
  }

  const handleCameraScan = async (code: string): Promise<ScanResultFeedback> => {
    try {
      const found = await api.lookupStock({ barcode: code, q: code })

      if (found && Number(found.qty) > 0) {
        addItem(found, 1)
        return {
          success: true,
          title: found.product_name,
          message: t('sales:addedToCart', {
            price: Number(found.sell_price).toLocaleString('uz-UZ'),
          }),
          code,
        }
      }

      return {
        success: false,
        title: t('sales:productNotFound'),
        message: t('sales:productNotFoundCode', { code }),
        code,
      }
    } catch (err) {
      return {
        success: false,
        title: t('sales:searchError'),
        message: err instanceof Error ? err.message : t('errors:network'),
        code,
      }
    }
  }

  const setQty = (stockItemId: number, qty: number) => {
    setCart((prev) =>
      prev
        .map((l) => {
          if (l.stock_item_id !== stockItemId) return l
          const next = Math.min(l.max_qty, Math.max(0, qty))
          return { ...l, qty: next }
        })
        .filter((l) => l.qty > 0),
    )
  }

  const clearCart = async () => {
    if (cart.length === 0) return
    setCart([])
    setCashAmount('')
    setCardAmount('')
    setDiscount('0')
    setRedeemPoints('')
    setSelectedCustomer(null)
    try {
      localStorage.removeItem(LOCAL_CART_KEY)
      await api.clearPosCart()
      setLastSyncTime(new Date().toLocaleTimeString())
    } catch {
      // ignore
    }
    scanRef.current?.focus()
  }

  const saveHeldCartsToStorage = (list: HeldCart[]) => {
    setHeldCarts(list)
    try {
      localStorage.setItem(LOCAL_HELD_CARTS_KEY, JSON.stringify(list))
    } catch {
      // ignore
    }
  }

  const holdCurrentCart = async () => {
    if (cart.length === 0) return
    const now = new Date()
    const newHold: HeldCart = {
      id: `hold_${Date.now()}`,
      heldAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      date: now.toLocaleDateString(),
      lines: [...cart],
      total,
      subtotal,
      totalQty,
      paymentMethod,
      cashAmount,
      cardAmount,
      discount,
      customer: selectedCustomer,
      redeemPoints,
    }

    const nextHeld = [newHold, ...heldCarts]
    saveHeldCartsToStorage(nextHeld)

    // Backend serverga saqlash
    void api.saveHeldCart(newHold).catch(() => {
      // Offline yoki tarmoq xatosi bo‘lsa, lokalda saqlanadi
    })

    await clearCart()

    setSnackbar({
      id: Date.now(),
      title: 'Savdo saqlab turildi (kutishga olindi)',
      detail: `${newHold.lines.length} xil mahsulot (${money(newHold.total)} so‘m)`,
      time: newHold.heldAt,
    })
  }

  const restoreHeldCart = async (held: HeldCart) => {
    let updatedHeld = heldCarts.filter((h) => h.id !== held.id)

    // Agar joriy korzinkada ham mahsulot bo‘lsa, uni yo‘qotmaslik uchun kutishga olamiz
    if (cart.length > 0) {
      const now = new Date()
      const currentParked: HeldCart = {
        id: `hold_${Date.now()}`,
        heldAt: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        date: now.toLocaleDateString(),
        lines: [...cart],
        total,
        subtotal,
        totalQty,
        paymentMethod,
        cashAmount,
        cardAmount,
        discount,
        customer: selectedCustomer,
        redeemPoints,
      }
      updatedHeld = [currentParked, ...updatedHeld]
      void api.saveHeldCart(currentParked).catch(() => {})

      setSnackbar({
        id: Date.now(),
        title: 'Joriy savat kutishga olindi va tanlangan savat tiklandi',
        detail: `${held.lines.length} xil mahsulot (${money(held.total)} so‘m)`,
        time: held.heldAt,
      })
    } else {
      setSnackbar({
        id: Date.now(),
        title: 'Savat korzinkaga tiklandi',
        detail: `${held.lines.length} xil mahsulot (${money(held.total)} so‘m)`,
        time: held.heldAt,
      })
    }

    // Tiklangan savatni serverdan o‘chirish
    void api.deleteHeldCart(held.id).catch(() => {})

    saveHeldCartsToStorage(updatedHeld)

    setCart(held.lines)
    setPaymentMethod(held.paymentMethod)
    setCashAmount(held.cashAmount)
    setCardAmount(held.cardAmount)
    setDiscount(held.discount)
    setSelectedCustomer(held.customer)
    setRedeemPoints(held.redeemPoints)
    scanRef.current?.focus()
  }

  const deleteHeldCart = (id: string) => {
    const nextHeld = heldCarts.filter((h) => h.id !== id)
    saveHeldCartsToStorage(nextHeld)
    void api.deleteHeldCart(id).catch(() => {})
  }

  const clearAllHeldCarts = () => {
    saveHeldCartsToStorage([])
    void api.clearAllHeldCarts().catch(() => {})
  }

  const createCustomerQuick = async () => {
    if (!newCustomerName.trim()) {
      setError('Mijoz ismini kiriting')
      return
    }
    try {
      const c = await api.createCustomer({
        name: newCustomerName.trim(),
        phone: newCustomerPhone.trim() || null,
      })
      setSelectedCustomer(c)
      setNewCustomerName('')
      setNewCustomerPhone('')
      setCustomerQ('')
      setCustomerResults([])
      setError('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mijoz yaratilmadi')
    }
  }

  const parseMoneyInput = (raw: string) => {
    const cleaned = String(raw ?? '')
      .trim()
      .replace(/\s/g, '')
      .replace(',', '.')
    const n = Number(cleaned)
    return Number.isFinite(n) ? n : 0
  }

  const checkout = async () => {
    if (cart.length === 0) {
      setError(t('sales:cartEmpty'))
      return
    }
    let cash = parseMoneyInput(cashAmount)
    let card = parseMoneyInput(cardAmount)
    if (paymentMethod === 'cash') {
      // Bo‘sh maydon yoki placeholder — aniq summa
      if (!cashAmount.trim() || cash <= 0) cash = total
      // Float drift (masalan 2999.9999998) ni jami bilan tenglashtirish
      if (Math.abs(cash - total) < 0.01) cash = total
      card = 0
    } else if (paymentMethod === 'card') {
      cash = 0
      card = total
    } else if (paymentMethod === 'credit') {
      if (!selectedCustomer) {
        setError(t('sales:creditNeedCustomer'))
        return
      }
      if (creditPreview <= 0) {
        setError(t('sales:creditAmountPositive'))
        return
      }
    }

    setSaving(true)
    setError('')
    try {
      const sale = await api.createSale({
        lines: cart.map((l) => ({
          stock_item_id: l.stock_item_id,
          qty: l.qty,
          unit_price: l.sell_price,
        })),
        payment_method: paymentMethod,
        cash_amount: cash,
        card_amount: card,
        discount: discountN,
        customer_id: selectedCustomer?.id,
        redeem_points: canLoyalty && selectedCustomer && redeemN > 0 ? redeemN : undefined,
        offline_total: total,
      })
      setLastSale(sale)
      setCart([])
      setCashAmount('')
      setCardAmount('')
      setDiscount('0')
      setRedeemPoints('')
      setSelectedCustomer(null)
      setCustomerQ('')
      setHistoryKey((k) => k + 1)
      try {
        localStorage.removeItem(LOCAL_CART_KEY)
        await api.clearPosCart()
      } catch {
        // ignore
      }

      if (sale.status === 'offline_pending') {
        setInfo('Savdo oflayn navbatga qo‘yildi. Internet qaytgach avtomatik sinxronlanadi.')
      } else {
        setInfo('')
        // Avto-chek: WebUSB (yoki Electron/agent agar mavjud) + auto_print
        if (canEreceipt && sale.id) {
          void (async () => {
            try {
              const device = await api.getDeviceSettings()
              if (!device.auto_print) {
                setSnackbar({
                  id: Date.now(),
                  title: `Chek #${sale.id} saqlandi`,
                  detail: 'Avto-chop o‘chirilgan',
                  time: new Date().toLocaleTimeString('uz-UZ', {
                    hour: '2-digit',
                    minute: '2-digit',
                    second: '2-digit',
                  }),
                })
                return
              }
              const res = await printSaleDirect(sale.id, {
                printerName: device.printer_name || undefined,
              })
              setSnackbar({
                id: Date.now(),
                title: res.ok
                  ? `Chek #${sale.id} chop etildi`
                  : `Chek #${sale.id} saqlandi`,
                detail: res.ok
                  ? res.detail || 'Printerga yuborildi'
                  : res.detail || 'Savdo saqlandi, chop qilinmadi',
                time: new Date().toLocaleTimeString('uz-UZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                }),
              })
            } catch (err) {
              console.warn('Avtomatik chop etish xatosi:', err)
              setSnackbar({
                id: Date.now(),
                title: `Chek #${sale.id} saqlandi`,
                detail: 'Savdo muvaffaqiyatli yakunlandi',
                time: new Date().toLocaleTimeString('uz-UZ', {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                }),
              })
            }
          })()
        } else {
          setSnackbar({
            id: Date.now(),
            title: `Chek #${sale.id} saqlandi`,
            detail: 'Savdo muvaffaqiyatli yakunlandi',
            time: new Date().toLocaleTimeString('uz-UZ', {
              hour: '2-digit',
              minute: '2-digit',
              second: '2-digit',
            }),
          })
        }
      }
      scanRef.current?.focus()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Savdo xatosi')
    } finally {
      setSaving(false)
    }
  }

  if (!allowed) return <Navigate to="/" replace />

  if (shiftOpen === null) {
    return (
      <PageShell
        title={t('sales:title', { defaultValue: 'Savdo va Kassa' })}
        description={t('sales:descLoading', { defaultValue: 'Kassa tizimi' })}
      >
        <p className="text-sm text-slate-500">{t('common:loading', { defaultValue: 'Yuklanmoqda...' })}</p>
      </PageShell>
    )
  }

  const change =
    paymentMethod === 'cash'
      ? Math.max(0, (Number(cashAmount) || total) - total)
      : paymentMethod === 'mixed'
        ? Math.max(0, (Number(cashAmount) || 0) + (Number(cardAmount) || 0) - total)
        : 0

  return (
    <PageShell
      title={t('sales:title', { defaultValue: 'Savdo va Kassa' })}
      description={
        tab === 'history'
          ? t('sales:descHistory', { defaultValue: 'Barcha cheklar — qidiruv va filtrlash.' })
          : shiftWindowAllowed && shiftOpen
            ? t('sales:descOpen', { defaultValue: 'Katta assortimentli tezkor kassa terminali.' })
            : t('sales:descClosed', { defaultValue: 'Smena vaqti tashqarida yoki kassa tayyor emas.' })
      }
    >
      {/* Navigation tabs */}
      <div
        role="tablist"
        aria-label="Savdo bo‘limlari"
        className="mb-3 flex gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-900"
      >
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'kassa'}
          onClick={() => setTab('kassa')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            tab === 'kassa'
              ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <ShoppingCart size={14} />
          {t('sales:tabKassa', { defaultValue: 'Kassa terminali' })}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tab === 'history'}
          onClick={() => setTab('history')}
          className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
            tab === 'history'
              ? 'bg-white text-emerald-700 shadow-xs dark:bg-slate-800 dark:text-emerald-400'
              : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          <History size={14} />
          {t('sales:tabHistory', { defaultValue: 'Savdo tarixi' })}
        </button>
      </div>

      {tab === 'kassa' ? (
        <>
          {!shiftWindowAllowed ? (
            <Box className="space-y-3 text-center py-12">
              <ScanBarcode className="mx-auto text-amber-500" size={44} />
              <p className="text-lg font-semibold text-slate-800 dark:text-slate-100">
                {t('sales:notYourWindow', { defaultValue: 'Sizning smena vaqtingiz emas' })}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {shiftWindowReason ||
                  shiftError ||
                  t('sales:tradeBlocked', { defaultValue: 'Hozir savdo qilish mumkin emas.' })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setTab('history')}>
                  {t('sales:tabHistory', { defaultValue: 'Savdo tarixi' })}
                </Button>
              </div>
            </Box>
          ) : !shiftOpen ? (
            <Box className="space-y-3 text-center py-12">
              <ScanBarcode className="mx-auto text-amber-500" size={44} />
              <p className="text-lg font-semibold text-slate-800">
                {t('sales:kassaNotReady', { defaultValue: 'Kassa tayyor emas' })}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {shiftError ||
                  t('sales:sessionFail', {
                    defaultValue: 'Smena sessiyasini ochib bo‘lmadi. Qayta urinib ko‘ring.',
                  })}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                <Button type="button" variant="secondary" onClick={() => setTab('history')}>
                  {t('sales:tabHistory', { defaultValue: 'Savdo tarixi' })}
                </Button>
              </div>
            </Box>
          ) : (
            <div className="space-y-3">
              {/* SAQLANGAN SAVDOLAR (TAB NAV) */}
              <HeldCartsNav
                cartCount={cart.length}
                cartTotal={total}
                heldCarts={heldCarts}
                onRestore={restoreHeldCart}
                onDelete={deleteHeldCart}
                onHoldCurrent={() => void holdCurrentCart()}
                onClearAll={clearAllHeldCarts}
              />

              {/* TOP BAR: Ultra-Fast Barcode Scanner & Search */}
              <div
                ref={searchContainerRef}
                className="relative rounded-xl border border-slate-200 bg-white p-2 sm:p-2.5 shadow-xs"
              >
                <div className="flex flex-col gap-2">
                  <div className="relative w-full">
                    <ScanBarcode
                      size={18}
                      className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-emerald-600"
                    />
                    <input
                      ref={scanRef}
                      value={search}
                      onChange={(e) => {
                        setSearch(e.target.value)
                        setSearchFocused(true)
                      }}
                      onFocus={() => setSearchFocused(true)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void onScanEnter()
                        } else if (e.key === 'Escape') {
                          setSearch('')
                          setSearchFocused(false)
                        }
                      }}
                      placeholder="Shtrix-kod yoki mahsulot nomi..."
                      className="w-full rounded-xl border border-slate-200 bg-slate-50/50 py-2.5 pr-24 pl-9 text-xs sm:text-sm text-slate-900 outline-none transition focus:border-emerald-500 focus:bg-white focus:ring-2 focus:ring-emerald-500/20 font-medium placeholder:text-slate-400"
                      autoFocus
                    />
                    <div className="absolute top-1/2 right-1.5 -translate-y-1/2 flex items-center gap-1">
                      {search ? (
                        <button
                          type="button"
                          onClick={() => {
                            setSearch('')
                            setResults([])
                          }}
                          className="rounded p-1 text-slate-400 hover:text-slate-600"
                          title="Tozalash"
                        >
                          <X size={15} />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => setCameraScannerOpen(true)}
                        className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold shadow-xs transition"
                        title="Kamera orqali skanerlash"
                      >
                        <Camera size={14} />
                        <span>Skaner</span>
                      </button>
                    </div>
                  </div>

                  {/* Top Bar Quick Stats & Status */}
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <div className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700">
                        <ShoppingCart size={13} className="text-emerald-600" />
                        <span>{cart.length} xil</span>
                        <span className="text-slate-300">|</span>
                        <span>{totalQty.toLocaleString('uz-UZ')} dona</span>
                      </div>

                      {cartSyncing ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2 py-1 text-xs font-medium text-amber-700">
                          <Loader2 size={12} className="animate-spin text-amber-600" />
                          Saqlanmoqda...
                        </span>
                      ) : lastSyncTime ? (
                        <span
                          title={`Server bilan sinxronlangan: ${lastSyncTime}`}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700"
                        >
                          <CheckCircle2 size={12} className="text-emerald-600" />
                          Savat saqlangan
                        </span>
                      ) : null}
                    </div>

                    {cart.length > 0 ? (
                      <div className="flex items-center gap-1.5">
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void holdCurrentCart()}
                          className="!py-1 !px-2.5 !h-7.5 !text-xs !font-semibold !text-amber-800 !bg-amber-50 hover:!bg-amber-100 !border-amber-300"
                          title="Savatni saqlab turish (kutishga qo‘yish)"
                        >
                          <PauseCircle size={13} className="text-amber-600" />
                          <span>Saqlab turish</span>
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          onClick={() => void clearCart()}
                          className="!py-1 !px-2 !h-7.5 !text-xs !text-rose-600 hover:!bg-rose-50 hover:!border-rose-200"
                          title="Savatni tozalash"
                        >
                          <Trash2 size={13} />
                          <span className="hidden sm:inline">Tozalash</span>
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Instant Search Dropdown Popup */}
                {searchFocused && (searching || results.length > 0 || search.trim()) ? (
                  <div className="absolute top-full right-0 left-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                    {searching ? (
                      <p className="flex items-center gap-2 px-3 py-3 text-sm text-slate-500">
                        <Loader2 size={16} className="animate-spin text-emerald-600" />
                        Katalog va ombordan qidirilmoqda...
                      </p>
                    ) : results.length > 0 ? (
                      <ul className="space-y-1">
                        {results.map((item) => (
                          <li key={item.id}>
                            <button
                              type="button"
                              onClick={() => addItem(item, 1)}
                              className="flex w-full items-center justify-between gap-3 rounded-xl p-2.5 text-left transition hover:bg-emerald-50/70"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center">
                                  {item.image_url ? (
                                    <img
                                      src={stockImageSrc(item.image_url)}
                                      alt={item.product_name}
                                      className="h-full w-full object-contain p-0.5"
                                    />
                                  ) : (
                                    <Package size={18} className="text-slate-300" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <p className="font-semibold text-sm text-slate-900 truncate">
                                    {item.product_name}
                                  </p>
                                  <p className="text-xs text-slate-500">
                                    Qoldiq: <span className="font-medium text-slate-700">{Number(item.qty).toLocaleString('uz-UZ')}</span>
                                    {item.product_barcode ? ` · ${item.product_barcode}` : ''}
                                  </p>
                                </div>
                              </div>
                              <span className="shrink-0 text-sm font-bold text-emerald-700">
                                {money(Number(item.sell_price))} so‘m
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="px-3 py-3 text-center text-sm text-slate-400">
                        Mos mahsulot topilmadi
                      </p>
                    )}
                  </div>
                ) : null}
              </div>

              {/* MAIN POS WORKSPACE: Left = Wide Cart Table, Right = Sticky Checkout Panel */}
              <div className="grid gap-3 lg:grid-cols-12 items-stretch">
                {/* 1. WIDE CART TABLE (8 COLUMNS) */}
                <div className="lg:col-span-8 flex flex-col">
                  <div className="rounded-xl border border-slate-200 bg-white p-3 shadow-xs h-full flex flex-col min-h-[460px]">
                    <div className="mb-2.5 flex items-center justify-between shrink-0">
                      <div className="flex items-center gap-2">
                        <ShoppingCart size={16} className="text-emerald-600" />
                        <h2 className="text-sm font-bold text-slate-900">
                          Savatdagi mahsulotlar
                        </h2>
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                          {cart.length} xil · {totalQty.toLocaleString('uz-UZ')} dona
                        </span>
                      </div>
                      <span className="text-[11px] text-slate-400">
                        Sahifa yangilansa ham ma’lumotlar saqlanadi
                      </span>
                    </div>

                    {cart.length === 0 ? (
                      <div className="flex-1 flex flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-200 bg-slate-50/50 py-12 px-4 text-center">
                        <div className="grid h-12 w-12 place-items-center rounded-xl bg-white border border-slate-200 text-emerald-600 shadow-xs mb-2">
                          <ScanBarcode size={24} />
                        </div>
                        <p className="text-sm font-bold text-slate-800">Savat bo‘sh</p>
                        <p className="mt-0.5 text-xs text-slate-500 max-w-xs">
                          Shtrix-kodni skanerlang yoki yuqoridagi qidiruv maydonidan mahsulot qo‘shing.
                        </p>
                      </div>
                    ) : (
                      <div className="flex-1 min-h-0 flex flex-col overflow-hidden rounded-xl border border-slate-200">
                        {/* 1. MOBILE RESPONSIVE CART CARDS (< 640px) */}
                        <div className="sm:hidden flex-1 min-h-0 overflow-y-auto divide-y divide-slate-100 p-1.5 space-y-1.5">
                          {cart.map((line) => (
                            <div
                              key={line.stock_item_id}
                              className="flex items-start gap-2.5 p-2 rounded-xl bg-slate-50/70 border border-slate-100"
                            >
                              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-white flex items-center justify-center mt-0.5">
                                {line.image_url ? (
                                  <img
                                    src={stockImageSrc(line.image_url)}
                                    alt={line.product_name}
                                    className="h-full w-full object-contain p-0.5"
                                    loading="lazy"
                                  />
                                ) : (
                                  <Package size={16} className="text-slate-300" />
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-1">
                                  <p className="font-bold text-xs leading-snug text-slate-900 line-clamp-2">
                                    {line.product_name}
                                  </p>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setCart((prev) =>
                                        prev.filter((l) => l.stock_item_id !== line.stock_item_id),
                                      )
                                    }
                                    className="text-slate-400 hover:text-rose-600 p-1 -mr-1 -mt-1 active:scale-90 transition"
                                    title="O‘chirish"
                                  >
                                    <Trash2 size={13} />
                                  </button>
                                </div>

                                <div className="flex items-center justify-between text-[11px] text-slate-500 mt-0.5">
                                  <span>{money(line.sell_price)} so‘m</span>
                                  <span className="font-bold text-emerald-700">
                                    {money(line.sell_price * line.qty)} so‘m
                                  </span>
                                </div>

                                <div className="mt-1.5 flex items-center justify-between">
                                  <span className="text-[10px] text-slate-400 truncate max-w-[120px]">
                                    {line.product_barcode ? `Shtrix: ${line.product_barcode}` : ''}
                                  </span>

                                  <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                                    <button
                                      type="button"
                                      onClick={() => setQty(line.stock_item_id, line.qty - 1)}
                                      className="grid h-6 w-6 place-items-center rounded text-slate-600 hover:bg-slate-100 active:scale-95"
                                      title="Kamaytirish"
                                    >
                                      <Minus size={11} />
                                    </button>
                                    <input
                                      type="number"
                                      min={0.001}
                                      max={line.max_qty}
                                      step={1}
                                      value={line.qty}
                                      onChange={(e) =>
                                        setQty(line.stock_item_id, Number(e.target.value) || 0)
                                      }
                                      className="h-6 w-11 rounded text-center text-xs font-bold text-slate-900 outline-none"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => setQty(line.stock_item_id, line.qty + 1)}
                                      className="grid h-6 w-6 place-items-center rounded text-slate-600 hover:bg-slate-100 active:scale-95"
                                      title="Ko‘paytirish"
                                    >
                                      <Plus size={11} />
                                    </button>
                                  </div>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* 2. DESKTOP WIDE TABLE (>= 640px) */}
                        <div className="hidden sm:block flex-1 min-h-0 overflow-x-auto overflow-y-auto">
                          <table className="min-w-full divide-y divide-slate-200 text-left text-xs">
                            <thead className="sticky top-0 z-10 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500 shadow-xs">
                              <tr>
                                <th className="w-8 px-2 py-2 text-center">#</th>
                                <th className="w-10 px-1 py-2 text-center">Rasm</th>
                                <th className="px-2.5 py-2">Mahsulot</th>
                                <th className="px-2.5 py-2 text-right">Narxi</th>
                                <th className="px-2.5 py-2 text-center">Miqdor</th>
                                <th className="px-2.5 py-2 text-right">Summa</th>
                                <th className="w-10 px-1 py-2 text-center"></th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 bg-white">
                              {cart.map((line, idx) => (
                                <tr
                                  key={line.stock_item_id}
                                  className="transition-colors hover:bg-slate-50/80"
                                >
                                  <td className="px-2 py-2 text-center text-xs font-semibold text-slate-400">
                                    {idx + 1}
                                  </td>
                                  <td className="px-1 py-2 text-center">
                                    <div className="h-8 w-8 mx-auto overflow-hidden rounded-md border border-slate-200 bg-slate-50 flex items-center justify-center">
                                      {line.image_url ? (
                                        <img
                                          src={stockImageSrc(line.image_url)}
                                          alt={line.product_name}
                                          className="h-full w-full object-contain p-0.5"
                                          loading="lazy"
                                        />
                                      ) : (
                                        <Package size={15} className="text-slate-300" />
                                      )}
                                    </div>
                                  </td>
                                  <td className="px-2.5 py-2 min-w-[12rem]">
                                    <p className="font-semibold text-xs leading-snug text-slate-900 line-clamp-2">
                                      {line.product_name}
                                    </p>
                                    <p className="mt-0.5 text-[11px] text-slate-400">
                                      {line.product_barcode ? `Shtrix: ${line.product_barcode}` : ''}
                                      {line.max_qty < 999999 ? ` · Ombor: ${line.max_qty}` : ''}
                                    </p>
                                  </td>
                                  <td className="whitespace-nowrap px-2.5 py-2 text-right text-xs font-medium text-slate-700">
                                    {money(line.sell_price)}
                                  </td>
                                  <td className="px-2.5 py-2 whitespace-nowrap">
                                    <div className="flex items-center justify-center gap-1">
                                      <button
                                        type="button"
                                        className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
                                        onClick={() => setQty(line.stock_item_id, line.qty - 1)}
                                        title="Kamaytirish"
                                      >
                                        <Minus size={12} />
                                      </button>
                                      <input
                                        type="number"
                                        min={0.001}
                                        max={line.max_qty}
                                        step={1}
                                        value={line.qty}
                                        onChange={(e) =>
                                          setQty(line.stock_item_id, Number(e.target.value) || 0)
                                        }
                                        className="h-7 w-14 rounded-md border border-slate-200 bg-white px-1 text-center text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                                      />
                                      <button
                                        type="button"
                                        className="grid h-7 w-7 place-items-center rounded-md border border-slate-200 bg-white text-slate-600 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700 active:scale-95"
                                        onClick={() => setQty(line.stock_item_id, line.qty + 1)}
                                        title="Ko‘paytirish"
                                      >
                                        <Plus size={12} />
                                      </button>
                                    </div>
                                  </td>
                                  <td className="whitespace-nowrap px-2.5 py-2 text-right text-xs font-bold text-slate-900">
                                    {money(line.sell_price * line.qty)}
                                  </td>
                                  <td className="px-1 py-2 text-center">
                                    <button
                                      type="button"
                                      className="inline-flex h-7 w-7 items-center justify-center rounded-md text-rose-500 transition hover:bg-rose-50 hover:text-rose-700 active:scale-95"
                                      onClick={() =>
                                        setCart((prev) =>
                                          prev.filter((l) => l.stock_item_id !== line.stock_item_id),
                                        )
                                      }
                                      title="O‘chirish"
                                    >
                                      <Trash2 size={14} />
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        {/* Cart Table Summary Footer */}
                        <div className="shrink-0 flex flex-wrap items-center justify-between border-t border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs text-slate-600">
                          <span>
                            Jami: <b>{cart.length}</b> xil (<b>{totalQty.toLocaleString('uz-UZ')}</b> dona)
                          </span>
                          <span>
                            Oraliq summa: <b>{money(subtotal)} so‘m</b>
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* 2. CHECKOUT & PAYMENT PANEL (4 COLUMNS) */}
                <div className="lg:col-span-4 flex flex-col">
                  <div className="rounded-xl border border-slate-200 bg-white p-2.5 shadow-xs space-y-2 h-full flex flex-col justify-between min-h-[460px]">
                    {/* Compact Total Card */}
                    <div className="rounded-xl bg-emerald-600 px-3 py-2 text-white shadow-xs">
                      <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-emerald-100">
                        <span>Jami to‘lov summasi</span>
                        <span className="font-normal text-emerald-200">Oraliq: {money(subtotal)}</span>
                      </div>
                      <div className="mt-1 flex items-baseline justify-between gap-2">
                        <p className="text-2xl font-black tracking-tight">
                          {money(total)}{' '}
                          <span className="text-xs font-semibold text-emerald-200">so‘m</span>
                        </p>
                        {discountN > 0 ? (
                          <span className="text-xs font-semibold text-amber-200">
                            -{money(discountN)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Discount Input */}
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
                      <span className="text-xs font-medium text-slate-700 shrink-0">Chegirma (so‘m):</span>
                      <input
                        type="number"
                        min={0}
                        value={discount}
                        onChange={(e) => setDiscount(e.target.value)}
                        placeholder="0"
                        className="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 text-right text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>

                    {/* Payment Method Selector */}
                    <div>
                      <span className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-slate-500">
                        {t('sales:paymentMethod')}
                      </span>
                      <div className="grid grid-cols-2 min-[380px]:grid-cols-4 gap-1">
                        {(
                          [
                            ['cash', t('sales:pay.cash'), Banknote],
                            ['card', t('sales:pay.card'), CreditCard],
                            ['mixed', t('sales:pay.mixed'), WalletCards],
                            ...(canCredit
                              ? ([['credit', t('sales:pay.credit'), RotateCcw]] as const)
                              : []),
                          ] as const
                        ).map(([value, label, Icon]) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() => setPaymentMethod(value)}
                            className={`flex items-center justify-center gap-1 rounded-lg py-2 px-1 text-xs font-semibold transition active:scale-95 ${
                              paymentMethod === value
                                ? 'bg-emerald-600 text-white shadow-xs ring-1 ring-emerald-600'
                                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <Icon size={13} className="shrink-0" />
                            <span className="truncate">{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Credit panel */}
                    {paymentMethod === 'credit' ? (
                      <CreditCheckoutPanel
                        selectedCustomer={selectedCustomer}
                        onClearCustomer={() => {
                          setSelectedCustomer(null)
                          setRedeemPoints('')
                        }}
                        onSelectCustomer={(c) => {
                          setSelectedCustomer(c)
                          setCustomerResults([])
                          setCustomerQ('')
                        }}
                        customerQ={customerQ}
                        onCustomerQChange={setCustomerQ}
                        customerResults={customerResults}
                        newCustomerName={newCustomerName}
                        newCustomerPhone={newCustomerPhone}
                        onNewNameChange={setNewCustomerName}
                        onNewPhoneChange={setNewCustomerPhone}
                        onCreateCustomer={() => void createCustomerQuick()}
                        creditPreview={creditPreview}
                        cashAmount={cashAmount}
                        cardAmount={cardAmount}
                        onCashChange={setCashAmount}
                        onCardChange={setCardAmount}
                      />
                    ) : null}

                    {/* Loyalty panel */}
                    {canLoyalty && paymentMethod !== 'credit' ? (
                      <LoyaltyCheckoutPanel
                        selectedCustomer={selectedCustomer}
                        onClearCustomer={() => {
                          setSelectedCustomer(null)
                          setRedeemPoints('')
                        }}
                        onSelectCustomer={(c) => {
                          setSelectedCustomer(c)
                          setCustomerResults([])
                          setCustomerQ('')
                        }}
                        customerQ={customerQ}
                        onCustomerQChange={setCustomerQ}
                        customerResults={customerResults}
                        newCustomerName={newCustomerName}
                        newCustomerPhone={newCustomerPhone}
                        onNewNameChange={setNewCustomerName}
                        onNewPhoneChange={setNewCustomerPhone}
                        onCreateCustomer={() => void createCustomerQuick()}
                        redeemPoints={redeemPoints}
                        onRedeemPointsChange={setRedeemPoints}
                        redeemDiscount={redeemDiscount}
                        settings={loyaltySettings}
                      />
                    ) : null}

                    {/* Cash & Change Calculator */}
                    {paymentMethod === 'cash' || paymentMethod === 'mixed' ? (
                      <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-slate-700 shrink-0">Naqd olingan:</span>
                          <input
                            type="number"
                            min={0}
                            value={cashAmount}
                            onChange={(e) => setCashAmount(e.target.value)}
                            placeholder={String(total)}
                            className="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 text-right text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        {/* Quick Cash Buttons */}
                        <div className="grid grid-cols-4 gap-1">
                          {[
                            ['Aniq', String(total)],
                            ['+10k', String(Math.ceil((total + 10000) / 10000) * 10000)],
                            ['+50k', String(Math.ceil((total + 50000) / 50000) * 50000)],
                            ['+100k', String(Math.ceil((total + 100000) / 100000) * 100000)],
                          ].map(([lbl, val]) => (
                            <button
                              key={lbl}
                              type="button"
                              onClick={() => setCashAmount(val)}
                              className="rounded border border-slate-200 bg-white py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-200 transition text-center"
                            >
                              {lbl}
                            </button>
                          ))}
                        </div>

                        {change > 0 ? (
                          <div className="flex items-center justify-between rounded-md bg-emerald-50 border border-emerald-200 px-2 py-1 text-xs">
                            <span className="text-emerald-700 font-medium">Qaytim:</span>
                            <span className="text-xs font-bold text-emerald-800">
                              {money(change)} so‘m
                            </span>
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {paymentMethod === 'mixed' ? (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50/60 px-2.5 py-1.5">
                        <span className="text-xs font-medium text-slate-700 shrink-0">Karta orqali:</span>
                        <input
                          type="number"
                          min={0}
                          value={cardAmount}
                          onChange={(e) => setCardAmount(e.target.value)}
                          className="h-7 w-28 rounded-md border border-slate-200 bg-white px-2 text-right text-xs font-bold text-slate-900 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    ) : null}

                    {error ? (
                      <p className="rounded-lg bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700 font-medium">
                        {error}
                      </p>
                    ) : null}
                    {info ? (
                      <p className="rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-800">
                        {info}
                      </p>
                    ) : null}

                    {/* ACTION BUTTONS: Saqlab turish (Hold) & To'lovni yakunlash (Checkout) */}
                    <div className="flex flex-col sm:flex-row gap-2 pt-1">
                      <Button
                        type="button"
                        variant="secondary"
                        disabled={saving || cart.length === 0}
                        onClick={() => void holdCurrentCart()}
                        className="w-full sm:w-auto !h-10 px-3 !text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 border-amber-300 flex items-center justify-center gap-1.5 shrink-0"
                        title="Savatni kutishga olish (Saqlab turish)"
                      >
                        <PauseCircle size={15} className="text-amber-600" />
                        <span>Saqlab turish</span>
                      </Button>

                      <Button
                        className="w-full sm:flex-1 !h-10 !text-xs sm:!text-sm !font-bold shadow-md shadow-emerald-600/20 active:scale-[0.99] transition-all rounded-lg flex items-center justify-center gap-2 truncate"
                        disabled={
                          saving ||
                          cart.length === 0 ||
                          (paymentMethod === 'credit' && !selectedCustomer)
                        }
                        onClick={() => void checkout()}
                      >
                        {saving ? (
                          <span className="inline-flex items-center gap-2">
                            <Loader2 size={16} className="animate-spin" />
                            Saqlanmoqda...
                          </span>
                        ) : paymentMethod === 'credit' ? (
                          `Nasiyaga yozish · ${money(creditPreview)} so‘m`
                        ) : (
                          `To‘lovni yakunlash · ${money(total)} so‘m`
                        )}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {canEreceipt ? (
            <SaleReceiptModal
              saleId={lastSale?.id ?? null}
              open={receiptOpen}
              onClose={() => setReceiptOpen(false)}
            />
          ) : null}

          <BarcodeCameraScannerModal
            isOpen={cameraScannerOpen}
            onClose={() => {
              setCameraScannerOpen(false)
              scanRef.current?.focus()
            }}
            onScan={handleCameraScan}
          />
        </>
      ) : (
        <SalesHistorySection
          refreshKey={historyKey}
          shiftOnlyId={shiftId}
          canReturn={hasModule('17')}
          canCancel={hasModule('14')}
          onReturnClick={
            hasModule('17') ? (saleId) => navigate(`/returns?sale=${saleId}`) : undefined
          }
        />
      )}
      {/* Pastki o'ng burchakdagi Snackbar bildirishnomasi */}
      {snackbar ? (
        <aside
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-white p-3.5 shadow-2xl shadow-emerald-950/15 max-w-sm animate-in fade-in slide-in-from-bottom-5 duration-200"
        >
          <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-emerald-100 text-emerald-700">
            <Printer size={18} />
          </div>
          <div className="min-w-0 flex-1 leading-snug">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-900">{snackbar.title}</p>
              <span className="text-[10px] text-slate-400 font-medium">{snackbar.time}</span>
            </div>
            {snackbar.detail ? (
              <p className="mt-0.5 text-xs text-slate-500 truncate">{snackbar.detail}</p>
            ) : null}
          </div>
          <button
            type="button"
            onClick={() => setSnackbar(null)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
            aria-label={t('common:close', { defaultValue: 'Yopish' })}
          >
            <X size={14} />
          </button>
        </aside>
      ) : null}
    </PageShell>
  )
}
