import { createBrowserRouter, createHashRouter } from 'react-router-dom'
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
import { SupplyPage } from '@/modules/supply/pages/SupplyPage'
import { CustomersPage } from '@/modules/customers/pages/CustomersPage'
import { ReservationsPage } from '@/modules/reservations/pages/ReservationsPage'
import { MarketSettingsPage } from '@/modules/market/pages/MarketSettingsPage'
import { PublicMarketPage } from '@/modules/market/pages/PublicMarketPage'
import { BranchesPage } from '@/modules/branches/pages/BranchesPage'
import { ReceiptsPage } from '@/modules/ereceipt/pages/ReceiptsPage'
import { InstallmentsPage } from '@/modules/installments/pages/InstallmentsPage'
import { BarcodesPage } from '@/modules/barcodes/pages/BarcodesPage'
import { MobilePosPage } from '@/modules/mobile-pos/pages/MobilePosPage'
import { TelegramPage } from '@/modules/telegram/pages/TelegramPage'
import { PricingRulesPage } from '@/modules/pricing/pages/PricingRulesPage'
import { AiForecastPage } from '@/modules/ai/pages/AiForecastPage'
import { AiRecommendationsPage } from '@/modules/ai/pages/AiRecommendationsPage'
import { AiPricingPage } from '@/modules/ai/pages/AiPricingPage'
import { AiTrafficPage } from '@/modules/ai/pages/AiTrafficPage'
import { detectPlatform } from '@/shared/lib/platform'

const routes = [
  { path: '/login', element: <LoginPage /> },
  { path: '/m/:slug', element: <PublicMarketPage /> },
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
      { path: 'supply', element: <SupplyPage /> },
      { path: 'customers', element: <CustomersPage /> },
      { path: 'reservations', element: <ReservationsPage /> },
      { path: 'market', element: <MarketSettingsPage /> },
      { path: 'installments', element: <InstallmentsPage /> },
      { path: 'barcodes', element: <BarcodesPage /> },
      { path: 'mobile-pos', element: <MobilePosPage /> },
      { path: 'telegram', element: <TelegramPage /> },
      { path: 'pricing', element: <PricingRulesPage /> },
      { path: 'ai-forecast', element: <AiForecastPage /> },
      { path: 'ai-recommendations', element: <AiRecommendationsPage /> },
      { path: 'ai-pricing', element: <AiPricingPage /> },
      { path: 'ai-traffic', element: <AiTrafficPage /> },
      { path: 'branches', element: <BranchesPage /> },
      { path: 'receipts', element: <ReceiptsPage /> },
      { path: 'modules/:moduleId', element: <ModulePage /> },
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
