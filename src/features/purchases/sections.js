import { ClipboardList, HandCoins, PackageCheck, Wallet } from 'lucide-react'

/** Secciones del módulo Compras (F8). `rule` decide si se muestra. */
export const PURCHASE_SECTIONS = [
  { path: '', label: 'Órdenes', icon: ClipboardList, rule: { permission: 'purchases.view' } },
  { path: 'recepciones', label: 'Recepciones', icon: PackageCheck, rule: { permission: 'purchases.view' } },
  { path: 'cuentas-por-pagar', label: 'Cuentas por pagar', icon: Wallet, rule: { permission: 'payables.view' } },
  { path: 'pagos', label: 'Pagos', icon: HandCoins, rule: { permission: 'payables.view' } },
]

export const PURCHASES_RULE = { anyPermission: ['purchases.view', 'payables.view'] }

export const GRADIENT = {
  order: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)',
  receipt: 'linear-gradient(135deg,#059669,#34d399)',
  payment: 'linear-gradient(135deg,#7c3aed,#c084fc)',
  voided: 'linear-gradient(135deg,#64748b,#94a3b8)',
}
