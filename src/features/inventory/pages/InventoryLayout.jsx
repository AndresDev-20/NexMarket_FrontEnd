import { AlertTriangle, Boxes, CircleDollarSign, PackageX } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { formatMoney } from '../../../lib/format'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { useInventorySummary } from '../api/inventory.api'
import { INVENTORY_SECTIONS } from '../sections'

/** $ 12,5 M · $ 850 mil · $ 9.500 — cabe en la cifra de la portada. */
const compactMoney = (n) => {
  if (n >= 1e6) return `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M`
  if (n >= 1e5) return `$ ${Math.round(n / 1e3).toLocaleString('es-CO')} mil`
  return formatMoney(n)
}

/** Inventario: portada con la valoración y las alertas + pestañas de sus secciones. */
export function InventoryLayout() {
  const { company, session, can } = useAuth()
  const summary = useInventorySummary({}).data
  const canView = can({ permission: 'inventory.view' })
  return (
    <ModuleLayout
      icon={Boxes}
      title="Inventario"
      description={`Existencias, movimientos, ajustes, tomas físicas y traslados de ${company?.name ?? 'tu empresa'}, en todas tus sucursales.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Inventario' }]}
      stats={
        canView
          ? [
              { key: 'value', label: 'Valor del inventario (al costo)', value: summary ? Number(summary.value) : undefined, format: compactMoney, icon: CircleDollarSign, tone: 'blue' },
              { key: 'refs', label: summary ? `Con existencia · de ${summary.references} referencias` : 'Con existencia', value: summary?.withStock, icon: Boxes, tone: 'green' },
              { key: 'low', label: 'Bajo el mínimo', value: summary?.lowStock, icon: AlertTriangle, tone: 'amber' },
              { key: 'out', label: 'Agotados', value: summary?.outOfStock, icon: PackageX, tone: 'violet' },
            ]
          : []
      }
      sections={INVENTORY_SECTIONS.filter((s) => canAccess(session, s.rule)).map((s) => ({ to: s.path ? `/inventario/${s.path}` : '/inventario', label: s.label, icon: s.icon }))}
      layoutId="inventory-pill"
      navLabel="Secciones de inventario"
    />
  )
}
