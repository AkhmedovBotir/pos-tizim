import i18n from '@/shared/i18n'
import { API_BASE } from './config'
import { getStoredLocale } from '@/shared/i18n/locales'
import { redirectToLogin } from './authFlash'
const TOKEN_KEY = 'pos_store_token'
const BRANCH_KEY = 'pos_store_branch_id'

export type TenantStatus = 'active' | 'trial' | 'inactive'
export type StoreActor = 'owner' | 'employee'

export type StoreTenant = {
  id: number
  store_code?: string | null
  name: string
  phone: string
  city: string
  address: string | null
  status: TenantStatus
  modules: string[]
  created_at: string
  updated_at: string
}

export type StoreEmployeeSession = {
  id: number
  name: string
  phone: string
  role_id: number
  role_name: string
  role_code: string
  is_active: boolean
}

export type BranchSession = {
  id: number
  code: string
  name: string
  city: string | null
  is_main: boolean
  is_active: boolean
}

export type StoreBranch = {
  id: number
  tenant_id: number
  code: string
  name: string
  city: string | null
  address: string | null
  phone: string | null
  is_main: boolean
  is_active: boolean
  created_at: string
  updated_at: string
}

export type BranchCreateInput = {
  name: string
  code?: string | null
  city?: string | null
  address?: string | null
  phone?: string | null
}

export type BranchUpdateInput = {
  name?: string
  code?: string | null
  city?: string | null
  address?: string | null
  phone?: string | null
  is_active?: boolean
}

export type HqSummary = {
  multi_branch_enabled: boolean
  branches: StoreBranch[]
  message: string
}

export type StoreSession = {
  actor: StoreActor
  tenant: StoreTenant
  employee: StoreEmployeeSession | null
  /** UI da ochiladigan modullar (xodim uchun filterlangan) */
  modules: string[]
  module_hotkeys?: Record<string, string>
  multi_branch_enabled?: boolean
  branches?: BranchSession[]
  active_branch?: BranchSession | null
}

export type StoreLoginResponse = {
  access_token: string
  token_type: string
  role: string
  panel: string
  actor: StoreActor
  tenant: StoreTenant
  employee: StoreEmployeeSession | null
  modules: string[]
  module_hotkeys?: Record<string, string>
  multi_branch_enabled?: boolean
  branches?: BranchSession[]
  active_branch?: BranchSession | null
}

export type RoleOption = {
  id: number
  name: string
  code: string
  description: string | null
  is_active: boolean
}

export type Employee = {
  id: number
  tenant_id: number
  name: string
  phone: string
  role_id: number
  role_name: string
  role_code: string
  modules: string[]
  is_active: boolean
  created_at: string
  updated_at: string
}

export type EmployeeCreateInput = {
  name: string
  phone: string
  password: string
  role_id: number
  modules: string[]
}

export type EmployeeUpdateInput = {
  name?: string
  phone?: string
  password?: string
  role_id?: number
  modules?: string[]
  is_active?: boolean
}

export type ShiftStatus = 'open' | 'closed'

export type Shift = {
  id: number
  tenant_id: number
  branch_id?: number
  opened_by_actor: string
  opened_by_id: number | null
  opened_by_name: string
  closed_by_actor: string | null
  closed_by_id: number | null
  closed_by_name: string | null
  opening_cash: string | number
  closing_cash: string | number | null
  expected_cash: string | number | null
  difference: string | number | null
  note: string | null
  status: ShiftStatus
  template_id?: number | null
  opened_at: string
  closed_at: string | null
}

export type ShiftOpenInput = {
  opening_cash: number
  note?: string | null
  template_id?: number | null
}

export type ShiftCloseInput = {
  closing_cash: number
  note?: string | null
}

export type ShiftTemplateEmployee = {
  employee_id: number
  employee_name: string
}

export type ShiftTemplate = {
  id: number
  tenant_id: number
  branch_id: number
  name: string
  start_time: string
  end_time: string
  is_active: boolean
  employee_ids: number[]
  employees: ShiftTemplateEmployee[]
  created_at: string
  updated_at: string
}

export type ShiftTemplateCreateInput = {
  name: string
  start_time: string
  end_time: string
  is_active?: boolean
  employee_ids?: number[]
}

export type ShiftTemplateUpdateInput = {
  name?: string
  start_time?: string
  end_time?: string
  is_active?: boolean
}

export type ShiftAccess = {
  allowed: boolean
  reason: string | null
  active_template: ShiftTemplate | null
  current_shift: Shift | null
  local_time: string | null
}

export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
  total_amount?: string | number
  cash_total?: string | number
  card_total?: string | number
}

export type CatalogProductImage = {
  id: number
  url: string
  sort_order: number
}

export type CatalogProduct = {
  id: number
  mxik_code: string
  name: string
  name_uz?: string | null
  name_ru?: string | null
  barcode: string | null
  brand: string | null
  attribute: string | null
  category_id: number | null
  category_name: string | null
  subcategory_id: number | null
  subcategory_name: string | null
  is_active: boolean
  images: CatalogProductImage[]
}

/** Gateway orqali katalog rasm URL */
export function catalogImageSrc(url: string | null | undefined): string {
  if (!url) return ''
  if (url.startsWith('http')) return url
  return `${API_BASE}/catalog${url.startsWith('/') ? url : `/${url}`}`
}

export const stockImageSrc = catalogImageSrc

/** Gateway orqali chek logo (/sales/ereceipt/media/... yoki /sales/media/...) */
export function ereceiptImageSrc(url: string): string {
  if (!url) return ''
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('http')) return url
  return `${API_BASE}${url.startsWith('/') ? url : `/${url}`}`
}

export type ReceiptBlockType = 'logo' | 'text' | 'divider' | 'meta' | 'items' | 'totals'

export type ReceiptBlock = {
  id: string
  type: ReceiptBlockType
  content?: string | null
  align?: 'left' | 'center' | 'right' | null
  bold?: boolean | null
  size?: 'sm' | 'md' | 'lg' | null
  style?: 'dash' | 'equals' | 'double' | 'space' | null
  fields?: string[] | null
}

export type ReceiptTemplate = {
  id: number
  tenant_id: number
  name: string
  is_default: boolean
  paper_width_mm: number
  chars_per_line: number
  effective_chars: number
  logo_url: string | null
  logo_width_percent: number
  blocks: ReceiptBlock[]
  created_at: string
  updated_at: string
}

export type ReceiptPreset = {
  key: string
  name: string
  description: string
  paper_width_mm: number
  chars_per_line: number
  logo_width_percent: number
  blocks: ReceiptBlock[]
}

export type ReceiptPlaceholder = { key: string; label: string }

export type EreceiptSettings = {
  tenant_id: number
  auto_print: boolean
  auto_sms: boolean
  auto_telegram: boolean
  sms_enabled: boolean
  telegram_enabled: boolean
  sms_provider_note: string | null
  telegram_bot_token: string | null
  telegram_chat_hint: string | null
  sms_on_sale: boolean
  sms_on_credit: boolean
  sms_on_debt_due: boolean
  sms_on_debt_paid: boolean
  sms_debt_due_days: number
  sms_tpl_credit: string | null
  sms_tpl_debt_due: string | null
  sms_tpl_receipt: string | null
  sms_tpl_debt_paid: string | null
  sms_receipt_base_url: string | null
  sms_gateway_ready: boolean
  paper_width_mm: number
  logo_url: string | null
  logo_width_percent: number
  show_logo: boolean
  show_meta: boolean
  show_items: boolean
  show_totals: boolean
  header_lines: string[]
  footer_lines: string[]
  updated_at: string | null
}

export type ReceiptPreviewLine = {
  text: string
  align: string
  bold: boolean
  size: string
  kind: string
  logo_url: string | null
  logo_width_percent: number | null
}

export type ReceiptTicketItem = {
  name: string
  qty: string
  price: string
  total: string
}

