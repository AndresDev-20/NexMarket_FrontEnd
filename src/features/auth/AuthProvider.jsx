import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { toast } from 'sonner'
import { configureHttp, refreshSession } from '../../lib/http'
import { prefs, sessionStore } from '../../lib/session'
import { canAccess } from '../../lib/permissions'
import { authApi } from './api/auth.api'
import { AuthContext } from './AuthContext'

const branchKey = (s) => `branch.${s.user.uuid}.${s.activeCompany?.uuid ?? 'none'}`

/**
 * Dueño de la sesión. Al cargar intenta renovarla con la cookie httpOnly (el usuario no vuelve
 * a escribir su clave al recargar la página) y luego trae permisos y sucursales de /auth/me.
 */
export function AuthProvider({ children }) {
  const queryClient = useQueryClient()
  const [status, setStatus] = useState('loading') // loading | authenticated | anonymous
  const [session, setSession] = useState(null)
  const [branchUuid, setBranchUuid] = useState(null)
  const expiredNotified = useRef(false)

  const applySession = useCallback((me) => {
    const saved = prefs.get(branchKey(me))
    const branches = me.branches ?? []
    const branch = branches.find((b) => b.uuid === saved) ?? branches[0] ?? null
    sessionStore.setBranch(branch?.uuid)
    setBranchUuid(branch?.uuid ?? null)
    setSession(me)
    setStatus('authenticated')
    expiredNotified.current = false
  }, [])

  const loadMe = useCallback(async () => applySession(await authApi.me()), [applySession])

  const clear = useCallback(() => {
    sessionStore.clear()
    setSession(null)
    setBranchUuid(null)
    setStatus('anonymous')
    queryClient.clear()
  }, [queryClient])

  // El cliente HTTP avisa cuando la sesión ya no se puede renovar.
  useEffect(() => {
    configureHttp({
      onSessionExpired: () => {
        if (!expiredNotified.current) {
          expiredNotified.current = true
          toast.warning('Tu sesión terminó', { description: 'Inicia sesión de nuevo para continuar.' })
        }
        clear()
      },
    })
  }, [clear])

  // Arranque: ¿hay una sesión viva en la cookie?
  useEffect(() => {
    let cancelled = false
    refreshSession()
      .then(() => authApi.me())
      .then((me) => !cancelled && applySession(me))
      .catch(() => {
        if (!cancelled) {
          sessionStore.clear()
          setStatus('anonymous')
        }
      })
    return () => {
      cancelled = true
    }
  }, [applySession])

  const login = useCallback(
    async (credentials) => {
      const result = await authApi.login(credentials)
      sessionStore.setToken(result.accessToken)
      await loadMe()
      return result
    },
    [loadMe],
  )

  const logout = useCallback(async () => {
    try {
      await authApi.logout()
    } finally {
      clear()
    }
  }, [clear])

  const switchCompany = useCallback(
    async (companyId) => {
      const result = await authApi.switchCompany(companyId)
      sessionStore.setToken(result.accessToken)
      // La sucursal activa pertenece a la empresa anterior: si se enviara en X-Branch-Id, el backend
      // respondería 404 (BR-TEN-004). applySession elige la sucursal de la nueva empresa.
      sessionStore.setBranch(null)
      queryClient.clear() // nada de la empresa anterior queda en caché
      await loadMe()
      return result
    },
    [loadMe, queryClient],
  )

  const changePassword = useCallback(
    async (body) => {
      const result = await authApi.changePassword(body)
      sessionStore.setToken(result.accessToken)
      await loadMe()
      return result
    },
    [loadMe],
  )

  // Sesión de soporte Nexoon (F4): el token cambia de contexto; la caché de la sesión anterior no sirve.
  const startSupport = useCallback(
    async (body) => {
      const result = await authApi.startSupport(body)
      sessionStore.setToken(result.accessToken)
      sessionStore.setBranch(null)
      queryClient.clear()
      await loadMe()
      return result
    },
    [loadMe, queryClient],
  )

  const endSupport = useCallback(async () => {
    const result = await authApi.endSupport()
    sessionStore.setToken(result.accessToken)
    sessionStore.setBranch(null)
    queryClient.clear()
    await loadMe()
    return result
  }, [loadMe, queryClient])

  const setBranch = useCallback(
    (uuid) => {
      if (!session) return
      sessionStore.setBranch(uuid)
      prefs.set(branchKey(session), uuid)
      setBranchUuid(uuid)
      queryClient.invalidateQueries()
    },
    [session, queryClient],
  )

  const value = useMemo(
    () => ({
      status,
      session,
      user: session?.user ?? null,
      company: session?.activeCompany ?? null,
      companies: session?.companies ?? [],
      branches: session?.branches ?? [],
      branch: session?.branches?.find((b) => b.uuid === branchUuid) ?? null,
      isPlatform: Boolean(session?.user?.platformRole),
      support: session?.support ?? null,
      limits: session?.limits ?? null,
      can: (rule) => canAccess(session, rule),
      login,
      logout,
      switchCompany,
      changePassword,
      startSupport,
      endSupport,
      setBranch,
      reload: loadMe,
    }),
    [status, session, branchUuid, login, logout, switchCompany, changePassword, startSupport, endSupport, setBranch, loadMe],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
