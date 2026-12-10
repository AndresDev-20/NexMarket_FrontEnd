// Visibilidad por permisos en la UI. El frontend solo OCULTA; el backend autoriza siempre (CLAUDE.md §8.13).

/**
 * @param {object|null} session  sesión de /auth/me
 * @param {object} rule  { permission?: string, anyPermission?: string[], platformRoles?: string[] }
 */
export function canAccess(session, rule = {}) {
  if (!session) return false
  const { permission, anyPermission, platformRoles, companyRoles } = rule
  if (platformRoles?.length || companyRoles?.length) {
    return Boolean(platformRoles?.includes(session.user?.platformRole) || companyRoles?.includes(session.activeCompany?.role))
  }
  const perms = session.permissions ?? []
  if (permission) return perms.includes(permission)
  if (anyPermission?.length) return anyPermission.some((p) => perms.includes(p))
  return true
}

export const PLATFORM_ROLES = ['superadmin', 'support']
/** Seguimiento del desarrollo (§13): plataforma Nexoon y, mientras se construye, el Administrador general. */
export const DEV_PROGRESS_RULE = { platformRoles: PLATFORM_ROLES, companyRoles: ['company_admin'] }
