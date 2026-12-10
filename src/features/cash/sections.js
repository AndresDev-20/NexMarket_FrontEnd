import { ClipboardCheck, History, LayoutGrid } from 'lucide-react'

/** Secciones del módulo Cajas (F10). */
export const CASH_SECTIONS = [
  { path: '', label: 'Cajas', icon: LayoutGrid, rule: { permission: 'cash.view' } },
  { path: 'turnos', label: 'Turnos y cierres', icon: History, rule: { permission: 'cash.view' } },
  { path: 'ajustes', label: 'Ajustes', icon: ClipboardCheck, rule: { anyPermission: ['cash.adjust_approve', 'cash.manage_all'] } },
]
export const CASH_RULE = { permission: 'cash.view' }
