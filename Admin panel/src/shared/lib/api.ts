import { API_BASE } from './config'
import { redirectToLogin } from './authFlash'
import { getStoredLocale } from '@/shared/i18n/locales'
const TOKEN_KEY = 'pos_admin_token'

export type Admin = {
  id: number
  name: string
  phone: string
  username: string
  created_at: string
  updated_at: string
}

export type AdminCreateInput = {
  name: string
  phone: string
  username: string
  password: string
}

export type AdminUpdateInput = {
  name?: string
  phone?: string
  username?: string
  password?: string
}

export type LoginResponse = {
  access_token: string
  token_type: string
  role: string
  panel: string
  admin: Admin
}

export type TenantStatus = 'active' | 'trial' | 'inactive'

export type Tenant = {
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

export type TenantCreateInput = {
  name: string
  phone: string
  city: string
  address?: string | null
  status?: TenantStatus
  password: string
  modules?: string[]
}

export type TenantUpdateInput = {
  name?: string
  phone?: string
  city?: string
  address?: string | null
  status?: TenantStatus
  password?: string
  modules?: string[]
}

export type Role = {
  id: number
  name: string
  code: string
  description: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type PlatformAgentSettings = {
  agent_bot_token_set: boolean
  agent_bot_token_masked: string | null
  agent_bot_username: string | null
  agent_bot_active: boolean
  ovozai_api_key_set: boolean
  ovozai_api_key_masked: string | null
  ovozai_webhook_secret_set: boolean
  updated_at: string | null
}

export type PlatformAgentSettingsUpdate = {
  agent_bot_token?: string | null
  agent_bot_active?: boolean
  ovozai_api_key?: string | null
  ovozai_webhook_secret?: string | null
  clear_agent_bot_token?: boolean
  clear_ovozai_api_key?: boolean
  clear_ovozai_webhook_secret?: boolean
}

export type PlatformAgentVerifyResult = {
  ok: boolean
  username?: string | null
  detail?: string | null
}

export type RoleCreateInput = {
  name: string
  code: string
  description?: string | null
  is_active?: boolean
}

export type RoleUpdateInput = {
  name?: string
  code?: string
  description?: string | null
  is_active?: boolean
}

export type Subcategory = {
  id: number
  category_id: number
  name: string
  name_uz?: string | null
  name_ru?: string | null
  code: string | null
  description: string | null
  sort_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export type Category = {
  id: number
  name: string
  name_uz?: string | null
  name_ru?: string | null
  code: string | null
  description: string | null
  sort_order: number
  is_active: boolean
  subcategories_count: number
  created_at: string
  updated_at: string
}

export type Paginated<T> = {
  items: T[]
  total: number
  page: number
  page_size: number
  pages: number
}

export type CategoryListParams = {
  page?: number
  page_size?: number
  q?: string
}

export type SubcategoryListParams = {
  page?: number
  page_size?: number
  q?: string
}

export type CategoryCreateInput = {
  name: string
  code?: string | null
  description?: string | null
  sort_order?: number
  is_active?: boolean
}

export type CategoryUpdateInput = {
  name?: string
  code?: string | null
  description?: string | null
  sort_order?: number
  is_active?: boolean
}

export type SubcategoryCreateInput = {
  name: string
  code?: string | null
  description?: string | null
  sort_order?: number
  is_active?: boolean
}

export type SubcategoryUpdateInput = {
  name?: string
  code?: string | null
  description?: string | null
  sort_order?: number
  is_active?: boolean
}

export type ProductImage = {
  id: number
  url: string
  sort_order: number
}

export type Product = {
  id: number
  mxik_code: string
  name: string
  name_uz?: string | null
  name_ru?: string | null
  barcode: string | null
  brand: string | null
  attribute: string | null
  subcategory_id: number | null
  category_id: number | null
  category_name: string | null
  subcategory_name: string | null
  unit_group: string | null
  unit: string | null
  package: string | null
  recommended_unit_group: string | null
  recommended_unit: string | null
  privilege_id: string | null
  is_active: boolean
  images: ProductImage[]
  created_at: string
  updated_at: string
}

/** Gateway orqali media URL */
export function productImageSrc(url: string): string {
  if (url.startsWith('http')) return url
  return `${API_BASE}/catalog${url.startsWith('/') ? url : `/${url}`}`
}

export type ProductListParams = {
  page?: number
  page_size?: number
  q?: string
  category_id?: number
  subcategory_id?: number
}

export type ProductCreateInput = {
  mxik_code: string
  name: string
  barcode?: string | null
  brand?: string | null
  attribute?: string | null
  subcategory_id?: number | null
  unit_group?: string | null
  unit?: string | null
  package?: string | null
  recommended_unit_group?: string | null
  recommended_unit?: string | null
  privilege_id?: string | null
  is_active?: boolean
}

export type ProductUpdateInput = {
  mxik_code?: string
  name?: string
  barcode?: string | null
  brand?: string | null
  attribute?: string | null
  subcategory_id?: number | null
  unit_group?: string | null
  unit?: string | null
  package?: string | null
  recommended_unit_group?: string | null
  recommended_unit?: string | null
  privilege_id?: string | null
  is_active?: boolean
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY)
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token)
  else localStorage.removeItem(TOKEN_KEY)
}

type ApiOptions = {
  method?: string
  body?: unknown
  auth?: boolean
}

function formatApiDetail(data: unknown, status: number): string {
  if (!data || typeof data !== 'object') return `API xato ${status}`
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
  return `API xato ${status}`
}

async function request<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const headers: Record<string, string> = {
    Accept: 'application/json',
  }

  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }

  const locale = getStoredLocale()
  headers['X-Locale'] = locale
  headers['Accept-Language'] = locale

  const useAuth = options.auth !== false
  if (useAuth) {
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
  }

  const response = await fetch(`${API_BASE}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  })

  if (response.status === 204) {
    return undefined as T
  }

  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    if (useAuth && typeof window !== 'undefined') {
      const path = `${window.location.pathname}${window.location.hash}`
      const onError = /\/(login|401|403|404|500)(\/|$|\?|#)/.test(path)
      if (response.status === 401) {
        setToken(null)
        if (!onError) redirectToLogin('Sessiya tugagan. Qayta kiring.')
      } else if (response.status === 403 && !onError) {
        window.location.assign('/403')
      }
    }
    throw new Error(formatApiDetail(data, response.status))
  }
  return data as T
}

export const api = {
  login: (username: string, password: string) =>
    request<LoginResponse>('/auth/login', {
      method: 'POST',
      body: { username, password },
      auth: false,
    }),
  me: () => request<Admin>('/auth/me'),
  listAdmins: () => request<Admin[]>('/auth/admins'),
  getAdmin: (id: number) => request<Admin>(`/auth/admins/${id}`),
  createAdmin: (payload: AdminCreateInput) =>
    request<Admin>('/auth/admins', { method: 'POST', body: payload }),
  updateAdmin: (id: number, payload: AdminUpdateInput) =>
    request<Admin>(`/auth/admins/${id}`, { method: 'PUT', body: payload }),
  deleteAdmin: (id: number) =>
    request<void>(`/auth/admins/${id}`, { method: 'DELETE' }),

  listTenants: () => request<Tenant[]>('/tenant/tenants'),
  getTenant: (id: number) => request<Tenant>(`/tenant/tenants/${id}`),
  createTenant: (payload: TenantCreateInput) =>
    request<Tenant>('/tenant/tenants', { method: 'POST', body: payload }),
  updateTenant: (id: number, payload: TenantUpdateInput) =>
    request<Tenant>(`/tenant/tenants/${id}`, { method: 'PUT', body: payload }),
  deleteTenant: (id: number) =>
    request<void>(`/tenant/tenants/${id}`, { method: 'DELETE' }),
  setTenantModules: (id: number, modules: string[]) =>
    request<{ tenant_id: number; modules: string[] }>(`/tenant/tenants/${id}/modules`, {
      method: 'PUT',
      body: { modules },
    }),
  getModuleHotkeys: () => request<Record<string, string>>('/tenant/tenants/modules/hotkeys'),
  setModuleHotkeys: (hotkeys: Record<string, string>) =>
    request<Record<string, string>>('/tenant/tenants/modules/hotkeys', {
      method: 'PUT',
      body: { hotkeys },
    }),

  listRoles: () => request<Role[]>('/auth/roles'),
  getRole: (id: number) => request<Role>(`/auth/roles/${id}`),
  createRole: (payload: RoleCreateInput) =>
    request<Role>('/auth/roles', { method: 'POST', body: payload }),
  updateRole: (id: number, payload: RoleUpdateInput) =>
    request<Role>(`/auth/roles/${id}`, { method: 'PUT', body: payload }),
  deleteRole: (id: number) => request<void>(`/auth/roles/${id}`, { method: 'DELETE' }),

  getPlatformAgentSettings: () =>
    request<PlatformAgentSettings>('/inventory/platform-agent-settings'),
  updatePlatformAgentSettings: (payload: PlatformAgentSettingsUpdate) =>
    request<PlatformAgentSettings>('/inventory/platform-agent-settings', {
      method: 'PUT',
      body: payload,
    }),
  verifyPlatformAgentBot: () =>
    request<PlatformAgentVerifyResult>('/inventory/platform-agent-settings/verify', {
      method: 'POST',
    }),

  listCategories: (params: CategoryListParams = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    const query = qs.toString()
    return request<Paginated<Category>>(
      `/catalog/categories${query ? `?${query}` : ''}`,
    )
  },
  createCategory: (payload: CategoryCreateInput) =>
    request<Category>('/catalog/categories', { method: 'POST', body: payload }),
  updateCategory: (id: number, payload: CategoryUpdateInput) =>
    request<Category>(`/catalog/categories/${id}`, { method: 'PUT', body: payload }),
  deleteCategory: (id: number) =>
    request<void>(`/catalog/categories/${id}`, { method: 'DELETE' }),
  listSubcategories: (categoryId: number, params: SubcategoryListParams = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    const query = qs.toString()
    return request<Paginated<Subcategory>>(
      `/catalog/categories/${categoryId}/subcategories${query ? `?${query}` : ''}`,
    )
  },
  createSubcategory: (categoryId: number, payload: SubcategoryCreateInput) =>
    request<Subcategory>(`/catalog/categories/${categoryId}/subcategories`, {
      method: 'POST',
      body: payload,
    }),
  updateSubcategory: (id: number, payload: SubcategoryUpdateInput) =>
    request<Subcategory>(`/catalog/categories/subcategories/${id}`, {
      method: 'PUT',
      body: payload,
    }),
  deleteSubcategory: (id: number) =>
    request<void>(`/catalog/categories/subcategories/${id}`, { method: 'DELETE' }),

  listProducts: (params: ProductListParams = {}) => {
    const qs = new URLSearchParams()
    if (params.page != null) qs.set('page', String(params.page))
    if (params.page_size != null) qs.set('page_size', String(params.page_size))
    if (params.q?.trim()) qs.set('q', params.q.trim())
    if (params.category_id != null) qs.set('category_id', String(params.category_id))
    if (params.subcategory_id != null) qs.set('subcategory_id', String(params.subcategory_id))
    const query = qs.toString()
    return request<Paginated<Product>>(`/catalog/products${query ? `?${query}` : ''}`)
  },
  createProduct: (payload: ProductCreateInput) =>
    request<Product>('/catalog/products', { method: 'POST', body: payload }),
  updateProduct: (id: number, payload: ProductUpdateInput) =>
    request<Product>(`/catalog/products/${id}`, { method: 'PUT', body: payload }),
  deleteProduct: (id: number) =>
    request<void>(`/catalog/products/${id}`, { method: 'DELETE' }),
  uploadProductImages: async (productId: number, files: File[]) => {
    const form = new FormData()
    for (const file of files) form.append('files', file)
    const headers: Record<string, string> = { Accept: 'application/json' }
    const token = getToken()
    if (token) headers.Authorization = `Bearer ${token}`
    const response = await fetch(`${API_BASE}/catalog/products/${productId}/images`, {
      method: 'POST',
      headers,
      body: form,
    })
    const data = await response.json().catch(() => ({}))
    if (!response.ok) {
      const detail = typeof data.detail === 'string' ? data.detail : `API xato ${response.status}`
      throw new Error(detail)
    }
    return data as Product
  },
  deleteProductImage: (productId: number, imageId: number) =>
    request<Product>(`/catalog/products/${productId}/images/${imageId}`, {
      method: 'DELETE',
    }),
}

export { API_BASE }
