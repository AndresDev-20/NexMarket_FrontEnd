import { FileText, HandCoins } from 'lucide-react'

/** Secciones del módulo Cartera (F12). */
export const RECEIVABLE_SECTIONS = [
  { path: '', label: 'Por cobrar', icon: FileText, rule: { permission: 'receivables.view' } },
  { path: 'abonos', label: 'Abonos', icon: HandCoins, rule: { permission: 'receivables.view' } },
]
export const RECEIVABLES_RULE = { permission: 'receivables.view' }

/** Edades de cartera (mismas claves que el backend: BR-CXC-004). */
export const AGING_COLORS = { current: '#1e6bff', d1_30: '#f59e0b', d31_60: '#f97316', d61_90: '#ef4444', d90p: '#991b1b' }

export const GRADIENT = {
  customer: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)',
  overdue: 'linear-gradient(135deg,#b91c1c,#f87171)',
  payment: 'linear-gradient(135deg,#047857,#34d399)',
  voided: 'linear-gradient(135deg,#64748b,#94a3b8)',
}

export const ENTRY = { sale: 'Venta a crédito', sale_void: 'Anulación de venta', payment: 'Abono', payment_void: 'Anulación de abono', sale_return: 'Devolución', return_void: 'Devolución anulada' }

export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100
export const today = () => new Date().toLocaleDateString('en-CA')
