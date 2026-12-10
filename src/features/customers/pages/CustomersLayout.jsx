import { PauseCircle, UserPlus, Users, Wallet } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { useAuth } from '../../auth/AuthContext'
import { useCustomerSummary, useCustomers } from '../api/customers.api'

/** Clientes: portada con cifras (una sola sección por ahora; Cartera llega en F12). */
export function CustomersLayout() {
  const { company } = useAuth()
  const summary = useCustomerSummary().data
  const inactive = useCustomers({ page: 1, pageSize: 1, status: 'inactive' }).data?.meta.total
  return (
    <ModuleLayout
      icon={Users}
      title="Clientes"
      description={`Las personas y empresas que le compran a ${company?.name ?? 'tu empresa'}: contacto, documento y crédito de cada una.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Clientes' }]}
      stats={[
        { key: 'total', label: 'Clientes activos', value: summary?.total, icon: Users, tone: 'blue' },
        { key: 'credit', label: 'Con crédito', value: summary?.withCredit, icon: Wallet, tone: 'amber' },
        { key: 'new', label: 'Nuevos este mes', value: summary?.newThisMonth, icon: UserPlus, tone: 'green' },
        { key: 'inactive', label: 'Inactivos', value: inactive, icon: PauseCircle, tone: 'violet' },
      ]}
      sections={[{ to: '/clientes', label: 'Clientes', icon: Users }]}
      layoutId="customers-pill"
      navLabel="Secciones de clientes"
    />
  )
}
