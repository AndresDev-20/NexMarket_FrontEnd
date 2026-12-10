import { ShieldCheck, Undo2 } from 'lucide-react'

/** Secciones del módulo Devoluciones (F14). */
export const RETURN_SECTIONS = [
  { path: '', label: 'Devoluciones', icon: Undo2, rule: { permission: 'returns.view' } },
  { path: 'garantias', label: 'Garantías', icon: ShieldCheck, rule: { permission: 'returns.view' } },
]
export const RETURNS_RULE = { permission: 'returns.view' }

export const GRADIENT = {
  cash: 'linear-gradient(135deg,#b45309,#fbbf24)',
  store_credit: 'linear-gradient(135deg,#7c3aed,#c084fc)',
  receivable: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)',
  financier: 'linear-gradient(135deg,#4c1d95,#8b5cf6)',
  voided: 'linear-gradient(135deg,#64748b,#94a3b8)',
  warranty: 'linear-gradient(135deg,#0f766e,#2dd4bf)',
}

export const REFUND = { cash: 'Efectivo', store_credit: 'Saldo a favor', receivable: 'Abono a la deuda', financier: 'Rebaja a la financiera' }
export const CONDITION = {
  sellable: { label: 'Vendible', hint: 'Vuelve al inventario', tone: 'success' },
  damaged: { label: 'Averiado', hint: 'Se registra como pérdida', tone: 'danger' },
  warranty: { label: 'Garantía', hint: 'Se reclama al proveedor', tone: 'info' },
}
export const WARRANTY_STATUS = {
  open: { label: 'En tienda', tone: 'warning' },
  sent: { label: 'Con el proveedor', tone: 'info' },
  resolved: { label: 'Resuelta', tone: 'success' },
  cancelled: { label: 'Cancelada', tone: 'neutral' },
}
export const RESOLUTION = {
  replaced: { label: 'Repuesto', hint: 'El proveedor entregó otra unidad: vuelve al inventario al mismo costo.' },
  credited: { label: 'Nota crédito', hint: 'El proveedor descuenta el costo de lo que se le debe.' },
  rejected: { label: 'Rechazada', hint: 'El proveedor no responde: el costo se registra como pérdida.' },
}

export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const qty = (v) => num(v).toLocaleString('es-CO', { maximumFractionDigits: 3 })
export const today = () => new Date().toLocaleDateString('en-CA')
