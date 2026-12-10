// Identidad visual de usuarios, roles y módulos (F4). Solo presentación.
import {
  BarChart3,
  BookOpen,
  Boxes,
  Building2,
  Calculator,
  Crown,
  FileSearch,
  HandCoins,
  KeyRound,
  LayoutDashboard,
  Monitor,
  Package,
  Receipt,
  Settings2,
  ShieldCheck,
  ShoppingCart,
  Sparkles,
  Store,
  Tag,
  Truck,
  Undo2,
  UserCog,
  Users,
  Wallet,
  Warehouse,
} from 'lucide-react'

/** Color estable por persona (mismo nombre → mismo color), dentro de la gama de la marca. */
const HUES = [218, 199, 258, 172, 232, 190, 280, 205]
export function avatarStyle(seed = '') {
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const hue = HUES[h % HUES.length]
  return { background: `linear-gradient(135deg, hsl(${hue} 92% 62%), hsl(${hue + 18} 88% 44%))` }
}

/** Ícono y tono de cada rol de plantilla; los personalizados usan uno genérico. */
export const ROLE_VISUALS = {
  company_admin: { icon: Crown, tone: 'night' },
  branch_admin: { icon: Building2, tone: 'blue' },
  supervisor: { icon: ShieldCheck, tone: 'amber' },
  cashier: { icon: ShoppingCart, tone: 'green' },
  seller: { icon: Tag, tone: 'cyan' },
  inventory_manager: { icon: Warehouse, tone: 'violet' },
  accountant: { icon: Calculator, tone: 'slate' },
}
export const roleVisual = (code) => ROLE_VISUALS[code] ?? { icon: Sparkles, tone: 'pink' }

export const MODULE_ICONS = {
  dashboard: LayoutDashboard,
  company: Building2,
  settings: Settings2,
  branches: Store,
  registers: Monitor,
  accounts: BookOpen,
  users: Users,
  roles: UserCog,
  authorizations: KeyRound,
  products: Package,
  inventory: Boxes,
  suppliers: HandCoins,
  purchases: Truck,
  payables: Receipt,
  customers: Users,
  receivables: Wallet,
  cash: Wallet,
  sales: ShoppingCart,
  returns: Undo2,
  expenses: Receipt,
  reports: BarChart3,
  audit: FileSearch,
}
