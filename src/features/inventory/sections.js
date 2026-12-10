import { ArrowLeftRight, ClipboardCheck, History, SlidersHorizontal, Warehouse } from 'lucide-react'

/** Secciones del módulo Inventario (F7). `rule` decide si se muestra. */
export const INVENTORY_SECTIONS = [
  { path: '', label: 'Existencias', icon: Warehouse, rule: { permission: 'inventory.view' } },
  { path: 'kardex', label: 'Kardex', icon: History, rule: { permission: 'inventory.view' } },
  { path: 'ajustes', label: 'Ajustes', icon: SlidersHorizontal, rule: { permission: 'inventory.view' } },
  { path: 'tomas', label: 'Tomas físicas', icon: ClipboardCheck, rule: { anyPermission: ['inventory.view', 'inventory.count'] } },
  { path: 'traslados', label: 'Traslados', icon: ArrowLeftRight, rule: { anyPermission: ['inventory.view', 'inventory.transfer', 'inventory.transfer_receive'] } },
]

export const INVENTORY_RULE = { anyPermission: ['inventory.view', 'inventory.count', 'inventory.transfer', 'inventory.transfer_receive'] }
