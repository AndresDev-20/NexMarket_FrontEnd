import { Receipt, Tags } from 'lucide-react'

/** Secciones del módulo Gastos (F13). */
export const EXPENSE_SECTIONS = [
  { path: '', label: 'Historial', icon: Receipt, rule: { permission: 'expenses.view' } },
  { path: 'categorias', label: 'Categorías', icon: Tags, rule: { permission: 'expenses.view' } },
]
export const EXPENSES_RULE = { permission: 'expenses.view' }

export const GRADIENT = {
  cash: 'linear-gradient(135deg,#b45309,#fbbf24)',
  account: 'linear-gradient(135deg,#7c3aed,#c084fc)',
  voided: 'linear-gradient(135deg,#64748b,#94a3b8)',
  category: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)',
}
export const SOURCE = { cash: 'Desde la caja', account: 'Desde otra cuenta' }

export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const today = () => new Date().toLocaleDateString('en-CA')
