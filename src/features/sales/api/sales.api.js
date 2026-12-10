// Ventas (F11): historial, resumen, detalle y anulación.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data
export const useSales = (params, { enabled = true } = {}) => useQuery({ queryKey: ['sales', 'list', params], queryFn: () => http.get('/sales', { params }).then((r) => r.data), placeholderData: keepPreviousData, enabled })
export const useSalesSummary = (params) => useQuery({ queryKey: ['sales', 'summary', params], queryFn: () => http.get('/sales/summary', { params }).then(data) })
export const useSale = (uuid) => useQuery({ queryKey: ['sales', 'one', uuid], queryFn: () => http.get(`/sales/${uuid}`).then(data), enabled: Boolean(uuid) })

export const useVoidSale = () =>
  useApiMutation({
    mutationFn: ({ uuid, idempotencyKey, ...body }) => http.post(`/sales/${uuid}/void`, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data),
    invalidate: [['sales'], ['cash'], ['customers']],
    success: (s) => `Venta ${s.number} anulada`,
  })
