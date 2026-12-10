// Mapa de navegación. Cada ítem declara qué se necesita para verlo (`access`).
// Los módulos aún no construidos aparecen como "Próximamente" (deshabilitados) con la fase del roadmap.
import {
  BarChart3,
  ClipboardList,
  ConciergeBell,
  History,
  Boxes,
  Building2,
  FileText,
  HandCoins,
  BookOpenCheck,
  LayoutDashboard,
  Map,
  Package,
  Palette,
  Receipt,
  Settings,
  ShieldCheck,
  ShoppingCart,
  TrendingDown,
  Truck,
  Undo2,
  Users,
  Wallet,
  Landmark,
  PartyPopper,
  Server,
} from 'lucide-react'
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

export const NAVIGATION = [
  {
    group: 'General',
    items: [
      { label: 'Inicio', to: '/', icon: LayoutDashboard, end: true },
      // Solo en desarrollo (decisión del usuario 10/12/2026): en producción no se muestra
      ...(DEV_TOOLS ? [{ label: 'Roadmap del proyecto', to: '/roadmap', icon: Map, access: DEV_PROGRESS_RULE }] : []),
    ],
  },
  {
    group: 'Operación',
    items: [
      { label: 'Punto de venta', to: '/pos', icon: ShoppingCart, access: { permission: 'sales.create' } },
      { label: 'Pedido a caja', to: '/pedidos', icon: ClipboardList, access: { permission: 'orders.create' } },
      // badge: contador en vivo de pedidos esperando cobro (aviso con sonido en AppLayout)
      { label: 'Cobrar pedidos', to: '/cobrar-pedidos', icon: ConciergeBell, access: { permission: 'orders.charge' }, badge: 'orders' },
      { label: 'Ventas', to: '/ventas', icon: Receipt, access: { permission: 'sales.view' } },
      { label: 'Cajas', to: '/cajas', icon: Wallet, access: CASH_RULE },
      { label: 'Clientes', to: '/clientes', icon: Users, access: { permission: 'customers.view' } },
      { label: 'Financieras', to: '/financieras', icon: Landmark, access: { permission: 'financiers.view' } },
      { label: 'Cartera', to: '/cartera', icon: FileText, access: RECEIVABLES_RULE },
      { label: 'Devoluciones', to: '/devoluciones', icon: Undo2, access: RETURNS_RULE },
      { label: 'Gastos', to: '/gastos', icon: TrendingDown, access: EXPENSES_RULE },
    ],
  },
  {
    group: 'Inventario',
    items: [
      { label: 'Productos', to: '/productos', icon: Package, access: CATALOG_RULE },
      { label: 'Inventario', to: '/inventario', icon: Boxes, access: INVENTORY_RULE },
      { label: 'Compras', to: '/compras', icon: Truck, access: PURCHASES_RULE },
      { label: 'Proveedores', to: '/proveedores', icon: HandCoins, access: { permission: 'suppliers.view' } },
    ],
  },
  {
    group: 'Análisis',
    items: [
      { label: 'Reportes', to: '/reportes', icon: BarChart3, access: REPORTS_RULE },
      { label: 'Contabilidad (PUC)', to: '/contabilidad', icon: BookOpenCheck, access: ACCOUNTING_RULE },
    ],
  },
  {
    group: 'Administración',
    items: [
      { label: 'Configuración', to: '/configuracion', icon: Settings, access: SETTINGS_ACCESS },
      { label: 'Usuarios y permisos', to: '/usuarios', icon: ShieldCheck, access: ACCESS_RULE },
      { label: 'Auditoría', to: '/auditoria', icon: History, access: AUDIT_RULE },
    ],
  },
  {
    group: 'Nexoon',
    access: { platformRoles: PLATFORM_ROLES },
    items: [
      { label: 'Empresas', to: '/plataforma/empresas', icon: Building2, access: { platformRoles: PLATFORM_ROLES } },
      { label: 'Servidor', to: '/plataforma/servidor', icon: Server, access: { platformRoles: PLATFORM_ROLES } },
      { label: 'Temporadas', to: '/plataforma/temporadas', icon: PartyPopper, access: { platformRoles: PLATFORM_ROLES } },
      { label: 'Sistema de diseño', to: '/sistema-diseno', icon: Palette, access: { platformRoles: PLATFORM_ROLES } },
    ],
  },
]

/** Navegación visible para la sesión actual (lo no permitido se oculta). */
export function visibleNavigation(can) {
  return NAVIGATION.filter((g) => !g.access || can(g.access))
    .map((g) => ({ ...g, items: g.items.filter((i) => !i.access || can(i.access)) }))
    .filter((g) => g.items.length > 0)
}

/** Títulos de página para la barra superior (por prefijo de ruta). */
const PAGE_TITLES = [
  ['/configuracion', 'Configuración'],
  ['/usuarios', 'Usuarios y permisos'],
  ['/productos', 'Productos'],
  ['/proveedores', 'Proveedores'],
  ['/pos', 'Punto de venta'],
  ['/pedidos', 'Pedido a caja'],
  ['/cobrar-pedidos', 'Cobrar pedidos'],
  ['/ventas', 'Ventas'],
  ['/cajas', 'Cajas'],
  ['/clientes', 'Clientes'],
  ['/inventario', 'Inventario'],
  ['/compras', 'Compras'],
  ['/cartera', 'Cartera'],
  ['/financieras', 'Financieras'],
  ['/gastos', 'Gastos'],
  ['/devoluciones', 'Devoluciones'],
  ['/reportes', 'Reportes'],
  ['/auditoria', 'Auditoría'],
  ['/plataforma/empresas', 'Empresas'],
  ['/plataforma/servidor', 'Servidor'],
  ['/plataforma/temporadas', 'Temporadas'],
  ...(DEV_TOOLS ? [['/roadmap', 'Roadmap del proyecto']] : []),
  ['/sistema-diseno', 'Sistema de diseño'],
  ['/cambiar-clave', 'Cambiar contraseña'],
]

export function pageTitle(pathname) {
  if (pathname === '/') return 'Inicio'
  return PAGE_TITLES.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? 'NexMarket'
}