/** Qoshida uslubidagi strukturali chek */
export type ReceiptTicketData = {
  check_label: string
  datetime: string
  shop_name: string
  seller_name: string
  customer_line: string | null
  logo_url: string | null
  logo_width_percent: number
  header_extra: string[]
  items: ReceiptTicketItem[]
  total: string
  payment_method: string
  payment_label: string
  cash_amount: string | null
  card_amount: string | null
  change_amount: string | null
  discount: string | null
  status_text: string
  footer_lines: string[]
  show_items: boolean
  show_totals: boolean
  locale?: string
  market_url?: string | null
  qr_caption?: string | null
  qr_image_data_url?: string | null
}

export type ReceiptPreview = {
  paper_width_mm: number
  chars_per_line: number
  line_count: number
  approx_height_mm: number
  lines: ReceiptPreviewLine[]
  plain_text: string
  sample_context: Record<string, string>
  ticket?: ReceiptTicketData | null
}

export type ReceiptTextStats = {
  length: number
  chars_per_line: number
  lines_needed: number
  fits_one_line: boolean
  overflow: number
}

export type StockItem = {
  id: number
  tenant_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  mxik_code: string | null
  image_url?: string | null
  qty: string | number
  min_qty: string | number
  sell_price: string | number
  buy_price: string | number | null
  is_active: boolean
  is_low: boolean
  created_at: string
  updated_at: string
}

export type StockListParams = {
  page?: number
  page_size?: number
  q?: string
  low_only?: boolean
  in_stock_only?: boolean
  active_only?: boolean
  /** POS: catalog rasm sync o‘tkazib yuborish */
  skip_images?: boolean
}

export type StockLinkInput = {
  product_id: number
  sell_price: number
  min_qty?: number
  qty?: number
  buy_price?: number | null
}

export type StockUpdateInput = {
  sell_price?: number
  min_qty?: number
  buy_price?: number | null
  is_active?: boolean
}

export type StockAdjustInput = {
  delta_qty: number
  reason?: string | null
}

export type ReceiptLineInput = {
  product_id: number
  qty: number
  buy_price?: number | null
  sell_price?: number | null
}

export type ReceiptCreateInput = {
  note?: string | null
  supplier_id?: number | null
  lines: ReceiptLineInput[]
}

export type ReceiptLine = {
  id: number
  stock_item_id: number
  product_id: number
  product_name: string
  qty: string | number
  buy_price: string | number | null
  sell_price: string | number | null
}

export type Receipt = {
  id: number
  tenant_id: number
  supplier_id?: number | null
  supplier_name?: string | null
  note: string | null
  created_by_actor: string
  created_by_id: number | null
  created_by_name: string
  created_at: string
  lines: ReceiptLine[]
}

export type AgentDraftLine = {
  id: number
  product_id: number | null
  product_name: string
  product_barcode: string | null
  qty: string | number
  buy_price: string | number | null
  sell_price: string | number | null
  sort_order: number
}

export type AgentDraft = {
  id: number
  tenant_id: number
  branch_id: number
  status: string
  input_mode: string
  telegram_user_id: string | null
  telegram_chat_id: string | null
  telegram_username: string | null
  note: string | null
  raw_transcript: string | null
  created_at: string
  reviewed_at: string | null
  reviewed_by_name: string | null
  receipt_id: number | null
  lines: AgentDraftLine[]
}

export type AgentDraftPage = {
  items: AgentDraft[]
  total: number
  page: number
  page_size: number
  pages: number
}

export type AgentDraftLineUpdate = {
  id?: number | null
  product_id?: number | null
  product_name: string
  product_barcode?: string | null
  qty: number
  buy_price?: number | null
  sell_price?: number | null
  sort_order?: number
}

export type Supplier = {
  id: number
  tenant_id: number
  name: string
  phone: string | null
  address: string | null
  note: string | null
  is_active: boolean
  receipts_count: number
  receipts_total: string | number
  created_at: string
  updated_at: string
}

export type SupplierPage = Paginated<Supplier>

export type SupplierCreateInput = {
  name: string
  phone?: string | null
  address?: string | null
  note?: string | null
}

export type SupplierUpdateInput = {
  name?: string
  phone?: string | null
  address?: string | null
  note?: string | null
  is_active?: boolean
}

export type PaymentMethod = 'cash' | 'card' | 'mixed' | 'credit'

export type SaleLine = {
  id: number
  stock_item_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  mxik_code: string | null
  qty: string | number
  unit_price: string | number
  line_total: string | number
  qty_returned?: string | number
  qty_returnable?: string | number
}

export type Sale = {
  id: number
  tenant_id: number
  branch_id?: number
  shift_id: number
  sold_by_actor: string
  sold_by_id: number | null
  sold_by_name: string
  subtotal: string | number
  discount: string | number
  total: string | number
  payment_method: PaymentMethod | string
  cash_amount: string | number
  card_amount: string | number
  change_amount: string | number
  credit_amount?: string | number
  customer_id?: number | null
  customer_name?: string | null
  note: string | null
  status: string
  client_uuid?: string | null
  created_at: string
  returned_amount?: string | number
  lines: SaleLine[]
}

export type SaleCreateInput = {
  lines: { stock_item_id: number; qty: number; unit_price?: number }[]
  payment_method: PaymentMethod
  cash_amount?: number
  card_amount?: number
  discount?: number
  note?: string | null
  customer_id?: number | null
  redeem_points?: number
  /** Oflayn navbat idempotentlik (modul 20) */
  client_uuid?: string
  /** Faqat oflayn UI — serverga yuborilmaydi */
  offline_total?: number
}

export type PosCartLine = {
  stock_item_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  image_url?: string | null
  sell_price: number
  qty: number
  max_qty: number
}

export type PosCartPayload = {
  lines: PosCartLine[]
  payment_method?: PaymentMethod
  cash_amount?: string
  card_amount?: string
  discount?: string
  customer_id?: number | null
  redeem_points?: string
  note?: string | null
}

export type HeldCart = {
  id: string
  heldAt: string
  date: string
  lines: PosCartLine[]
  total: number
  subtotal: number
  totalQty: number
  paymentMethod: PaymentMethod
  cashAmount: string
  cardAmount: string
  discount: string
  customer: Customer | null
  redeemPoints: string
}

export type Customer = {
  id: number
  tenant_id: number
  name: string
  phone: string | null
  note: string | null
  is_active: boolean
  balance: string | number
  total_charged: string | number
  total_paid: string | number
  loyalty_points?: string | number
  telegram_chat_id?: string | null
  telegram_linked_at?: string | null
  created_at: string
  updated_at: string
}

export type LoyaltySettings = {
  tenant_id: number
  is_active: boolean
  earn_amount: string | number
  earn_points: string | number
  redeem_point_value: string | number
  min_redeem_points: string | number
  updated_at?: string | null
}

export type LoyaltyLedgerEntry = {
  id: number
  customer_id: number
  entry_type: string
  points: string | number
  balance_after: string | number
  sale_id: number | null
  supplier_id?: number | null
  supplier_name?: string | null
  supplier_phone?: string | null
  courier_assigned_at?: string | null
  note: string | null
  created_by_name: string
  created_at: string
}

export type LoyaltyCustomerRow = {
  customer: Customer
  sales_count: number
  sales_total: string | number
}

export type LoyaltyCustomerPage = Paginated<LoyaltyCustomerRow> & {
  members_count: number
  points_total: string | number
}

export type LoyaltySaleBrief = {
  id: number
  total: string | number
  payment_method: string
  status: string
  created_at: string
  discount: string | number
}

export type LoyaltyProfile = {
  customer: Customer
  sales_count: number
  sales_total: string | number
  ledger: LoyaltyLedgerEntry[]
  recent_sales: LoyaltySaleBrief[]
  settings: LoyaltySettings
}

export type ReservationSettings = {
  tenant_id: number
  is_active: boolean
  default_hold_hours: number
  deposit_percent: string | number
  require_customer: boolean
  require_deposit: boolean
  auto_hold_stock: boolean
  updated_at?: string | null
}

export type ReservationLine = {
  id: number
  stock_item_id: number
  product_id: number
  product_name: string
  product_barcode: string | null
  qty: string | number
  unit_price: string | number
  line_total: string | number
}

