import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'
import { GuestOnly, RequireAccess, RequireAuth } from '../features/auth/guards'
import { DEV_PROGRESS_RULE, DEV_TOOLS, PLATFORM_ROLES } from '../lib/permissions'
import { SETTINGS_ACCESS } from '../features/settings/sections'
import { ACCESS_RULE } from '../features/access/sections'
import { CATALOG_RULE } from '../features/catalog/sections'
import { INVENTORY_RULE } from '../features/inventory/sections'
import { PURCHASES_RULE } from '../features/purchases/sections'
import { CASH_RULE } from '../features/cash/sections'
import { RECEIVABLES_RULE } from '../features/receivables/labels'
import { EXPENSES_RULE } from '../features/expenses/labels'
import { RETURNS_RULE } from '../features/returns/labels'
import { REPORTS_RULE } from '../features/reports/labels'
import { ACCOUNTING_RULE } from '../features/accounting/labels'
import { AUDIT_RULE } from '../features/audit/labels'
import { AppLayout } from './layout/AppLayout'
import { NotFoundPage } from './pages/NotFoundPage'
import { Skeleton } from '../design-system'

// Carga diferida por módulo: el login y el POS (más adelante) no descargan pantallas que no usan.
const lazyPage = (loader, name) => lazy(() => loader().then((m) => ({ default: m[name] })))
const LoginPage = lazyPage(() => import('../features/auth/pages/LoginPage'), 'LoginPage')
const ChangePasswordPage = lazyPage(() => import('../features/auth/pages/ChangePasswordPage'), 'ChangePasswordPage')
const ForgotPasswordPage = lazyPage(() => import('../features/auth/pages/RecoveryPages'), 'ForgotPasswordPage')
const ResetPasswordPage = lazyPage(() => import('../features/auth/pages/RecoveryPages'), 'ResetPasswordPage')
const DashboardPage = lazyPage(() => import('../features/dashboard/pages/DashboardPage'), 'DashboardPage')
// Solo en desarrollo: con import.meta.env.DEV el build de producción ni siquiera incluye la página.
const RoadmapPage = import.meta.env.DEV ? lazyPage(() => import('../features/roadmap/pages/RoadmapPage'), 'RoadmapPage') : null
const DesignSystemPage = lazyPage(() => import('../features/design-preview/pages/DesignSystemPage'), 'DesignSystemPage')
const CompaniesPage = lazyPage(() => import('../features/platform/pages/CompaniesPage'), 'CompaniesPage')
const ServerPage = lazyPage(() => import('../features/platform/pages/ServerPage'), 'ServerPage')
const SeasonsPage = lazyPage(() => import('../features/seasons/pages/SeasonsPage'), 'SeasonsPage')
const settings = () => import('../features/settings/pages/index.js')
const SettingsLayout = lazyPage(settings, 'SettingsLayout')
const CompanyPage = lazyPage(settings, 'CompanyPage')
const PoliciesPage = lazyPage(settings, 'PoliciesPage')
const BranchesPage = lazyPage(settings, 'BranchesPage')
const RegistersPage = lazyPage(settings, 'RegistersPage')
const TaxesPage = lazyPage(settings, 'TaxesPage')
const PaymentMethodsPage = lazyPage(settings, 'PaymentMethodsPage')
const DenominationsPage = lazyPage(settings, 'DenominationsPage')
const SequencesPage = lazyPage(settings, 'SequencesPage')
const DocumentsPage = lazyPage(settings, 'DocumentsPage')
const AccountsPage = lazyPage(settings, 'AccountsPage')
const access = () => import('../features/access/pages/index.js')
const AccessLayout = lazyPage(access, 'AccessLayout')
const UsersPage = lazyPage(access, 'UsersPage')
const RolesPage = lazyPage(access, 'RolesPage')
const inventory = () => import('../features/inventory/pages/index.js')
const InventoryLayout = lazyPage(inventory, 'InventoryLayout')
const StocksPage = lazyPage(inventory, 'StocksPage')
const KardexPage = lazyPage(inventory, 'KardexPage')
const AdjustmentsPage = lazyPage(inventory, 'AdjustmentsPage')
const CountsPage = lazyPage(inventory, 'CountsPage')
const TransfersPage = lazyPage(inventory, 'TransfersPage')
const catalog = () => import('../features/catalog/pages/index.js')
const CatalogLayout = lazyPage(catalog, 'CatalogLayout')
const ProductsPage = lazyPage(catalog, 'ProductsPage')
const CategoriesPage = lazyPage(catalog, 'CategoriesPage')
const BrandsPage = lazyPage(catalog, 'BrandsPage')
const UnitsPage = lazyPage(catalog, 'UnitsPage')
const PriceListsPage = lazyPage(catalog, 'PriceListsPage')
const BulkPricesPage = lazyPage(catalog, 'BulkPricesPage')
const purchases = () => import('../features/purchases/pages/index.js')
const PurchasesLayout = lazyPage(purchases, 'PurchasesLayout')
const OrdersPage = lazyPage(purchases, 'OrdersPage')
const ReceiptsPage = lazyPage(purchases, 'ReceiptsPage')
const PayablesPage = lazyPage(purchases, 'PayablesPage')
const PaymentsPage = lazyPage(purchases, 'PaymentsPage')
const PosPage = lazyPage(() => import('../features/pos/PosPage'), 'PosPage')
const orderPages = () => import('../features/orders/pages/index.js')
const OrderPage = lazyPage(orderPages, 'OrderPage')
const ChargeOrdersPage = lazyPage(orderPages, 'ChargeOrdersPage')
const salesPages = () => import('../features/sales/pages/index.js')
const SalesLayout = lazyPage(salesPages, 'SalesLayout')
const SalesPage = lazyPage(salesPages, 'SalesPage')
const cashPages = () => import('../features/cash/pages/index.js')
const CashLayout = lazyPage(cashPages, 'CashLayout')
const CashBoardPage = lazyPage(cashPages, 'BoardPage')
const CashHistoryPage = lazyPage(cashPages, 'HistoryPage')
const CashAdjustmentsPage = lazyPage(cashPages, 'AdjustmentsPage')
const receivables = () => import('../features/receivables/pages/index.js')
const ReceivablesLayout = lazyPage(receivables, 'ReceivablesLayout')
const ReceivablesPage = lazyPage(receivables, 'ReceivablesPage')
const CustomerPaymentsPage = lazyPage(receivables, 'PaymentsPage')
const returnsPages = () => import('../features/returns/pages/index.js')
const ReturnsLayout = lazyPage(returnsPages, 'ReturnsLayout')
const ReturnsPage = lazyPage(returnsPages, 'ReturnsPage')
const WarrantiesPage = lazyPage(returnsPages, 'WarrantiesPage')
const reportsPages = () => import('../features/reports/pages/index.js')
const ReportsLayout = lazyPage(reportsPages, 'ReportsLayout')
const SalesReportPage = lazyPage(reportsPages, 'SalesReportPage')
const IncomeReportPage = lazyPage(reportsPages, 'IncomeReportPage')
const ProductsReportPage = lazyPage(reportsPages, 'ProductsReportPage')
const BreakdownReportPage = lazyPage(reportsPages, 'BreakdownReportPage')
const BalancesReportPage = lazyPage(reportsPages, 'BalancesReportPage')
const InventoryCashReportPage = lazyPage(reportsPages, 'InventoryCashReportPage')
const ReconciliationPage = lazyPage(reportsPages, 'ReconciliationPage')
const FINANCIAL_RULE = { permission: 'reports.financial' }
const accountingPages = () => import('../features/accounting/pages/index.js')
const AccLayout = lazyPage(accountingPages, 'AccountingLayout')
const AccChartPage = lazyPage(accountingPages, 'ChartPage')
const AccJournalPage = lazyPage(accountingPages, 'JournalPage')
const AccLedgerPage = lazyPage(accountingPages, 'LedgerPage')
const AccAuxiliaryPage = lazyPage(accountingPages, 'AuxiliaryPage')
const AccTrialBalancePage = lazyPage(accountingPages, 'TrialBalancePage')
const AccBalanceSheetPage = lazyPage(accountingPages, 'BalanceSheetPage')
const AccIncomeStatementPage = lazyPage(accountingPages, 'IncomeStatementPage')
const AccNotesPage = lazyPage(accountingPages, 'NotesPage')
const AccClosingsPage = lazyPage(accountingPages, 'ClosingsPage')
const auditPages = () => import('../features/audit/pages/index.js')
const AuditLayout = lazyPage(auditPages, 'AuditLayout')
const AuditPage = lazyPage(auditPages, 'AuditPage')
const expensesPages = () => import('../features/expenses/pages/index.js')
const ExpensesLayout = lazyPage(expensesPages, 'ExpensesLayout')
const ExpensesPage = lazyPage(expensesPages, 'ExpensesPage')
const ExpenseCategoriesPage = lazyPage(expensesPages, 'CategoriesPage')
const FinanciersPage = lazyPage(() => import('../features/financiers/pages/FinanciersPage'), 'FinanciersPage')
const customers = () => import('../features/customers/pages/index.js')
const CustomersLayout = lazyPage(customers, 'CustomersLayout')
const CustomersPage = lazyPage(customers, 'CustomersPage')
const suppliers = () => import('../features/suppliers/pages/index.js')
const SuppliersLayout = lazyPage(suppliers, 'SuppliersLayout')
const SuppliersPage = lazyPage(suppliers, 'SuppliersPage')

