import dayjs from 'dayjs'
import { BarChart3, Boxes, Layers, Package, Scale, ShieldCheck, Wallet } from 'lucide-react'

/** Secciones del módulo Reportes (F15). Las financieras exigen `reports.financial`. */
export const REPORT_SECTIONS = [
  { path: '', label: 'Ventas', icon: BarChart3, rule: { permission: 'reports.view' } },
  { path: 'resultados', label: 'Resultados', icon: Scale, rule: { permission: 'reports.financial' } },
  { path: 'productos', label: 'Productos', icon: Package, rule: { permission: 'reports.view' } },
  { path: 'desglose', label: 'Categorías y equipo', icon: Layers, rule: { permission: 'reports.view' } },
  { path: 'cartera', label: 'Compras y cartera', icon: Wallet, rule: { permission: 'reports.view' } },
  { path: 'inventario', label: 'Inventario y caja', icon: Boxes, rule: { permission: 'reports.view' } },
  { path: 'conciliaciones', label: 'Conciliaciones', icon: ShieldCheck, rule: { permission: 'reports.financial' } },
]
export const REPORTS_RULE = { permission: 'reports.view' }

const d = (x) => x.format('YYYY-MM-DD')
/** Periodos rápidos (el servidor calcula el equivalente anterior). */
export const QUICK = [
  { value: 'today', label: 'Hoy', range: () => [d(dayjs()), d(dayjs())] },
  { value: 'week', label: '7 días', range: () => [d(dayjs().subtract(6, 'day')), d(dayjs())] },
  { value: 'month', label: 'Este mes', range: () => [d(dayjs().startOf('month')), d(dayjs())] },
  { value: 'last', label: 'Mes pasado', range: () => [d(dayjs().subtract(1, 'month').startOf('month')), d(dayjs().subtract(1, 'month').endOf('month'))] },
  { value: 'year', label: 'Este año', range: () => [d(dayjs().startOf('year')), d(dayjs())] },
]

export const num = (v) => Number(v) || 0
export const compact = (n) => {
  const a = Math.abs(n)
  if (a >= 1e9) return `$ ${(n / 1e9).toLocaleString('es-CO', { maximumFractionDigits: 1 })} mil M`
  if (a >= 1e6) return `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (a >= 1e4) return `$ ${(n / 1e3).toLocaleString('es-CO', { maximumFractionDigits: 0 })} mil`
  return `$ ${Math.round(n).toLocaleString('es-CO')}`
}
export const qty = (v) => num(v).toLocaleString('es-CO', { maximumFractionDigits: 3 })
export const pct = (v) => (v === null || v === undefined ? '—' : `${num(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`)