export type Reservation = {
  id: number
  tenant_id: number
  status: string
  customer_id: number | null
  customer_name: string | null
  customer_phone: string | null
  subtotal: string | number
  deposit_amount: string | number
  deposit_method: string | null
  remaining_amount: string | number
  hold_until: string | null
  stock_held: boolean
  sale_id: number | null
  supplier_id?: number | null
  supplier_name?: string | null
  supplier_phone?: string | null
  courier_assigned_at?: string | null
  note: string | null
  lines_count: number
  created_by_actor?: string
  created_by_name: string
  created_at: string
  updated_at: string
  confirmed_at: string | null
  fulfilled_at: string | null
  lines: ReservationLine[]
}

export type MarketTemplateId =
  | 'classic'
  | 'modern'
  | 'compact'
  | 'gallery'
  | 'minimal'

export type MarketTemplateInfo = {
  id: MarketTemplateId
  name: string
  description: string
}

export type MarketSettings = {
  tenant_id: number
  branch_id: number
  is_enabled: boolean
  slug: string | null
  template: string
  title: string | null
  tagline: string | null
  phone: string | null
  address: string | null
  welcome_text: string | null
  auto_confirm: boolean
  show_stock_qty: boolean
  public_path: string | null
  updated_at?: string | null
}

export type MarketProduct = {
  stock_item_id: number
  product_id: number
  name: string
  barcode: string | null
  image_url: string | null
  sell_price: string | number
  qty: string | number | null
}

export type MarketPublic = {
  slug: string
  title: string
  tagline: string | null
  phone: string | null
  address: string | null
  welcome_text: string | null
  template: string
  show_stock_qty: boolean
  products: MarketProduct[]
}

export type MarketOrderInput = {
  first_name: string
  last_name: string
  customer_phone: string
  note?: string | null
  lines: { stock_item_id: number; qty: number }[]
}

export type MarketOrderResult = {
  reservation_id: number
  status: string
  subtotal: string | number
  message: string
}

export type ReservationPage = Paginated<Reservation> & {
  held_count: number
  draft_count: number
}

export type ReservationLineInput = {
  stock_item_id: number
  product_id?: number | null
  product_name?: string | null
  product_barcode?: string | null
  qty: number
  unit_price: number
}

export type ReservationCreateInput = {
  customer_id?: number | null
  customer_name?: string | null
  customer_phone?: string | null
  deposit_amount?: number | null
  deposit_method?: 'cash' | 'card' | 'mixed' | 'none' | null
  note?: string | null
  confirm?: boolean
  lines: ReservationLineInput[]
}

export type CustomerPage = Paginated<Customer> & {
  total_debt: string | number
  debtors_count: number
}

export type CreditEntry = {
  id: number
  customer_id: number
  entry_type: string
  amount: string | number
  pay_method: string | null
  sale_id: number | null
  return_id: number | null
  shift_id: number | null
  note: string | null
  created_by_name: string
  created_at: string
}

export type CustomerDetail = {
  customer: Customer
  entries: CreditEntry[]
}

export type CustomerCreateInput = {
  name: string
  phone?: string | null
  note?: string | null
}

export type CreditPaymentInput = {
  amount: number
  pay_method: 'cash' | 'card' | 'mixed'
  note?: string | null
}

export type ReportSummary = {
  date_from: string
  date_to: string
  sales_count: number
  sales_total: string | number
  cash_total: string | number
  card_total: string | number
  credit_total: string | number
  discount_total: string | number
  returns_count: number
  returns_total: string | number
  net_sales: string | number
  cost_total: string | number
  gross_profit: string | number
  credit_payments: string | number
  open_debt: string | number
  avg_ticket: string | number
}

export type DailyReportRow = {
  day: string
  sales_count: number
  sales_total: string | number
  cash_total: string | number
  card_total: string | number
  credit_total: string | number
  returns_total: string | number
  net_sales: string | number
}

export type DailyReport = {
  date_from: string
  date_to: string
  items: DailyReportRow[]
}

export type TopProductRow = {
  product_id: number
  product_name: string
  qty: string | number
  revenue: string | number
}

export type TopProductsReport = {
  date_from: string
  date_to: string
  items: TopProductRow[]
}

export type PaymentSlice = {
  method: string
  label: string
  amount: string | number
  share: string | number
}

export type PaymentBreakdown = {
  date_from: string
  date_to: string
  items: PaymentSlice[]
}

export type ExpenseCategory =
  | 'rent'
  | 'salary'
  | 'utilities'
  | 'supply'
  | 'transport'
  | 'tax'
  | 'other'

export type Expense = {
  id: number
  tenant_id: number
  category: ExpenseCategory | string
  title: string
  amount: string | number
  pay_method: string
  spent_on: string
  note: string | null
  created_by_name: string
  created_at: string
}

export type ExpensePage = Paginated<Expense> & {
  expenses_total: string | number
}

export type ExpenseCreateInput = {
  category: ExpenseCategory
  title: string
  amount: number
  pay_method: 'cash' | 'card' | 'transfer'
  spent_on: string
  note?: string | null
}

export type ExpenseCategorySlice = {
  category: string
  label: string
  amount: string | number
  share: string | number
}

export type FinanceOverview = {
  date_from: string
  date_to: string
  sales_total: string | number
  returns_total: string | number
  net_sales: string | number
  cost_total: string | number
  gross_profit: string | number
  expenses_total: string | number
  profit: string | number
  credit_payments: string | number
  open_debt: string | number
  by_category: ExpenseCategorySlice[]
}

export type PayMode = 'salary' | 'kpi' | 'salary_kpi'

export type PayrollProfile = {
  id: number
  tenant_id: number
  subject_type: 'owner' | 'employee'
  employee_id: number | null
  display_name: string
  pay_mode: PayMode
  fixed_salary: string | number
  kpi_percent: string | number
  is_active: boolean
  note: string | null
  created_at: string
  updated_at: string
}

export type PayrollProfileUpsert = {
  subject_type: 'owner' | 'employee'
  employee_id?: number | null
  display_name: string
  pay_mode: PayMode
  fixed_salary: number
  kpi_percent: number
  is_active?: boolean
  note?: string | null
}

export type PayrollPersonRow = {
  subject_type: 'owner' | 'employee'
  employee_id: number | null
  display_name: string
  pay_mode: PayMode | null
  fixed_salary: string | number
  kpi_percent: string | number
  profile_id: number | null
  is_active: boolean
  sales_count: number
  sales_total: string | number
  salary_part: string | number
  kpi_part: string | number
  payout_total: string | number
  has_profile: boolean
}

export type PayrollCalc = {
  date_from: string
  date_to: string
  people: PayrollPersonRow[]
  total_sales: string | number
  total_salary: string | number
  total_kpi: string | number
  total_payout: string | number
}

export type MotivationLevel = 'none' | 'bronze' | 'silver' | 'gold' | 'platinum'
export type MotivationSortBy = 'points' | 'sales' | 'count'

export type MotivationSettings = {
  id: number
  tenant_id: number
  is_active: boolean
  daily_goal: string | number
  monthly_goal: string | number
  points_per_sale: string | number
  points_per_100k: string | number
  level_bronze: string | number
  level_silver: string | number
  level_gold: string | number
  level_platinum: string | number
  note: string | null
  created_at: string
  updated_at: string
}

export type MotivationSettingsUpdate = {
  is_active?: boolean
  daily_goal?: number
  monthly_goal?: number
  points_per_sale?: number
  points_per_100k?: number
  level_bronze?: number
  level_silver?: number
  level_gold?: number
  level_platinum?: number
  note?: string | null
}

export type MotivationPersonRow = {
  rank: number
  subject_type: 'owner' | 'employee'
  employee_id: number | null
  display_name: string
  sales_count: number
  sales_total: string | number
  points: string | number
  level: MotivationLevel
  is_me: boolean
}

export type MotivationLeaderboard = {
  date_from: string
  date_to: string
  sort_by: MotivationSortBy
  settings: MotivationSettings
  people: MotivationPersonRow[]
  total_sales: string | number
  total_count: number
  my_rank: number | null
}

export type MotivationMe = {
  date_from: string
  date_to: string
  person: MotivationPersonRow | null
  settings: MotivationSettings
  today_sales: string | number
  month_sales: string | number
  daily_goal: string | number
  monthly_goal: string | number
  daily_progress_pct: string | number
  monthly_progress_pct: string | number
}

