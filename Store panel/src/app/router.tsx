import { createBrowserRouter, createHashRouter, Navigate } from 'react-router-dom'
import { AppLayout } from '@/app/layout/AppLayout'
import { LoginPage } from '@/modules/auth/pages/LoginPage'
import { DashboardPage } from '@/modules/dashboard/pages/DashboardPage'
import { EmployeesPage } from '@/modules/employees/pages/EmployeesPage'
import { ModulePage } from '@/modules/module/pages/ModulePage'
import { SettingsPage } from '@/modules/settings/pages/SettingsPage'
import { ShiftsPage } from '@/modules/shifts/pages/ShiftsPage'
import { InventoryPage } from '@/modules/inventory/pages/InventoryPage'
import { CatalogPage } from '@/modules/catalog/pages/CatalogPage'
import { SalesPage } from '@/modules/sales/pages/SalesPage'
import { ReturnsPage } from '@/modules/returns/pages/ReturnsPage'
import { CreditPage } from '@/modules/credit/pages/CreditPage'
import { ReportsPage } from '@/modules/reports/pages/ReportsPage'
import { FinancePage } from '@/modules/finance/pages/FinancePage'
import { PayrollPage } from '@/modules/payroll/pages/PayrollPage'
import { MotivationPage } from '@/modules/motivation/pages/MotivationPage'
import { DevicesPage } from '@/modules/devices/pages/DevicesPage'
import { OfflinePage } from '@/modules/offline/pages/OfflinePage'
import { AuditPage } from '@/modules/audit/pages/AuditPage'
import { SuppliersPage } from '@/modules/suppliers/pages/SuppliersPage'
import { CustomersPage } from '@/modules/customers/pages/CustomersPage'
import { ReservationsPage } from '@/modules/reservations/pages/ReservationsPage'
import { PublicMarketPage } from '@/modules/market/pages/PublicMarketPage'
import { BranchesPage } from '@/modules/branches/pages/BranchesPage'
import { ReceiptsPage } from '@/modules/ereceipt/pages/ReceiptsPage'
import { PublicReceiptPage } from '@/modules/ereceipt/pages/PublicReceiptPage'
import { TelegramPage } from '@/modules/telegram/pages/TelegramPage'
import {
  ForbiddenPage,
  NotFoundPage,
  ServerErrorPage,
  UnauthorizedPage,
} from '@/modules/errors/pages/ErrorPage'
import { detectPlatform } from '@/shared/lib/platform'

const routes = [
  { path: '/login', element: <LoginPage /> },

  // SMS elektron chek — login siz
  { path: '/r/:saleId/:token', element: <PublicReceiptPage /> },
  // Ochiq market vitrina — login siz
  { path: '/m/:slug', element: <PublicMarketPage /> },

  // Nomli error sahifalar (preview + haqiqiy redirect)
  { path: '/401', element: <UnauthorizedPage /> },
  { path: '/403', element: <ForbiddenPage /> },
  { path: '/404', element: <NotFoundPage /> },
  { path: '/500', element: <ServerErrorPage /> },

  {
    path: '/',
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'employees', element: <EmployeesPage /> },
      { path: 'shifts', element: <ShiftsPage /> },
      { path: 'inventory', element: <InventoryPage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'sales', element: <SalesPage /> },
      { path: 'returns', element: <ReturnsPage /> },
      { path: 'credit', element: <CreditPage /> },
      { path: 'reports', element: <ReportsPage /> },
      { path: 'finance', element: <FinancePage /> },
      { path: 'payroll', element: <PayrollPage /> },
      { path: 'motivation', element: <MotivationPage /> },
      { path: 'devices', element: <DevicesPage /> },
      { path: 'offline', element: <OfflinePage /> },
      { path: 'audit', element: <AuditPage /> },
      { path: 'suppliers', element: <SuppliersPage /> },
      { path: 'customers', element: <CustomersPage /> },
      { path: 'reservations', element: <ReservationsPage /> },
      { path: 'telegram', element: <TelegramPage /> },
      { path: 'branches', element: <BranchesPage /> },
      { path: 'receipts', element: <ReceiptsPage /> },
      { path: 'modules/:moduleId', element: <ModulePage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <Navigate to="/404" replace /> },
    ],
  },

  { path: '*', element: <Navigate to="/404" replace /> },
]

export function createAppRouter() {
  if (detectPlatform() === 'electron') {
    return createHashRouter(routes)
  }
  return createBrowserRouter(routes)
}
