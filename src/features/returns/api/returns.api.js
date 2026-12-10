// Devoluciones y garantías (F14): lo devolvible de una venta, registrar, anular, historial y garantías con proveedor.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
// Una devolución mueve ventas, caja, inventario, cartera, saldo a favor y proveedores
const ALL = [['returns'], ['sales'], ['cash'], ['customers'], ['receivables'], ['inventory'], ['payables']]

export const useReturns = (params) => useQuery({ queryKey: ['returns', 'list', params], queryFn: () => http.get('/returns', { params }).then((r) => r.data), placeholderData: keepPreviousData })
export const useReturn = (uuid) => useQuery({ queryKey: ['returns', 'one', uuid], queryFn: () => http.get(`/returns/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useReturnsSummary = () => useQuery({ queryKey: ['returns', 'summary'], queryFn: () => http.get('/returns/summary').then(data) })
/** Lo que queda por devolver de una venta, ventana, deuda pendiente y turno propio. */
export const useReturnable = (saleUuid) => useQuery({ queryKey: ['returns', 'sale', saleUuid], queryFn: () => http.get(`/returns/sales/${saleUuid}`).then(data), enabled: Boolean(saleUuid), staleTime: 0 })
export const useWarranties = (params) => useQuery({ queryKey: ['returns', 'warranties', params], queryFn: () => http.get('/warranties', { params }).then((r) => r.data), placeholderData: keepPreviousData })

export function useReturnActions() {
  return {
    create: useApiMutation({ mutationFn: withKey('/returns'), invalidate: ALL, success: (r) => `Devolución ${r.number} registrada` }),
    voidReturn: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/returns/${uuid}/void`)(rest), invalidate: ALL, success: (r) => `Devolución ${r.number} anulada` }),
    send: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/warranties/${uuid}/send`)(rest), invalidate: ALL, success: 'Garantía enviada al proveedor' }),
    resolve: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/warranties/${uuid}/resolve`)(rest), invalidate: ALL, success: 'Garantía resuelta' }),
  }
}
