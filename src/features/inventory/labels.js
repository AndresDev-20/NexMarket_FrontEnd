// Textos y tonos del módulo Inventario (F7).
import { ArrowDownLeft, ArrowLeftRight, ArrowUpRight, ClipboardCheck, PackageOpen, RotateCcw, ShoppingBag, Undo2, Wrench } from 'lucide-react'

export const MOVEMENT = {
  initial: { label: 'Carga inicial', icon: PackageOpen, tone: 'blue' },
  adjustment_in: { label: 'Ajuste de entrada', icon: ArrowDownLeft, tone: 'green' },
  adjustment_out: { label: 'Ajuste de salida', icon: ArrowUpRight, tone: 'red' },
  count_adjustment: { label: 'Toma física', icon: ClipboardCheck, tone: 'violet' },
  transfer_out: { label: 'Traslado enviado', icon: ArrowLeftRight, tone: 'amber' },
  transfer_in: { label: 'Traslado recibido', icon: ArrowLeftRight, tone: 'cyan' },
  transfer_return: { label: 'Devuelto de traslado', icon: RotateCcw, tone: 'cyan' },
  purchase_receipt: { label: 'Compra', icon: ShoppingBag, tone: 'green' },
  sale: { label: 'Venta', icon: ShoppingBag, tone: 'red' },
  sale_void: { label: 'Venta anulada', icon: Undo2, tone: 'green' },
  sale_return: { label: 'Devolución de cliente', icon: Undo2, tone: 'green' },
  purchase_return: { label: 'Devolución a proveedor', icon: Wrench, tone: 'red' },
  return_void: { label: 'Devolución anulada', icon: ArrowUpRight, tone: 'red' },
  warranty_replaced: { label: 'Repuesto por garantía', icon: Wrench, tone: 'green' },
}
export const movementOf = (type) => MOVEMENT[type] ?? { label: type, icon: PackageOpen, tone: 'blue' }

export const REASONS = [
  { value: 'damage', label: 'Avería', hint: 'Producto dañado', direction: 'out' },
  { value: 'loss', label: 'Pérdida o robo', hint: 'Faltante sin explicación', direction: 'out' },
  { value: 'expired', label: 'Vencido', hint: 'Ya no se puede vender', direction: 'out' },
  { value: 'internal_use', label: 'Consumo interno', hint: 'Lo usó el negocio', direction: 'out' },
  { value: 'found', label: 'Sobrante encontrado', hint: 'Apareció mercancía', direction: 'in' },
  { value: 'correction', label: 'Corrección', hint: 'Corregir un error', direction: null },
]
export const reasonLabel = (code) => REASONS.find((r) => r.value === code)?.label ?? (code === 'initial_load' ? 'Carga inicial' : code)

export const ADJ_STATUS = {
  pending: { label: 'Pendiente', tone: 'warning' },
  approved: { label: 'Aplicado', tone: 'success' },
  rejected: { label: 'Rechazado', tone: 'danger' },
}
export const COUNT_STATUS = {
  counting: { label: 'Contando', tone: 'info' },
  review: { label: 'En revisión', tone: 'warning' },
  approved: { label: 'Aprobada', tone: 'success' },
  canceled: { label: 'Anulada', tone: 'neutral' },
}
export const TRANSFER_STATUS = {
  draft: { label: 'Borrador', tone: 'neutral' },
  in_transit: { label: 'En tránsito', tone: 'info' },
  received: { label: 'Recibido', tone: 'success' },
  received_with_differences: { label: 'Recibido con diferencias', tone: 'warning' },
  canceled: { label: 'Anulado', tone: 'neutral' },
}
export const STOCK_STATUS = {
  ok: { label: 'Normal', tone: 'success' },
  low: { label: 'Bajo mínimo', tone: 'warning' },
  out: { label: 'Agotado', tone: 'danger' },
  over: { label: 'Sobre el máximo', tone: 'info' },
}

export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const qty = (v) => Number(v ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 3 })
