import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const platformKeys = { companies: ['platform', 'companies'], plans: ['platform', 'plans'] }

export const usePlatformCompanies = () =>
  useQuery({ queryKey: platformKeys.companies, queryFn: () => http.get('/platform/companies', { params: { pageSize: 100 } }).then((r) => r.data.data) })

export const usePlans = () => useQuery({ queryKey: platformKeys.plans, queryFn: () => http.get('/platform/plans').then((r) => r.data.data), staleTime: 5 * 60_000 })

/** Alta de empresa. La respuesta trae la contraseña temporal del administrador (una sola vez). */
export const useCreateCompany = () =>
  useApiMutation({ mutationFn: (body) => http.post('/platform/companies', body).then((r) => r.data.data), invalidate: [platformKeys.companies] })

export const useUpdatePlatformCompany = () =>
  useApiMutation({
    mutationFn: ({ uuid, ...body }) => http.patch(`/platform/companies/${uuid}`, body).then((r) => r.data.data),
    invalidate: [platformKeys.companies],
    success: (c) => (c.status === 'suspended' ? `${c.legalName} quedó suspendida` : `${c.legalName} actualizada`),
  })

/** Uso del servidor (Nexoon › Servidor). `refresh` vuelve a medir en el backend (si no, usa lo medido hace < 5 min). */
export const useServerUsage = () =>
  useQuery({ queryKey: ['platform', 'server'], queryFn: () => http.get('/platform/server').then((r) => r.data.data), refetchInterval: 60_000 })
export const fetchServerUsageFresh = () => http.get('/platform/server', { params: { refresh: 1 } }).then((r) => r.data.data)
