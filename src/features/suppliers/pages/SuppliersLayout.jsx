import { Banknote, CalendarClock, HandCoins, PauseCircle } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { useAuth } from '../../auth/AuthContext'
import { useSuppliers } from '../api/suppliers.api'

/** Total de proveedores que cumplen un filtro (consulta de una sola fila: solo interesa el total). */
const useTotal = (params) => useSuppliers({ page: 1, pageSize: 1, ...params }).data?.meta.total

/** Proveedores: portada con cifras (una sola sección, sin pestañas). */
export function SuppliersLayout() {
  const { company } = useAuth()
  const active = useTotal({ status: 'active' })
  const credit = useTotal({ status: 'active', paymentTerms: 'credit' })
  const cash = useTotal({ status: 'active', paymentTerms: 'cash' })
  const inactive = useTotal({ status: 'inactive' })
  return (
    <ModuleLayout
      icon={HandCoins}
      title="Proveedores"
      description={`A quién le compra ${company?.name ?? 'tu empresa'}: contactos, condiciones de pago y productos que suministra cada uno.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Proveedores' }]}
      stats={[
        { key: 'active', label: 'Proveedores activos', value: active, icon: HandCoins, tone: 'blue' },
        { key: 'credit', label: 'Te dan crédito', value: credit, icon: CalendarClock, tone: 'amber' },
        { key: 'cash', label: 'De contado', value: cash, icon: Banknote, tone: 'green' },
        { key: 'inactive', label: 'Inactivos', value: inactive, icon: PauseCircle, tone: 'violet' },
      ]}
      sections={[{ to: '/proveedores', label: 'Proveedores', icon: HandCoins }]}
      layoutId="suppliers-pill"
      navLabel="Secciones de proveedores"
    />
  )
}
