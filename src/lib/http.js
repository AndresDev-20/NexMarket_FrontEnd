// Cliente HTTP único de la app.
// - Agrega Authorization y X-Branch-Id.
// - Ante 401 renueva la sesión UNA sola vez (aunque fallen 10 peticiones a la vez) y reintenta.
// - Coordina la renovación entre pestañas con Web Locks: dos pestañas no rotan la misma cookie a la vez
//   (el backend lo interpretaría como robo del token y cerraría la sesión).
import axios from 'axios'
import { sessionStore } from './session'

export const API_BASE = import.meta.env.VITE_API_URL || '/api/v1'
const COMMON_HEADERS = { 'X-Requested-With': 'XMLHttpRequest' }

export const http = axios.create({
  baseURL: API_BASE,
  withCredentials: true,
  timeout: 20000,
  headers: COMMON_HEADERS,
})

let handlers = { onRefreshed: () => {}, onSessionExpired: () => {} }

/** El proveedor de autenticación registra aquí cómo reaccionar a renovaciones y expiraciones. */
export function configureHttp(next) {
  handlers = { ...handlers, ...next }
}

function withCrossTabLock(fn) {
  if (typeof navigator !== 'undefined' && navigator.locks?.request) {
    return navigator.locks.request('nexmarket-session-refresh', fn)
  }
  return fn()
}

let refreshPromise = null

/** Renueva la sesión con la cookie. Llamadas concurrentes comparten la misma promesa. */
export function refreshSession() {
  if (!refreshPromise) {
    refreshPromise = withCrossTabLock(() =>
      axios.post(`${API_BASE}/auth/refresh`, null, { withCredentials: true, headers: COMMON_HEADERS }),
    )
      .then((res) => {
        const data = res.data.data
        sessionStore.setToken(data.accessToken)
        handlers.onRefreshed(data)
        return data
      })
      .finally(() => {
        refreshPromise = null
      })
  }
  return refreshPromise
}

// Rutas donde un 401 NO significa "token vencido": no se intenta renovar la sesión.
const AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout', '/auth/forgot-password', '/auth/reset-password']
const isAuthRequest = (config) => AUTH_PATHS.some((p) => (config.url || '').includes(p))

http.interceptors.request.use((config) => {
  const token = sessionStore.getToken()
  if (token) config.headers.Authorization = `Bearer ${token}`
  const branch = sessionStore.getBranch()
  if (branch) config.headers['X-Branch-Id'] = branch
  return config
})

http.interceptors.response.use(
  (res) => res,
  async (error) => {
    const { config, response } = error
    if (response?.status === 401 && config && !config._retried && !isAuthRequest(config)) {
      config._retried = true
      try {
        await refreshSession()
        return http(config)
      } catch {
        sessionStore.clear()
        handlers.onSessionExpired()
      }
    }
    return Promise.reject(error)
  },
)

/** Error normalizado para la UI: { code, message, status, details, requestId }. */
export function toApiError(error) {
  const body = error?.response?.data?.error
  if (body) {
    return {
      code: body.code,
      message: body.message,
      status: error.response.status,
      details: body.details ?? [],
      requestId: body.requestId,
    }
  }
  if (error?.code === 'ECONNABORTED') {
    return { code: 'TIMEOUT', message: 'El servidor tardó demasiado en responder. Intenta de nuevo.', status: 0, details: [] }
  }
  return {
    code: 'NETWORK_ERROR',
    message: 'No hay conexión con el servidor. Revisa tu internet e intenta de nuevo.',
    status: 0,
    details: [],
  }
}
