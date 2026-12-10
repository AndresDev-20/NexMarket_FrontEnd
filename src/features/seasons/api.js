import { useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../lib/http'
import { useApiMutation } from '../../lib/mutations'

// Configuración de temporadas (decisión del usuario 10/12/2026): la decide el superadmin de Nexoon para todas las empresas.
export const seasonKeys = { public: ['seasons', 'public'], admin: ['seasons', 'admin'] }
const FALLBACK = { mode: 'auto', forcedSeason: null, tracks: {} }

/** Vigente para todas las pantallas (también el ingreso). Si el servidor no responde, se usa la fecha. */
export const useSeasonConfig = () =>
  useQuery({
    queryKey: seasonKeys.public,
    queryFn: () => http.get('/system/seasons').then((r) => r.data.data),
    staleTime: 5 * 60_000,
    retry: 1,
    placeholderData: FALLBACK,
  })

export const useSeasonAdmin = () => useQuery({ queryKey: seasonKeys.admin, queryFn: () => http.get('/platform/seasons').then((r) => r.data.data) })

export function useSeasonActions() {
  const qc = useQueryClient()
  const refresh = (data) => {
    qc.setQueryData(seasonKeys.admin, data)
    return qc.invalidateQueries({ queryKey: seasonKeys.public })
  }
  return {
    save: useApiMutation({
      mutationFn: (body) => http.put('/platform/seasons', body).then((r) => r.data.data),
      success: (c) => (c.mode === 'off' ? 'Decoración apagada para todas las empresas' : c.mode === 'forced' ? 'Temporada forzada para todas las empresas' : 'Temporadas automáticas por fecha'),
      onSuccess: refresh,
    }),
    upload: useApiMutation({
      mutationFn: ({ season, file }) => {
        const form = new FormData()
        form.append('track', file)
        return http.put(`/platform/seasons/${season}/track`, form).then((r) => r.data.data)
      },
      success: 'Canción subida',
      onSuccess: refresh,
    }),
    removeTrack: useApiMutation({
      mutationFn: (season) => http.delete(`/platform/seasons/${season}/track`).then((r) => r.data.data),
      success: 'Se usará la melodía del sistema',
      onSuccess: refresh,
    }),
  }
}
