// Auditoría (F16): consulta de solo lectura.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'

const clean = (p = {}) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '' && v !== false))

export const useAuditLogs = (params) => useQuery({ queryKey: ['audit', 'list', clean(params)], queryFn: () => http.get('/audit-logs', { params: clean(params) }).then((r) => r.data), placeholderData: keepPreviousData })
export const useAuditLog = (id) => useQuery({ queryKey: ['audit', 'one', id], queryFn: () => http.get(`/audit-logs/${id}`).then((r) => r.data.data), enabled: Boolean(id) })
export const useAuditFacets = () => useQuery({ queryKey: ['audit', 'facets'], queryFn: () => http.get('/audit-logs/facets').then((r) => r.data.data), staleTime: 60_000 })

export async function downloadAudit(params) {
  const res = await http.get('/audit-logs/export', { params: clean(params), responseType: 'blob' })
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? 'nexmarket-auditoria.xlsx'
  const url = URL.createObjectURL(res.data)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
