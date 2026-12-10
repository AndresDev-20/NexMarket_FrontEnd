// Inventario (F7): existencias, valoración, kardex, ajustes, tomas físicas y traslados.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const keys = {
  all: ['inventory'],
  summary: (p) => ['inventory', 'summary', p],
  stocks: (p) => ['inventory', 'stocks', p],
  kardex: (p) => ['inventory', 'kardex', p],
  adjustments: (p) => ['inventory', 'adjustments', p],
  adjustment: (uuid) => ['inventory', 'adjustment', uuid],
  counts: (p) => ['inventory', 'counts', p],
  count: (uuid) => ['inventory', 'count', uuid],
  transfers: (p) => ['inventory', 'transfers', p],
  transfer: (uuid) => ['inventory', 'transfer', uuid],
}
// Todo lo que mueve inventario refresca el módulo completo y las existencias del catálogo
const ALL = [keys.all, ['catalog', 'products'], ['catalog', 'product']]

const data = (r) => r.data.data
const list = (path) => (params) => http.get(path, { params }).then((r) => r.data)
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)

export const useInventorySummary = (params) => useQuery({ queryKey: keys.summary(params), queryFn: () => http.get('/inventory/summary', { params }).then(data) })
export const useStocks = (params) => useQuery({ queryKey: keys.stocks(params), queryFn: () => list('/inventory/stocks')(params), placeholderData: keepPreviousData })
export const useKardex = (params, { enabled = true } = {}) =>
  useQuery({ queryKey: keys.kardex(params), queryFn: () => list('/inventory/kardex')(params), placeholderData: keepPreviousData, enabled: Boolean(params?.productId) && enabled })

export const useAdjustments = (params) => useQuery({ queryKey: keys.adjustments(params), queryFn: () => list('/inventory/adjustments')(params), placeholderData: keepPreviousData })
export const useAdjustment = (uuid) => useQuery({ queryKey: keys.adjustment(uuid), queryFn: () => http.get(`/inventory/adjustments/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useCounts = (params) => useQuery({ queryKey: keys.counts(params), queryFn: () => list('/inventory/counts')(params), placeholderData: keepPreviousData })
export const useCount = (uuid) => useQuery({ queryKey: keys.count(uuid), queryFn: () => http.get(`/inventory/counts/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useTransfers = (params) => useQuery({ queryKey: keys.transfers(params), queryFn: () => list('/inventory/transfers')(params), placeholderData: keepPreviousData })
export const useTransfer = (uuid) => useQuery({ queryKey: keys.transfer(uuid), queryFn: () => http.get(`/inventory/transfers/${uuid}`).then(data), enabled: Boolean(uuid) })

/** Sucursales activas de la empresa (destinos de traslado), aunque el usuario no las opere. */
export const useInventoryBranches = () => useQuery({ queryKey: ['inventory', 'branches'], queryFn: () => http.get('/inventory/branches').then(data), staleTime: 60_000 })

export const searchProducts = (q) => http.get('/products/search', { params: { q, limit: 12 } }).then(data)

export function useInventoryActions() {
  return {
    limits: useApiMutation({ mutationFn: (body) => http.put('/inventory/stocks/limits', body).then(data), invalidate: ALL, success: 'Mínimo y máximo guardados' }),
    createAdjustment: useApiMutation({
      mutationFn: withKey('/inventory/adjustments'),
      invalidate: ALL,
      success: (a) => (a.status === 'pending' ? `Ajuste ${a.number} enviado a aprobación` : `Ajuste ${a.number} aplicado`),
    }),
    approveAdjustment: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/inventory/adjustments/${uuid}/approve`)(rest), invalidate: ALL, success: (a) => `Ajuste ${a.number} aprobado y aplicado` }),
    rejectAdjustment: useApiMutation({ mutationFn: ({ uuid, reason }) => http.post(`/inventory/adjustments/${uuid}/reject`, { reason }).then(data), invalidate: ALL, success: (a) => `Ajuste ${a.number} rechazado` }),
    createCount: useApiMutation({ mutationFn: (body) => http.post('/inventory/counts', body).then(data), invalidate: ALL, success: (c) => `Toma ${c.number} iniciada · ${c.progress.total} referencias congeladas` }),
    recordCount: useApiMutation({ mutationFn: ({ uuid, lines }) => http.put(`/inventory/counts/${uuid}/lines`, { lines }).then(data), invalidate: [keys.all] }),
    closeCount: useApiMutation({ mutationFn: ({ uuid }) => http.post(`/inventory/counts/${uuid}/close`).then(data), invalidate: ALL, success: (c) => `Conteo de ${c.number} terminado: listo para revisar` }),
    approveCount: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/inventory/counts/${uuid}/approve`)(rest), invalidate: ALL, success: (c) => `Toma ${c.number} aprobada · existencias ajustadas` }),
    cancelCount: useApiMutation({ mutationFn: ({ uuid, reason }) => http.post(`/inventory/counts/${uuid}/cancel`, { reason }).then(data), invalidate: ALL, success: (c) => `Toma ${c.number} anulada` }),
    createTransfer: useApiMutation({ mutationFn: (body) => http.post('/inventory/transfers', body).then(data), invalidate: ALL }),
    sendTransfer: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/inventory/transfers/${uuid}/send`)(rest), invalidate: ALL, success: (t) => `Traslado ${t.number} enviado a ${t.to.name}` }),
    receiveTransfer: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/inventory/transfers/${uuid}/receive`)(rest), invalidate: ALL, success: (t) => `Traslado ${t.number} recibido` }),
    cancelTransfer: useApiMutation({ mutationFn: ({ uuid, reason }) => http.post(`/inventory/transfers/${uuid}/cancel`, { reason }).then(data), invalidate: ALL, success: (t) => `Traslado ${t.number} anulado` }),
  }
}