function PageFallback() {
  return (
    <div style={{ display: 'grid', gap: 16 }} aria-busy="true">
      <Skeleton width="30%" height={28} />
      <Skeleton height={160} radius={16} />
    </div>
  )
}

const page = (el) => <Suspense fallback={<PageFallback />}>{el}</Suspense>
const PLATFORM = { platformRoles: PLATFORM_ROLES }
const section = (permission, el) => <RequireAccess rule={{ permission }}>{page(el)}</RequireAccess>

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<Suspense fallback={null}>{<LoginPage />}</Suspense>} />
        <Route path="/recuperar" element={<Suspense fallback={null}>{<ForgotPasswordPage />}</Suspense>} />
      </Route>
      {/* El enlace del correo funciona con o sin sesión abierta en el navegador */}
      <Route path="/restablecer" element={<Suspense fallback={null}>{<ResetPasswordPage />}</Suspense>} />

      <Route element={<RequireAuth />}>
        <Route element={<AppLayout />}>
          {/* POS dentro del menú lateral (decisión del usuario 07/12/2026; antes era pantalla completa) */}
          <Route path="pos" element={<RequireAccess rule={{ permission: 'sales.create' }}>{page(<PosPage />)}</RequireAccess>} />
          <Route path="pedidos" element={<RequireAccess rule={{ permission: 'orders.create' }}>{page(<OrderPage />)}</RequireAccess>} />
          <Route path="cobrar-pedidos" element={<RequireAccess rule={{ permission: 'orders.charge' }}>{page(<ChargeOrdersPage />)}</RequireAccess>} />
          <Route index element={page(<DashboardPage />)} />
          <Route path="cambiar-clave" element={page(<ChangePasswordPage />)} />

          <Route path="configuracion" element={<RequireAccess rule={SETTINGS_ACCESS}>{page(<SettingsLayout />)}</RequireAccess>}>
            <Route path="empresa" element={section('company.view', <CompanyPage />)} />
            <Route path="politicas" element={section('settings.view', <PoliciesPage />)} />
            <Route path="sucursales" element={section('branches.view', <BranchesPage />)} />
            <Route path="cajas" element={section('registers.view', <RegistersPage />)} />
            <Route path="impuestos" element={section('settings.view', <TaxesPage />)} />
            <Route path="medios-de-pago" element={section('settings.view', <PaymentMethodsPage />)} />
            <Route path="denominaciones" element={section('settings.view', <DenominationsPage />)} />
            <Route path="numeracion" element={section('settings.view', <SequencesPage />)} />
            <Route path="documentos" element={section('settings.view', <DocumentsPage />)} />
            <Route path="cuentas" element={section('accounts.view', <AccountsPage />)} />
          </Route>

          <Route path="usuarios" element={<RequireAccess rule={ACCESS_RULE}>{page(<AccessLayout />)}</RequireAccess>}>
            <Route index element={section('users.view', <UsersPage />)} />
            <Route path="roles" element={section('roles.view', <RolesPage />)} />
          </Route>

          <Route path="productos" element={<RequireAccess rule={CATALOG_RULE}>{page(<CatalogLayout />)}</RequireAccess>}>
            <Route index element={page(<ProductsPage />)} />
            <Route path="categorias" element={page(<CategoriesPage />)} />
            <Route path="marcas" element={page(<BrandsPage />)} />
            <Route path="unidades" element={page(<UnitsPage />)} />
            <Route path="listas-de-precios" element={page(<PriceListsPage />)} />
            <Route path="precios-masivos" element={<RequireAccess rule={{ permission: 'products.import' }}>{page(<BulkPricesPage />)}</RequireAccess>} />
          </Route>

          <Route path="inventario" element={<RequireAccess rule={INVENTORY_RULE}>{page(<InventoryLayout />)}</RequireAccess>}>
            <Route index element={<RequireAccess rule={{ permission: 'inventory.view' }}>{page(<StocksPage />)}</RequireAccess>} />
            <Route path="kardex" element={<RequireAccess rule={{ permission: 'inventory.view' }}>{page(<KardexPage />)}</RequireAccess>} />
            <Route path="ajustes" element={<RequireAccess rule={{ permission: 'inventory.view' }}>{page(<AdjustmentsPage />)}</RequireAccess>} />
            <Route path="tomas" element={<RequireAccess rule={{ anyPermission: ['inventory.view', 'inventory.count'] }}>{page(<CountsPage />)}</RequireAccess>} />
            <Route path="traslados" element={<RequireAccess rule={{ anyPermission: ['inventory.view', 'inventory.transfer', 'inventory.transfer_receive'] }}>{page(<TransfersPage />)}</RequireAccess>} />
          </Route>

          <Route path="compras" element={<RequireAccess rule={PURCHASES_RULE}>{page(<PurchasesLayout />)}</RequireAccess>}>
            <Route index element={<RequireAccess rule={{ permission: 'purchases.view' }}>{page(<OrdersPage />)}</RequireAccess>} />
            <Route path="recepciones" element={<RequireAccess rule={{ permission: 'purchases.view' }}>{page(<ReceiptsPage />)}</RequireAccess>} />
            <Route path="cuentas-por-pagar" element={<RequireAccess rule={{ permission: 'payables.view' }}>{page(<PayablesPage />)}</RequireAccess>} />
            <Route path="pagos" element={<RequireAccess rule={{ permission: 'payables.view' }}>{page(<PaymentsPage />)}</RequireAccess>} />
          </Route>

          {DEV_TOOLS && <Route path="roadmap" element={<RequireAccess rule={DEV_PROGRESS_RULE}>{page(<RoadmapPage />)}</RequireAccess>} />}

          <Route path="ventas" element={<RequireAccess rule={{ permission: 'sales.view' }}>{page(<SalesLayout />)}</RequireAccess>}>
            <Route index element={page(<SalesPage />)} />
          </Route>

          <Route path="cajas" element={<RequireAccess rule={CASH_RULE}>{page(<CashLayout />)}</RequireAccess>}>
            <Route index element={page(<CashBoardPage />)} />
            <Route path="turnos" element={page(<CashHistoryPage />)} />
            <Route path="ajustes" element={<RequireAccess rule={{ anyPermission: ['cash.adjust_approve', 'cash.manage_all'] }}>{page(<CashAdjustmentsPage />)}</RequireAccess>} />
          </Route>

          <Route path="financieras" element={<RequireAccess rule={{ permission: 'financiers.view' }}>{page(<FinanciersPage />)}</RequireAccess>} />

          <Route path="clientes" element={<RequireAccess rule={{ permission: 'customers.view' }}>{page(<CustomersLayout />)}</RequireAccess>}>
            <Route index element={page(<CustomersPage />)} />
          </Route>

          <Route path="cartera" element={<RequireAccess rule={RECEIVABLES_RULE}>{page(<ReceivablesLayout />)}</RequireAccess>}>
            <Route index element={page(<ReceivablesPage />)} />
            <Route path="abonos" element={page(<CustomerPaymentsPage />)} />
          </Route>

          <Route path="devoluciones" element={<RequireAccess rule={RETURNS_RULE}>{page(<ReturnsLayout />)}</RequireAccess>}>
            <Route index element={page(<ReturnsPage />)} />
            <Route path="garantias" element={page(<WarrantiesPage />)} />
          </Route>

          <Route path="auditoria" element={<RequireAccess rule={AUDIT_RULE}>{page(<AuditLayout />)}</RequireAccess>}>
            <Route index element={page(<AuditPage />)} />
          </Route>

          <Route path="reportes" element={<RequireAccess rule={REPORTS_RULE}>{page(<ReportsLayout />)}</RequireAccess>}>
            <Route index element={page(<SalesReportPage />)} />
            <Route path="resultados" element={<RequireAccess rule={FINANCIAL_RULE}>{page(<IncomeReportPage />)}</RequireAccess>} />
            <Route path="productos" element={page(<ProductsReportPage />)} />
            <Route path="desglose" element={page(<BreakdownReportPage />)} />
            <Route path="cartera" element={page(<BalancesReportPage />)} />
            <Route path="inventario" element={page(<InventoryCashReportPage />)} />
            <Route path="conciliaciones" element={<RequireAccess rule={FINANCIAL_RULE}>{page(<ReconciliationPage />)}</RequireAccess>} />
          </Route>

          <Route path="contabilidad" element={<RequireAccess rule={ACCOUNTING_RULE}>{page(<AccLayout />)}</RequireAccess>}>
            <Route index element={page(<AccChartPage />)} />
            <Route path="diario" element={page(<AccJournalPage />)} />
            <Route path="mayor" element={page(<AccLedgerPage />)} />
            <Route path="auxiliar" element={page(<AccAuxiliaryPage />)} />
            <Route path="balance-prueba" element={page(<AccTrialBalancePage />)} />
            <Route path="situacion" element={page(<AccBalanceSheetPage />)} />
            <Route path="resultados" element={page(<AccIncomeStatementPage />)} />
            <Route path="notas" element={page(<AccNotesPage />)} />
            <Route path="cierres" element={page(<AccClosingsPage />)} />
          </Route>

          <Route path="gastos" element={<RequireAccess rule={EXPENSES_RULE}>{page(<ExpensesLayout />)}</RequireAccess>}>
            <Route index element={page(<ExpensesPage />)} />
            <Route path="categorias" element={page(<ExpenseCategoriesPage />)} />
          </Route>

          <Route path="proveedores" element={<RequireAccess rule={{ permission: 'suppliers.view' }}>{page(<SuppliersLayout />)}</RequireAccess>}>
            <Route index element={page(<SuppliersPage />)} />
          </Route>

          <Route element={<RequireAccess rule={PLATFORM} />}>
            <Route path="plataforma/empresas" element={page(<CompaniesPage />)} />
            <Route path="plataforma/servidor" element={page(<ServerPage />)} />
            <Route path="plataforma/temporadas" element={page(<SeasonsPage />)} />
            <Route path="sistema-diseno" element={page(<DesignSystemPage />)} />
          </Route>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Route>
    </Routes>
  )
}
