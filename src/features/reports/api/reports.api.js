// Reportes y tablero (F15): todas las cifras vienen agregadas del servidor (libro interno + documentos).
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'

const data = (r) => r.data.data
const clean = (p) => Object.fromEntries(Object.entries(p ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ''))
const report = (path) => (params, { enabled = true } = {}) =>
  useQuery({ queryKey: ['reports', path, clean(params)], queryFn: () => http.get(`/reports/${path}`, { params: clean(params) }).then(data), placeholderData: keepPreviousData, enabled, staleTime: 30_000 })

export const useDashboard = (params, { enabled = true } = {}) =>
  useQuery({ queryKey: ['reports', 'dashboard', clean(params)], queryFn: () => http.get('/dashboard', { params: clean(params) }).then(data), placeholderData: keepPreviousData, enabled, staleTime: 30_000, refetchInterval: 120_000 })
export const useSalesReport = report('sales')
export const useIncomeReport = report('income')
export const useProductsReport = report('products')
export const useBreakdownReport = report('breakdown')
export const usePurchasesReport = report('purchases')
export const useBalancesReport = report('balances')
export const useCashReport = report('cash')
export const useInventoryReport = report('inventory')
export const useReconciliation = report('reconciliation')

/** Descarga el reporte en Excel o PDF con el mismo filtro de la pantalla. */
export async function downloadReport(kind, params, format) {
  const res = await http.get(`/reports/${kind}/export`, { params: clean({ ...params, format }), responseType: 'blob' })
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? `nexmarket-${kind}.${format}`
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
