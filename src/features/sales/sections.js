import { Receipt } from 'lucide-react'

/** Módulo Ventas (F11): historial de comprobantes internos. */
export const SALES_SECTIONS = [{ path: '', label: 'Historial', icon: Receipt, rule: { permission: 'sales.view' } }]
export const SALES_RULE = { permission: 'sales.view' }
