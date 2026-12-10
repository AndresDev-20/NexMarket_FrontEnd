import { ShieldCheck, Users } from 'lucide-react'

/** Secciones de "Usuarios y permisos" con el permiso que exige cada una (el backend vuelve a validar). */
export const ACCESS_SECTIONS = [
  { path: '', label: 'Usuarios', description: 'Personas, roles y sucursales', icon: Users, access: { permission: 'users.view' } },
  { path: 'roles', label: 'Roles y permisos', description: 'Qué puede hacer cada rol', icon: ShieldCheck, access: { permission: 'roles.view' } },
]

export const ACCESS_RULE = { anyPermission: ['users.view', 'roles.view'] }
