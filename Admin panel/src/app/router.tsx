import { createBrowserRouter, createHashRouter } from 'react-router-dom'
import { AppLayout } from '@/app/layout/AppLayout'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import { TenantsPage } from '@/modules/tenants/pages/TenantsPage'
import { ModuleAccessPage } from '@/modules/module-access/pages/ModuleAccessPage'
import { SettingsPage } from '@/modules/settings/pages/SettingsPage'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { AdminsListPage } from '@/modules/admins/pages/AdminsListPage'
import { CategoriesPage } from '@/modules/categories/pages/CategoriesPage'
import { ProductsPage } from '@/modules/products/pages/ProductsPage'
import { detectPlatform } from '@/shared/lib/platform'

const routes = [
  { path: '/login', element: <LoginPage /> },
  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'admins', element: <AdminsListPage /> },
      { path: 'tenants', element: <TenantsPage /> },
      { path: 'categories', element: <CategoriesPage /> },
      { path: 'products', element: <ProductsPage /> },
      { path: 'modules', element: <ModuleAccessPage /> },
      { path: 'settings', element: <SettingsPage /> },
    ],
  },
]

export function createAppRouter() {
  if (detectPlatform() === 'electron') {
    return createHashRouter(routes)
  }
  return createBrowserRouter(routes)
}