export type DeviceSettings = {
  tenant_id: number
  printer_name: string
  printer_connection: string
  paper_width_mm: number
  auto_print: boolean
  printer_device_token?: string | null
  scanner_enabled: boolean
  scanner_name: string
  scanner_suffix: string
  scanner_max_interval_ms: number
  scale_enabled: boolean
  cash_drawer_enabled: boolean
  customer_display_enabled: boolean
  last_sync_at: string | null
  last_sync_note: string | null
  updated_at: string | null
}

export type DeviceSettingsUpdate = Partial<{
  printer_name: string
  printer_connection: string
  paper_width_mm: number
  auto_print: boolean
  scanner_enabled: boolean
  scanner_name: string
  scanner_suffix: string
  scanner_max_interval_ms: number
}>

/** Extension sozlamalari (hozir: 24 Telegram) — sales/extensions */
export type ExtensionSettings = {
  tenant_id: number
  module_id: string
  payload: Record<string, unknown>
  updated_at: string | null
}

export type TelegramVerifyResult = {
  ok: boolean
  bot_id: number | null
  bot_username: string | null
  bot_name: string | null
  can_join_groups: boolean | null
  detail: string
  settings: ExtensionSettings | null
}

export type TelegramWebhookInfo = {
  payload_webhook_url: string | null
  webhook_set_at: string | null
  polling_enabled: boolean
  public_api_base: string | null
  telegram: Record<string, unknown>
}

export type TelegramWebhookSetResult = {
  ok: boolean
  webhook_url: string | null
  detail: string
  settings: ExtensionSettings | null
}

export type TelegramDebtJobResult = {
  sent: number
  skipped: number
  failed: number
  no_debtors?: number
  detail?: string | null
  details: string[]
}

export type DebtRemindSmsItem = {
  customer_id: number
  name: string
  phone: string | null
  ok: boolean
  detail: string | null
}

export type DebtRemindSmsResult = {
  sent: number
  failed: number
  skipped: number
  items: DebtRemindSmsItem[]
}

export type AuditEvent = {
  id: number
  tenant_id: number
  action: string
  entity_type: string
  entity_id: number | null
  amount: string | number | null
  summary: string
  detail: string | null
  created_by_name: string
  created_by_actor: string
  created_at: string
}

export type AuditSummary = {
  cancels_count: number
  cancels_amount: string | number
  discounts_count: number
  discounts_amount: string | number
  shift_diff_count: number
  shift_diff_abs: string | number
  events_total: number
}

export type SaleListParams = {
  page?: number
  page_size?: number
  shift_id?: number
  q?: string
  status?: string
  payment_method?: string
  sold_by_id?: number
  branch_id?: number
  min_amount?: number | string
  max_amount?: number | string
  order_by?: string
  date_from?: string
  date_to?: string
}

export type ReportExport = {
  id: string
  tenant_id: number
  created_by_name: string
  scope: string
  filters_summary: string
  status: 'pending' | 'processing' | 'completed' | 'failed'
  total_rows: number
  total_amount: string | number
  file_name: string | null
  download_url: string | null
  error_message: string | null
  created_at: string
  completed_at: string | null
}

export type ReturnReason = 'defective' | 'wrong' | 'warranty' | 'other'

export type SaleReturnLine = {
  id: number
  sale_line_id: number
  stock_item_id: number
  product_id: number
  product_name: string
  qty: string | number
  unit_price: string | number
  line_total: string | number
}

export type SaleReturn = {
  id: number
  tenant_id: number
  sale_id: number
  shift_id: number | null
  created_by_actor: string
  created_by_id: number | null
  created_by_name: string
  reason_type: ReturnReason | string
  note: string | null
  refund_method: PaymentMethod | string
  refund_amount: string | number
  created_at: string
  lines: SaleReturnLine[]
}

export type ReturnCreateInput = {
  sale_id: number
  lines: { sale_line_id: number; qty: number }[]
  reason_type: ReturnReason
  note?: string | null
  refund_method: PaymentMethod
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

export function getActiveBranchId(): number | null {
  const raw = localStorage.getItem(BRANCH_KEY)
  if (!raw) return null
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function setActiveBranchId(id: number | null) {
  if (id && id > 0) localStorage.setItem(BRANCH_KEY, String(id))
  else localStorage.removeItem(BRANCH_KEY)
}

type ApiOptions = {
  method?: string
  body?: unknown
  auth?: boolean
}

function isNetworkError(err: unknown): boolean {
  if (err instanceof TypeError) return true
  const msg = err instanceof Error ? err.message : String(err)
  return /failed to fetch|network|load failed|offline/i.test(msg)
}

async function enqueueOfflineSale(payload: SaleCreateInput): Promise<Sale> {
  const { enqueueSale, pendingToLocalSale, refreshPendingCount } = await import(
    '@/shared/lib/offline'
  )
  const { offline_total, ...rest } = payload
  const sumPay = Number(payload.cash_amount || 0) + Number(payload.card_amount || 0)
  const total = offline_total != null && offline_total > 0 ? offline_total : sumPay
  const row = await enqueueSale(rest, {
    total,
    lines_count: payload.lines.length,
    payment_method: payload.payment_method,
  })
  void refreshPendingCount()
  return pendingToLocalSale(row)
}

function formatApiDetail(data: unknown, status: number): string {
  const fallback = i18n.t('errors:api', { status, defaultValue: `API xato ${status}` })
  if (!data || typeof data !== 'object') return fallback
  const detail = (data as { detail?: unknown }).detail
  if (typeof detail === 'string') return detail
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (typeof item === 'string') return item
        if (item && typeof item === 'object' && 'msg' in item) {
          const loc = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.join('.')
            : ''
          return loc ? `${loc}: ${(item as { msg: string }).msg}` : String((item as { msg: string }).msg)
        }
        return JSON.stringify(item)
      })
      .join('; ')
  }
  return fallback
}

function isAuthOrErrorPath(): boolean {
  if (typeof window === 'undefined') return true
  const path = `${window.location.pathname}${window.location.hash}`
  return /\/(login|401|403|404|500)(\/|$|\?|#)/.test(path)
}

function handleUnauthorized(status: number, auth: boolean) {
  if (!auth || typeof window === 'undefined') return
  // Faqat 401 — sessiya tugagan. 403 modul ruxsatini bildiradi:
  // sahifani /403 ga otkazmaslik kerak (aks holda Savdo ochiq bo‘lsa ham
  // chek/mijoz API 403 da butun UI «Ruxsat yo‘q» bo‘lib qoladi).
  if (status === 401) {
    setToken(null)
    setActiveBranchId(null)
    if (!isAuthOrErrorPath()) {
      redirectToLogin(
        i18n.t('auth:sessionExpired', { defaultValue: 'Sessiya tugagan. Qayta kiring.' }),
      )
    }
  }
}

/** POS skaner/lookup — qisqa muddatli xotira keshi */
const POS_LOOKUP_TTL_MS = 45_000
const _posLookupCache = new Map<string, { at: number; item: StockItem | null }>()

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (options.body !== undefined) headers['Content-Type'] = 'application/json'
  {
    const locale = getStoredLocale()
    headers['X-Locale'] = locale
    headers['Accept-Language'] = locale
  }
  const useAuth = options.auth !== false
  if (useAuth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    const branchId = getActiveBranchId()
    if (branchId) headers['X-Branch-Id'] = String(branchId)
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (response.status === 204) return undefined as T
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    handleUnauthorized(response.status, useAuth)
    throw new Error(formatApiDetail(data, response.status))
  }
  return data as T
}

