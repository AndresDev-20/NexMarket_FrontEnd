import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from './AuthContext'
import { SplashScreen } from '../../app/components/SplashScreen'
import { ForbiddenPage } from '../../app/pages/ForbiddenPage'

export const CHANGE_PASSWORD_PATH = '/cambiar-clave'

/** Exige sesión. Si el usuario debe cambiar la contraseña, solo puede ir a esa pantalla. */
export function RequireAuth() {
  const { status, user } = useAuth()
  const location = useLocation()

  if (status === 'loading') return <SplashScreen />
  if (status === 'anonymous') return <Navigate to="/login" replace state={{ from: location }} />
  if (user?.mustChangePassword && location.pathname !== CHANGE_PASSWORD_PATH) {
    return <Navigate to={CHANGE_PASSWORD_PATH} replace />
  }
  return <Outlet />
}

/** Pantallas solo para invitados (login): con sesión vuelve a donde iba. */
export function GuestOnly() {
  const { status } = useAuth()
  const location = useLocation()
  if (status === 'loading') return <SplashScreen />
  if (status === 'authenticated') return <Navigate to={location.state?.from?.pathname ?? '/'} replace />
  return <Outlet />
}

/**
 * Permiso de vista. El backend vuelve a validar en cada endpoint; esto solo evita mostrar pantallas inútiles.
 * @param {{ permission?:string, anyPermission?:string[], platformRoles?:string[] }} rule
 */
export function RequireAccess({ rule, children }) {
  const { can } = useAuth()
  if (!can(rule)) return <ForbiddenPage />
  return children ?? <Outlet />
}
