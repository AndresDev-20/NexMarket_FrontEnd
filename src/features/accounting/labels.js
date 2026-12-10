import { BookOpen, BookText, FileStack, Landmark, Lock, NotebookPen, Scale, ScrollText, TrendingUp } from 'lucide-react'
import { formatMoney } from '../../lib/format'

/** Secciones de Contabilidad (PUC, 08/12/2026). */
export const ACCOUNTING_SECTIONS = [
  { path: '', label: 'Plan de cuentas', icon: Landmark },
  { path: 'diario', label: 'Libro diario', icon: BookOpen },
  { path: 'mayor', label: 'Libro mayor', icon: BookText },
  { path: 'auxiliar', label: 'Auxiliar', icon: ScrollText },
  { path: 'balance-prueba', label: 'Balance de prueba', icon: Scale },
  { path: 'situacion', label: 'Situación financiera', icon: FileStack },
  { path: 'resultados', label: 'Estado de resultados', icon: TrendingUp },
  { path: 'notas', label: 'Notas contables', icon: NotebookPen },
  { path: 'cierres', label: 'Cierres', icon: Lock },
]
export const ACCOUNTING_RULE = { permission: 'accounting.view' }

export const LEVELS = [
  { value: 1, label: 'Clase' },
  { value: 2, label: 'Grupo' },
  { value: 3, label: 'Cuenta' },
  { value: 4, label: 'Subcuenta' },
  { value: 5, label: 'Auxiliar' },
]

/** Color por clase del PUC (1 activo … 6 costos). */
export const CLASS_COLOR = { 1: '#1e6bff', 2: '#f59e0b', 3: '#7c3aed', 4: '#16a34a', 5: '#dc2626', 6: '#0ea5e9' }
export const CLASS_NAME = { 1: 'Activo', 2: 'Pasivo', 3: 'Patrimonio', 4: 'Ingresos', 5: 'Gastos', 6: 'Costos' }

export const THIRD_TYPES = { customer: 'Cliente', supplier: 'Proveedor', financier: 'Financiera', company: 'La empresa' }

/** Cuentas que mueve su propio módulo: no se usan en notas (BR-CON-006). */
export const CONTROLLED = ['CASH', 'AR', 'AP', 'INVENTORY', 'TRANSIT_INVENTORY', 'WARRANTY_INVENTORY', 'STORE_CREDIT', 'FINANCING_AR']

export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
/** '2026-11' → 'Noviembre 2026' */
export const monthName = (p) => {
  const [y, m] = p.split('-').map(Number)
  const name = MONTHS[m - 1]
  return `${name[0].toUpperCase()}${name.slice(1)} ${y}`
}

export const num = (v) => Number(v) || 0
export const thirdText = (t) => (t ? `${t.name}${t.doc ? ` · ${t.doc}` : ''}` : '')

/** Origen de cada asiento (mismo catálogo que el servidor). */
export const SOURCES = {
  sale: 'Venta',
  sale_void: 'Anulación de venta',
  sale_return: 'Devolución',
  purchase_receipt: 'Recepción de compra',
  supplier_payment: 'Pago a proveedor',
  customer_payment: 'Abono de cliente',
  expense: 'Gasto',
  cash_session: 'Caja',
  cash_movement: 'Movimiento de caja',
  cash_adjustment: 'Ajuste de caja',
  warranty_case: 'Garantía',
  inventory_adjustment: 'Ajuste de inventario',
  stock_count: 'Toma física',
  stock_transfer: 'Traslado',
  financier_payment: 'Pago de financiera',
  accounting_note: 'Nota de contabilidad',
}

/** Pesos con centavos solo cuando los hay ($ 1.250.000 · $ 28.991,60). */
export const money = (v) => formatMoney(v ?? 0, { decimals: Number.isInteger(num(v)) ? 0 : 2 })