export const api = {
  login: (phone: string, password: string) =>
    request<StoreLoginResponse>('/tenant/tenants/login', {
      method: 'POST',
      body: { phone, password },
      auth: false,
    }),
  me: () => request<StoreSession>('/tenant/tenants/me'),
  getModuleHotkeys: () => request<Record<string, string>>('/tenant/tenants/modules/hotkeys'),

  listBranches: (activeOnly = false) =>
    request<StoreBranch[]>(
      `/tenant/branches${activeOnly ? '?active_only=true' : ''}`,
    ),
  getHqSummary: () => request<HqSummary>('/tenant/branches/hq'),
  createBranch: (payload: BranchCreateInput) =>
    request<StoreBranch>('/tenant/branches', { method: 'POST', body: payload }),
  updateBranch: (id: number, payload: BranchUpdateInput) =>
    request<StoreBranch>(`/tenant/branches/${id}`, { method: 'PUT', body: payload }),
  setMainBranch: (id: number) =>
    request<StoreBranch>(`/tenant/branches/${id}/set-main`, { method: 'POST' }),

  listActiveRoles: () => request<RoleOption[]>('/auth/roles/active'),

  listEmployees: () => request<Employee[]>('/tenant/employees'),
  createEmployee: (payload: EmployeeCreateInput) =>
    request<Employee>('/tenant/employees', { method: 'POST', body: payload }),
  updateEmployee: (id: number, payload: EmployeeUpdateInput) =>
    request<Employee>(`/tenant/employees/${id}`, { method: 'PUT', body: payload }),
  deleteEmployee: (id: number) =>
    request<void>(`/tenant/employees/${id}`, { method: 'DELETE' }),

  listShifts: () => request<Shift[]>('/sales/shifts'),
  shiftAccess: () => request<ShiftAccess>('/sales/shifts/access'),
  listShiftTemplates: () => request<ShiftTemplate[]>('/sales/shifts/templates'),
  createShiftTemplate: (payload: ShiftTemplateCreateInput) =>
    request<ShiftTemplate>('/sales/shifts/templates', { method: 'POST', body: payload }),
  updateShiftTemplate: (id: number, payload: ShiftTemplateUpdateInput) =>
    request<ShiftTemplate>(`/sales/shifts/templates/${id}`, { method: 'PUT', body: payload }),
  deleteShiftTemplate: (id: number) =>
    request<void>(`/sales/shifts/templates/${id}`, { method: 'DELETE' }),
  setShiftTemplateEmployees: (id: number, employee_ids: number[]) =>
    request<ShiftTemplate>(`/sales/shifts/templates/${id}/employees`, {
      method: 'PUT',
      body: { employee_ids },
    }),
  currentShift: async () => {
    try {
      const cur = await request<Shift | null>('/sales/shifts/current')
      const { cacheCurrentShift, isOfflineModuleEnabled } = await import('@/shared/lib/offline')
      if (isOfflineModuleEnabled()) void cacheCurrentShift(cur)
      return cur
    } catch (err) {
      const { isOfflineModuleEnabled, isBrowserOnline, loadCachedCurrentShift } = await import(
        '@/shared/lib/offline'
      )
      if (isOfflineModuleEnabled() && (!isBrowserOnline() || isNetworkError(err))) {
        return loadCachedCurrentShift()
      }
      throw err
    }
  },
  ensureShift: async () => {
    const shift = await request<Shift>('/sales/shifts/ensure', { method: 'POST' })
    const { cacheCurrentShift, isOfflineModuleEnabled } = await import('@/shared/lib/offline')
    if (isOfflineModuleEnabled()) void cacheCurrentShift(shift)
    return shift
  },
  openShift: async (payload: ShiftOpenInput) => {
    const shift = await request<Shift>('/sales/shifts/open', { method: 'POST', body: payload })
    const { cacheCurrentShift, isOfflineModuleEnabled } = await import('@/shared/lib/offline')
    if (isOfflineModuleEnabled()) void cacheCurrentShift(shift)
    return shift
  },
  closeShift: async (id: number, payload: ShiftCloseInput) => {
    const shift = await request<Shift>(`/sales/shifts/${id}/close`, {
      method: 'POST',
      body: payload,
    })
    const { cacheCurrentShift, isOfflineModuleEnabled } = await import('@/shared/lib/offline')
    if (isOfflineModuleEnabled()) void cacheCurrentShift(null)
    return shift
  },

  lookupStock: async (params: { barcode?: string; q?: string }) => {
    const barcode = params.barcode?.trim() || ''
    const q = params.q?.trim() || ''
    const cacheKey = `b:${barcode}|q:${q}`
    const hit = _posLookupCache.get(cacheKey)
    if (hit && Date.now() - hit.at < POS_LOOKUP_TTL_MS) {
      return hit.item
    }

    const qs = new URLSearchParams()
    if (barcode) qs.set('barcode', barcode)
    if (q) qs.set('q', q)
    qs.set('skip_images', 'true')
    const query = qs.toString()
    try {
      const item = await request<StockItem | null>(
        `/inventory/stock/lookup${query ? `?${query}` : ''}`,
      )
      _posLookupCache.set(cacheKey, { at: Date.now(), item })
      if (_posLookupCache.size > 200) {
        const oldest = _posLookupCache.keys().next().value
        if (oldest) _posLookupCache.delete(oldest)
      }
      if (item) {
        void import('@/shared/lib/offline').then(({ cacheStockItem, isOfflineModuleEnabled }) => {
          if (isOfflineModuleEnabled()) void cacheStockItem(item)
        })
      }
      return item
    } catch (err) {
      const offline = await import('@/shared/lib/offline')
      if (
        offline.isOfflineModuleEnabled() &&
        (!offline.isBrowserOnline() || isNetworkError(err))
      ) {
        return offline.lookupCachedStock(params)
      }
      throw err
    }
  },

  listSales: (params: SaleListParams = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.shift_id != null) qs.set('shift_id', String(params.shift_id))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.status) qs.set('status', params.status)
    if (params.payment_method) qs.set('payment_method', params.payment_method)
    if (params.sold_by_id != null) qs.set('sold_by_id', String(params.sold_by_id))
    if (params.branch_id != null) qs.set('branch_id', String(params.branch_id))
    if (params.min_amount != null && String(params.min_amount).trim())
      qs.set('min_amount', String(params.min_amount).trim())
    if (params.max_amount != null && String(params.max_amount).trim())
      qs.set('max_amount', String(params.max_amount).trim())
    if (params.order_by) qs.set('order_by', params.order_by)
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<Paginated<Sale>>(`/sales/sales${query ? `?${query}` : ''}`)
  },
  listExports: (limit = 50) => request<ReportExport[]>(`/sales/reports/exports?limit=${limit}`),
  createExport: (payload: { scope?: string; filters?: Record<string, unknown> }) =>
    request<ReportExport>('/sales/reports/exports', { method: 'POST', body: payload }),
  deleteExport: (id: string) =>
    request<{ status: string; deleted: boolean }>(`/sales/reports/exports/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    }),
  downloadExport: async (id: string, fileName?: string) => {
    const token = getToken()
    const branchId = getActiveBranchId()
    const headers: Record<string, string> = {}
    if (token) headers.Authorization = `Bearer ${token}`
    if (branchId) headers['X-Branch-Id'] = String(branchId)
    const res = await fetch(`${API_BASE}/sales/reports/exports/${encodeURIComponent(id)}/download`, {
      headers,
    })
    if (!res.ok) throw new Error('Eksport faylini yuklab olishda xatolik')
    const blob = await res.blob()
    const url = window.URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = fileName || `savdolar_${id}.xlsx`
    document.body.appendChild(a)
    a.click()
    a.remove()
    window.URL.revokeObjectURL(url)
  },
  getPosCart: () => request<PosCartPayload>('/sales/sales/cart'),
  savePosCart: (payload: PosCartPayload) =>
    request<PosCartPayload>('/sales/sales/cart', { method: 'PUT', body: payload }),
  clearPosCart: () => request<{ status: string }>('/sales/sales/cart', { method: 'DELETE' }),
  getHeldCarts: () => request<HeldCart[]>('/sales/sales/held-carts'),
  saveHeldCart: (payload: HeldCart) =>
    request<HeldCart>('/sales/sales/held-carts', { method: 'POST', body: payload }),
  deleteHeldCart: (heldId: string) =>
    request<{ status: string }>(`/sales/sales/held-carts/${encodeURIComponent(heldId)}`, {
      method: 'DELETE',
    }),
  clearAllHeldCarts: () =>
    request<{ status: string }>('/sales/sales/held-carts', { method: 'DELETE' }),
  createSale: async (payload: SaleCreateInput) => {
    const { isOfflineModuleEnabled, isBrowserOnline } = await import('@/shared/lib/offline')
    const offlineOn = isOfflineModuleEnabled()
    const { offline_total: _ot, ...body } = payload
    void _ot

    const tryOnline = () => request<Sale>('/sales/sales', { method: 'POST', body })

    if (offlineOn && !isBrowserOnline()) {
      return enqueueOfflineSale(payload)
    }

    try {
      return await tryOnline()
    } catch (err) {
      if (offlineOn && isNetworkError(err)) {
        return enqueueOfflineSale(payload)
      }
      throw err
    }
  },
  getSale: (id: number) => request<Sale>(`/sales/sales/${id}`),

  listReturns: (params: { limit?: number; sale_id?: number } = {}) => {
    const qs = new URLSearchParams()
    if (params.limit != null) qs.set('limit', String(params.limit))
    if (params.sale_id != null) qs.set('sale_id', String(params.sale_id))
    const query = qs.toString()
    return request<SaleReturn[]>(`/sales/returns${query ? `?${query}` : ''}`)
  },
  createReturn: (payload: ReturnCreateInput) =>
    request<SaleReturn>('/sales/returns', { method: 'POST', body: payload }),
  getReturn: (id: number) => request<SaleReturn>(`/sales/returns/${id}`),

  listCustomers: (
    params: { page?: number; page_size?: number; q?: string; debt_only?: boolean } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.debt_only) qs.set('debt_only', 'true')
    const query = qs.toString()
    return request<CustomerPage>(`/sales/credit/customers${query ? `?${query}` : ''}`)
  },
  createCustomer: (payload: CustomerCreateInput) =>
    request<Customer>('/sales/credit/customers', { method: 'POST', body: payload }),
  getCustomer: (id: number) => request<CustomerDetail>(`/sales/credit/customers/${id}`),
  updateCustomer: (id: number, payload: Partial<CustomerCreateInput> & { is_active?: boolean }) =>
    request<Customer>(`/sales/credit/customers/${id}`, { method: 'PUT', body: payload }),
  payCustomerDebt: (id: number, payload: CreditPaymentInput) =>
    request<CustomerDetail>(`/sales/credit/customers/${id}/payments`, {
      method: 'POST',
      body: payload,
    }),
  remindDebtorsSms: (customerIds: number[]) =>
    request<DebtRemindSmsResult>('/sales/credit/customers/remind-sms', {
      method: 'POST',
      body: { customer_ids: customerIds },
    }),

  reportSummary: (params: { date_from?: string; date_to?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<ReportSummary>(`/sales/reports/summary${query ? `?${query}` : ''}`)
  },
  reportDaily: (params: { date_from?: string; date_to?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<DailyReport>(`/sales/reports/daily${query ? `?${query}` : ''}`)
  },
  reportTopProducts: (params: { date_from?: string; date_to?: string; limit?: number } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    if (params.limit != null) qs.set('limit', String(params.limit))
    const query = qs.toString()
    return request<TopProductsReport>(`/sales/reports/top-products${query ? `?${query}` : ''}`)
  },
  reportPayments: (params: { date_from?: string; date_to?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<PaymentBreakdown>(`/sales/reports/payments${query ? `?${query}` : ''}`)
  },

  financeOverview: (params: { date_from?: string; date_to?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<FinanceOverview>(`/sales/finance/overview${query ? `?${query}` : ''}`)
  },
  listExpenses: (
    params: {
      page?: number
      page_size?: number
      date_from?: string
      date_to?: string
      category?: string
      q?: string
    } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    if (params.category) qs.set('category', params.category)
    if (params.q?.trim()) qs.set('q', params.q.trim())
    const query = qs.toString()
    return request<ExpensePage>(`/sales/finance/expenses${query ? `?${query}` : ''}`)
  },
  createExpense: (payload: ExpenseCreateInput) =>
    request<Expense>('/sales/finance/expenses', { method: 'POST', body: payload }),
  updateExpense: (id: number, payload: Partial<ExpenseCreateInput>) =>
    request<Expense>(`/sales/finance/expenses/${id}`, { method: 'PUT', body: payload }),
  deleteExpense: (id: number) =>
    request<void>(`/sales/finance/expenses/${id}`, { method: 'DELETE' }),

  listPayrollProfiles: (activeOnly = false) =>
    request<PayrollProfile[]>(
      `/sales/payroll/profiles${activeOnly ? '?active_only=true' : ''}`,
    ),
  upsertPayrollProfile: (payload: PayrollProfileUpsert) =>
    request<PayrollProfile>('/sales/payroll/profiles', { method: 'POST', body: payload }),
  updatePayrollProfile: (id: number, payload: Partial<PayrollProfileUpsert>) =>
    request<PayrollProfile>(`/sales/payroll/profiles/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  deletePayrollProfile: (id: number) =>
    request<void>(`/sales/payroll/profiles/${id}`, { method: 'DELETE' }),
  calculatePayroll: (params: { date_from: string; date_to: string }) => {
    const qs = new URLSearchParams()
    qs.set('date_from', params.date_from)
    qs.set('date_to', params.date_to)
    return request<PayrollCalc>(`/sales/payroll/calculate?${qs}`)
  },

  getMotivationSettings: () => request<MotivationSettings>('/sales/motivation/settings'),
  updateMotivationSettings: (payload: MotivationSettingsUpdate) =>
    request<MotivationSettings>('/sales/motivation/settings', {
      method: 'PUT',
      body: payload,
    }),
  motivationLeaderboard: (params: {
    date_from: string
    date_to: string
    sort_by?: MotivationSortBy
  }) => {
    const qs = new URLSearchParams()
    qs.set('date_from', params.date_from)
    qs.set('date_to', params.date_to)
    if (params.sort_by) qs.set('sort_by', params.sort_by)
    return request<MotivationLeaderboard>(`/sales/motivation/leaderboard?${qs}`)
  },
  motivationMe: (params: { date_from: string; date_to: string }) => {
    const qs = new URLSearchParams()
    qs.set('date_from', params.date_from)
    qs.set('date_to', params.date_to)
    return request<MotivationMe>(`/sales/motivation/me?${qs}`)
  },

  getDeviceSettings: () => request<DeviceSettings>('/sales/devices/settings'),
  updateDeviceSettings: (payload: DeviceSettingsUpdate) =>
    request<DeviceSettings>('/sales/devices/settings', { method: 'PUT', body: payload }),
  syncDevices: (payload: {
    printer_found?: boolean
    scanner_ready?: boolean
    printer_name?: string | null
    note?: string | null
  }) =>
    request<{ ok: boolean; settings: DeviceSettings; detail: string }>(
      '/sales/devices/sync',
      { method: 'POST', body: payload },
    ),

  getExtensionSettings: (moduleId: string) =>
    request<ExtensionSettings>(`/sales/extensions/${moduleId}`),
  putExtensionSettings: (moduleId: string, payload: Record<string, unknown>) =>
    request<ExtensionSettings>(`/sales/extensions/${moduleId}`, {
      method: 'PUT',
      body: { payload },
    }),
  verifyTelegramBot: (botToken?: string) =>
    request<TelegramVerifyResult>('/sales/extensions/24/verify', {
      method: 'POST',
      body: botToken ? { bot_token: botToken } : {},
    }),
  setTelegramWebhook: () =>
    request<TelegramWebhookSetResult>('/sales/extensions/24/webhook/set', {
      method: 'POST',
      body: {},
    }),
  deleteTelegramWebhook: () =>
    request<TelegramWebhookSetResult>('/sales/extensions/24/webhook', {
      method: 'DELETE',
    }),
  getTelegramWebhookInfo: () =>
    request<TelegramWebhookInfo>('/sales/extensions/24/webhook/info'),
  sendTelegramTestMessage: (chatId: string, text?: string) =>
    request<{ ok: boolean; detail: string }>('/sales/extensions/24/test-message', {
      method: 'POST',
      body: { chat_id: chatId, text },
    }),
  runTelegramDebtReminders: () =>
    request<TelegramDebtJobResult>('/sales/extensions/24/debt-reminders', {
      method: 'POST',
      body: {},
    }),

  listAuditEvents: (
    params: {
      page?: number
      page_size?: number
      action?: string
      q?: string
      date_from?: string
      date_to?: string
    } = {},
  ) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.action) qs.set('action', params.action)
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<Paginated<AuditEvent>>(`/sales/audit/events${query ? `?${query}` : ''}`)
  },
  auditSummary: (params: { date_from?: string; date_to?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.date_from) qs.set('date_from', params.date_from)
    if (params.date_to) qs.set('date_to', params.date_to)
    const query = qs.toString()
    return request<AuditSummary>(`/sales/audit/summary${query ? `?${query}` : ''}`)
  },
  cancelSale: (saleId: number, reason: string) =>
    request<Sale>(`/sales/audit/sales/${saleId}/cancel`, {
      method: 'POST',
      body: { reason },
    }),

  searchCatalogProducts: (params: { page?: number; page_size?: number; q?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    const query = qs.toString()
    return request<Paginated<CatalogProduct>>(
      `/catalog/products${query ? `?${query}` : ''}`,
    )
  },

  listStock: async (params: StockListParams = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.low_only) qs.set('low_only', 'true')
    if (params.in_stock_only) qs.set('in_stock_only', 'true')
    if (params.active_only) qs.set('active_only', 'true')
    if (params.skip_images) qs.set('skip_images', 'true')
    const query = qs.toString()
    try {
      const page = await request<Paginated<StockItem>>(
        `/inventory/stock${query ? `?${query}` : ''}`,
      )
      if (page.items?.length) {
        void import('@/shared/lib/offline').then(({ cacheStockItems, isOfflineModuleEnabled }) => {
          if (isOfflineModuleEnabled()) void cacheStockItems(page.items)
        })
      }
      return page
    } catch (err) {
      const { isOfflineModuleEnabled, isBrowserOnline, searchCachedStock } = await import(
        '@/shared/lib/offline'
      )
      if (isOfflineModuleEnabled() && (!isBrowserOnline() || isNetworkError(err))) {
        const items = params.q?.trim()
          ? await searchCachedStock(params.q, params.page_size ?? 20)
          : []
        return {
          items,
          total: items.length,
          page: 1,
          page_size: items.length || 20,
          pages: 1,
        }
      }
      throw err
    }
  },
  linkStockProduct: (payload: StockLinkInput) =>
    request<StockItem>('/inventory/stock', { method: 'POST', body: payload }),
  updateStockItem: (id: number, payload: StockUpdateInput) =>
    request<StockItem>(`/inventory/stock/${id}`, { method: 'PUT', body: payload }),
  adjustStock: (id: number, payload: StockAdjustInput) =>
    request<StockItem>(`/inventory/stock/${id}/adjust`, { method: 'POST', body: payload }),
  listReceipts: (limit = 50) =>
    request<Receipt[]>(`/inventory/receipts?limit=${limit}`),
  createReceipt: (payload: ReceiptCreateInput) =>
    request<Receipt>('/inventory/receipts', { method: 'POST', body: payload }),

  matchAgentProduct: (q: string, limit = 8) => {
    const qs = new URLSearchParams({ q, limit: String(limit) })
    return request<{
      items: Array<{
        id: number
        name: string
        barcode: string | null
        match_score?: number
      }>
    }>(`/inventory/agent-drafts/match-product?${qs}`)
  },
  listAgentDrafts: (params: { page?: number; page_size?: number; status?: string } = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.status != null) qs.set('status', params.status)
    const query = qs.toString()
    return request<AgentDraftPage>(`/inventory/agent-drafts${query ? `?${query}` : ''}`)
  },
  getAgentDraft: (id: number) => request<AgentDraft>(`/inventory/agent-drafts/${id}`),
  updateAgentDraft: (
    id: number,
    payload: { note?: string | null; lines?: AgentDraftLineUpdate[] },
  ) =>
    request<AgentDraft>(`/inventory/agent-drafts/${id}`, {
      method: 'PATCH',
      body: payload,
    }),
  approveAgentDraft: (id: number) =>
    request<AgentDraft>(`/inventory/agent-drafts/${id}/approve`, { method: 'POST' }),
  rejectAgentDraft: (id: number) =>
    request<AgentDraft>(`/inventory/agent-drafts/${id}/reject`, { method: 'POST' }),

  listSuppliers: (params: {
    page?: number
    page_size?: number
    q?: string
    active_only?: boolean
  } = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.active_only) qs.set('active_only', 'true')
    const query = qs.toString()
    return request<SupplierPage>(`/inventory/suppliers${query ? `?${query}` : ''}`)
  },
  getSupplier: (id: number) => request<Supplier>(`/inventory/suppliers/${id}`),
  createSupplier: (payload: SupplierCreateInput) =>
    request<Supplier>('/inventory/suppliers', { method: 'POST', body: payload }),
  updateSupplier: (id: number, payload: SupplierUpdateInput) =>
    request<Supplier>(`/inventory/suppliers/${id}`, { method: 'PUT', body: payload }),

  getLoyaltySettings: () => request<LoyaltySettings>('/sales/loyalty/settings'),
  updateLoyaltySettings: (payload: Partial<LoyaltySettings>) =>
    request<LoyaltySettings>('/sales/loyalty/settings', { method: 'PUT', body: payload }),
  listLoyaltyCustomers: (params: {
    page?: number
    page_size?: number
    q?: string
    with_points_only?: boolean
  } = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.with_points_only) qs.set('with_points_only', 'true')
    const query = qs.toString()
    return request<LoyaltyCustomerPage>(
      `/sales/loyalty/customers${query ? `?${query}` : ''}`,
    )
  },
  getLoyaltyProfile: (id: number) =>
    request<LoyaltyProfile>(`/sales/loyalty/customers/${id}`),
  adjustLoyaltyPoints: (id: number, payload: { points: number; note?: string | null }) =>
    request<LoyaltyProfile>(`/sales/loyalty/customers/${id}/adjust`, {
      method: 'POST',
      body: payload,
    }),

  getReservationSettings: () =>
    request<ReservationSettings>('/sales/reservations/settings'),
  updateReservationSettings: (payload: Partial<ReservationSettings>) =>
    request<ReservationSettings>('/sales/reservations/settings', {
      method: 'PUT',
      body: payload,
    }),
  listReservations: (params: {
    page?: number
    page_size?: number
    status?: string
    q?: string
  } = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.status) qs.set('status', params.status)
    if (params.q?.trim()) qs.set('q', params.q.trim())
    const query = qs.toString()
    return request<ReservationPage>(
      `/sales/reservations${query ? `?${query}` : ''}`,
    )
  },
  getReservation: (id: number) =>
    request<Reservation>(`/sales/reservations/${id}`),
  createReservation: (payload: ReservationCreateInput) =>
    request<Reservation>('/sales/reservations', { method: 'POST', body: payload }),
  confirmReservation: (
    id: number,
    payload: {
      deposit_amount?: number | null
      deposit_method?: string | null
      hold_hours?: number | null
    } = {},
  ) =>
    request<Reservation>(`/sales/reservations/${id}/confirm`, {
      method: 'POST',
      body: payload,
    }),
  cancelReservation: (id: number) =>
    request<Reservation>(`/sales/reservations/${id}/cancel`, { method: 'POST' }),
  fulfillReservation: (
    id: number,
    payload: {
      payment_method: 'cash' | 'card' | 'mixed'
      cash_amount?: number
      card_amount?: number
      supplier_id?: number | null
      supplier_name?: string | null
      supplier_phone?: string | null
    },
  ) =>
    request<Reservation>(`/sales/reservations/${id}/fulfill`, {
      method: 'POST',
      body: payload,
    }),
  assignReservationCourier: (
    id: number,
    payload: {
      supplier_id: number
      supplier_name: string
      supplier_phone?: string | null
    },
  ) =>
    request<Reservation>(`/sales/reservations/${id}/assign-courier`, {
      method: 'POST',
      body: payload,
    }),
  getReservationReceipt: (id: number) =>
    request<ReceiptPreview>(`/sales/reservations/${id}/receipt`),

  getMarketSettings: () => request<MarketSettings>('/sales/market/settings'),
  updateMarketSettings: (payload: Partial<MarketSettings>) =>
    request<MarketSettings>('/sales/market/settings', {
      method: 'PUT',
      body: payload,
    }),
  getMarketTemplates: () =>
    request<MarketTemplateInfo[]>('/sales/market/templates'),
  suggestMarketSlug: () =>
    request<MarketSettings>('/sales/market/suggest-slug', { method: 'POST' }),
  checkMarketSlug: (slug: string) => {
    const qs = new URLSearchParams({ slug })
    return request<{ slug: string; available: boolean; reason: string | null }>(
      `/sales/market/slug-check?${qs}`,
    )
  },

  getEreceiptSettings: () => request<EreceiptSettings>('/sales/ereceipt/settings'),
  updateEreceiptSettings: (payload: Partial<EreceiptSettings>) =>
    request<EreceiptSettings>('/sales/ereceipt/settings', { method: 'PUT', body: payload }),
  getSmsGatewayStatus: () =>
    request<{
      ready: boolean
      provider: string
      balance?: unknown
      detail?: string | null
    }>('/sales/ereceipt/sms/status'),
  uploadEreceiptLogo: async (file: File) => {
    const headers: Record<string, string> = {}
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    const branchId = getActiveBranchId()
    if (branchId) headers['X-Branch-Id'] = String(branchId)
    const body = new FormData()
    body.append('file', file)
    const response = await fetch(`${API_BASE}/sales/ereceipt/settings/logo`, {
      method: 'POST',
      headers,
      body,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail =
        typeof data.detail === 'string'
          ? data.detail
          : i18n.t('errors:api', {
              status: response.status,
              defaultValue: `API xato ${response.status}`,
            })
      throw new Error(detail)
    }
    return data as EreceiptSettings
  },
  clearEreceiptLogo: () =>
    request<EreceiptSettings>('/sales/ereceipt/settings/logo', { method: 'DELETE' }),
  listReceiptPresets: () => request<ReceiptPreset[]>('/sales/ereceipt/presets'),
  listReceiptPlaceholders: () =>
    request<ReceiptPlaceholder[]>('/sales/ereceipt/placeholders'),
  listReceiptTemplates: () => request<ReceiptTemplate[]>('/sales/ereceipt/templates'),
  createReceiptTemplate: (payload: {
    name: string
    paper_width_mm?: number
    chars_per_line?: number
    logo_width_percent?: number
    blocks?: ReceiptBlock[]
    is_default?: boolean
    from_preset?: string | null
  }) =>
    request<ReceiptTemplate>('/sales/ereceipt/templates', { method: 'POST', body: payload }),
  updateReceiptTemplate: (
    id: number,
    payload: Partial<{
      name: string
      paper_width_mm: number
      chars_per_line: number
      logo_width_percent: number
      blocks: ReceiptBlock[]
      is_default: boolean
    }>,
  ) =>
    request<ReceiptTemplate>(`/sales/ereceipt/templates/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  setDefaultReceiptTemplate: (id: number) =>
    request<ReceiptTemplate>(`/sales/ereceipt/templates/${id}/set-default`, {
      method: 'POST',
    }),
  deleteReceiptTemplate: (id: number) =>
    request<void>(`/sales/ereceipt/templates/${id}`, { method: 'DELETE' }),
  uploadReceiptLogo: async (id: number, file: File) => {
    const headers: Record<string, string> = {}
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    const branchId = getActiveBranchId()
    if (branchId) headers['X-Branch-Id'] = String(branchId)
    const body = new FormData()
    body.append('file', file)
    const response = await fetch(`${API_BASE}/sales/ereceipt/templates/${id}/logo`, {
      method: 'POST',
      headers,
      body,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail =
        typeof data.detail === 'string'
          ? data.detail
          : i18n.t('errors:api', {
              status: response.status,
              defaultValue: `API xato ${response.status}`,
            })
      throw new Error(detail)
    }
    return data as ReceiptTemplate
  },
  clearReceiptLogo: (id: number) =>
    request<ReceiptTemplate>(`/sales/ereceipt/templates/${id}/logo`, { method: 'DELETE' }),
  receiptTextStats: (params: {
    content: string
    paper_width_mm?: number
    chars_per_line?: number
  }) => {
    const qs = new URLSearchParams()
    qs.set('content', params.content)
    if (params.paper_width_mm) qs.set('paper_width_mm', String(params.paper_width_mm))
    if (params.chars_per_line != null) qs.set('chars_per_line', String(params.chars_per_line))
    return request<ReceiptTextStats>(`/sales/ereceipt/text-stats?${qs}`)
  },
  previewReceipt: (payload: {
    template_id?: number | null
    paper_width_mm?: number
    chars_per_line?: number
    logo_width_percent?: number
    logo_url?: string | null
    blocks?: ReceiptBlock[]
    sale_id?: number | null
    show_logo?: boolean
    show_meta?: boolean
    show_items?: boolean
    show_totals?: boolean
    header_lines?: string[]
    footer_lines?: string[]
  }) =>
    request<ReceiptPreview>('/sales/ereceipt/preview', { method: 'POST', body: payload }),
  renderSaleReceipt: (saleId: number) =>
    request<ReceiptPreview>(`/sales/ereceipt/render/${saleId}`),
  sendSaleReceipt: (
    saleId: number,
    payload: { channels: ('sms' | 'telegram' | 'print')[]; phone?: string; telegram_chat_id?: string },
  ) =>
    request<{ sale_id: number; results: { channel: string; status: string; detail: string | null }[] }>(
      `/sales/ereceipt/send/${saleId}`,
      { method: 'POST', body: payload },
    ),
  /** Oynasiz — Windows Xprinterga RAW (sales-service shu PCda bo‘lsa) */
  printReceiptDirect: (payload: {
    paper_width_mm?: number
    printer_name?: string | null
    lines?: ReceiptPreview['lines']
    plain_text?: string | null
    sale_id?: number | null
    ticket?: ReceiptTicketData | null
  }) =>
    request<{ ok: boolean; printer: string | null; detail: string | null }>(
      '/sales/ereceipt/print-direct',
      { method: 'POST', body: payload },
    ),
  /** Hybrid Print Agent — cloud WebSocket orqali kassa printeriga */
  printerHubStatus: () =>
    request<{
      ok: boolean
      device_token: string
      agent_online: boolean
      meta: Record<string, unknown>
      ws_path: string
    }>('/sales/printer-hub/status'),
  printerHubPrint: (payload: {
    job_id?: string
    sale_id?: number | null
    paper_width_mm?: number
    printer_name?: string | null
    ticket?: ReceiptTicketData | null
    qr_data?: string | null
  }) =>
    request<{
      ok: boolean
      status: string
      job_id: string
      printer: string | null
      detail: string | null
      agent_online: boolean
    }>('/sales/printer-hub/print', { method: 'POST', body: payload }),
}

/** Ochiq market — login talab qilinmaydi. */
export async function fetchPublicMarket(
  slug: string,
  q?: string,
): Promise<MarketPublic> {
  const qs = new URLSearchParams()
  if (q?.trim()) qs.set('q', q.trim())
  const query = qs.toString()
  const locale = getStoredLocale()
  const res = await fetch(
    `${API_BASE}/sales/market/public/${encodeURIComponent(slug)}${query ? `?${query}` : ''}`,
    {
      headers: {
        Accept: 'application/json',
        'X-Locale': locale,
        'Accept-Language': locale,
      },
    },
  )
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : 'Market topilmadi',
    )
  }
  return data as MarketPublic
}

export async function placePublicMarketOrder(
  slug: string,
  payload: MarketOrderInput,
): Promise<MarketOrderResult> {
  const locale = getStoredLocale()
  const res = await fetch(
    `${API_BASE}/sales/market/public/${encodeURIComponent(slug)}/orders`,
    {
      method: 'POST',
      headers: {
        Accept: 'application/json',
        'Content-Type': 'application/json',
        'X-Locale': locale,
        'Accept-Language': locale,
      },
      body: JSON.stringify(payload),
    },
  )
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new Error(
      typeof data?.detail === 'string' ? data.detail : 'Buyurtma yuborilmadi',
    )
  }
  return data as MarketOrderResult
}

export { API_BASE }
