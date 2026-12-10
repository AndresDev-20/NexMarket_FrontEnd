import { Navigate, useLocation } from 'react-router-dom'
import { Power, ShieldCheck, Users } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { useAuth } from '../../auth/AuthContext'
import { useRoles, useUsers } from '../api/access.api'
import { ACCESS_SECTIONS } from '../sections'

/** Usuarios y permisos: portada con cifras del equipo + pestañas Usuarios / Roles. */
export function AccessLayout() {
  const { can, company } = useAuth()
  const { pathname } = useLocation()
  const canUsers = can({ permission: 'users.view' })
  const canRoles = can({ permission: 'roles.view' })
  const users = useUsers({ enabled: canUsers })
  const roles = useRoles({ enabled: canRoles })
  const sections = ACCESS_SECTIONS.filter((s) => can(s.access))

  // Quien solo ve roles entra directo a esa sección
  if (pathname.replace(/\/$/, '') === '/usuarios' && !canUsers && sections.length) {
    return <Navigate to={`/usuarios/${sections[0].path}`} replace />
  }

  const list = users.data ?? []
  const active = list.filter((u) => u.status === 'active')
  return (
    <ModuleLayout
      icon={ShieldCheck}
      title="Usuarios y permisos"
      description={`Quién trabaja en ${company?.name ?? 'tu empresa'}, en qué sucursales y qué puede hacer.`}
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Usuarios y permisos' }]}
      stats={[
        { key: 'active', label: 'Usuarios activos', value: canUsers ? (users.data ? active.length : undefined) : null, icon: Users, tone: 'blue' },
        { key: 'pin', label: 'Pueden autorizar con PIN', value: canUsers ? (users.data ? active.filter((u) => u.hasPin).length : undefined) : null, icon: ShieldCheck, tone: 'green' },
        { key: 'roles', label: 'Roles', value: canRoles ? roles.data?.length : null, icon: ShieldCheck, tone: 'violet' },
        { key: 'inactive', label: 'Inactivos', value: canUsers ? (users.data ? list.length - active.length : undefined) : null, icon: Power, tone: 'amber' },
      ]}
      sections={sections.map((s) => ({ to: s.path ? `/usuarios/${s.path}` : '/usuarios', label: s.label, icon: s.icon }))}
      layoutId="access-pill"
      navLabel="Secciones de usuarios y permisos"
    />
  )
}
