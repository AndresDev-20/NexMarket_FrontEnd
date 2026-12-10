import { Navigate, useLocation } from 'react-router-dom'
import { Gem, Monitor, Settings, Store, Users } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { useAuth } from '../../auth/AuthContext'
import { useCompany } from '../api/settings.api'
import { SETTINGS_SECTIONS } from '../sections'

/** Configuración: portada con el uso del plan + pestañas de sus 9 secciones. */
export function SettingsLayout() {
  const { can, company } = useAuth()
  const { pathname } = useLocation()
  const canCompany = can({ permission: 'company.view' })
  const info = useCompany({ enabled: canCompany })
  const sections = SETTINGS_SECTIONS.filter((s) => can(s.access))

  if (pathname.replace(/\/$/, '') === '/configuracion' && sections.length) {
    return <Navigate to={`/configuracion/${sections[0].path}`} replace />
  }

  const sub = info.data?.subscription
  const of = (k) => (sub?.limits ? ` (de ${sub.limits[k]})` : '')
  const value = (k) => (canCompany ? (info.data ? (sub?.usage?.[k] ?? 0) : undefined) : null)
  return (
    <ModuleLayout
      icon={Settings}
      title="Configuración"
      description={`Datos, sucursales, cajas y reglas con las que opera ${company?.name ?? 'tu empresa'}.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Configuración' }]}
      stats={[
        { key: 'plan', label: 'Plan contratado', value: canCompany ? (info.data ? (sub?.plan?.name ?? 'Sin plan') : undefined) : null, icon: Gem, tone: 'violet' },
        { key: 'branches', label: `Sucursales${of('branches')}`, value: value('branches'), icon: Store, tone: 'blue' },
        { key: 'registers', label: `Cajas${of('registers')}`, value: value('registers'), icon: Monitor, tone: 'cyan' },
        { key: 'users', label: `Usuarios${of('users')}`, value: value('users'), icon: Users, tone: 'green' },
      ]}
      sections={sections.map((s) => ({ to: `/configuracion/${s.path}`, label: s.label, icon: s.icon }))}
      layoutId="settings-pill"
      navLabel="Secciones de configuración"
    />
  )
}
