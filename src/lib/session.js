// Estado de sesión en memoria (CLAUDE.md §10): el access token NUNCA va a localStorage.
// El refresh token vive solo en la cookie httpOnly que maneja el navegador.
let accessToken = null
let branchUuid = null

export const sessionStore = {
  getToken: () => accessToken,
  setToken: (token) => {
    accessToken = token || null
  },
  getBranch: () => branchUuid,
  setBranch: (uuid) => {
    branchUuid = uuid || null
  },
  clear: () => {
    accessToken = null
    branchUuid = null
  },
}

/** Preferencias por usuario/empresa (sucursal elegida, sidebar). Solo comodidad: tolera storage bloqueado. */
export const prefs = {
  get(key, fallback = null) {
    try {
      const raw = window.localStorage.getItem(`nx.${key}`)
      return raw === null ? fallback : JSON.parse(raw)
    } catch {
      return fallback
    }
  },
  set(key, value) {
    try {
      window.localStorage.setItem(`nx.${key}`, JSON.stringify(value))
    } catch {
      /* storage no disponible: se ignora */
    }
  },
}
