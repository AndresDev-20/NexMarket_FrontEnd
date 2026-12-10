import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'

/** Progreso del desarrollo (herramienta interna Nexoon; requiere FEATURE_DEV_PROGRESS=true y rol de plataforma). */
export function useDevProgress({ enabled = true } = {}) {
  return useQuery({
    queryKey: ['system', 'dev-progress'],
    queryFn: () => http.get('/system/dev-progress').then((r) => r.data.data),
    enabled,
    staleTime: 30_000,
    retry: (count, err) => err?.response?.status !== 404 && count < 2,
  })
}

export const PHASE_STATUS = {
  pending: { label: 'Pendiente', tone: 'neutral' },
  in_progress: { label: 'En progreso', tone: 'primary' },
  backend_review: { label: 'Backend en revisión', tone: 'warning' },
  frontend_in_progress: { label: 'Frontend en progreso', tone: 'primary' },
  frontend_review: { label: 'Frontend en revisión', tone: 'warning' },
  approved: { label: 'Aprobada', tone: 'success' },
}

export const PART_STATUS = {
  'n/a': 'No aplica',
  pending: 'Pendiente',
  in_progress: 'En progreso',
  review: 'En revisión',
  approved: 'Aprobado',
}
