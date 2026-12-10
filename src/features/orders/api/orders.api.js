// Pedido a caja (ajuste 07/12/2026): el vendedor envía y la caja cobra o rechaza.
import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'

const data = (r) => r.data.data
const idem = (key) => ({ headers: { 'Idempotency-Key': key } })

export const useOrderContext = () => useQuery({ queryKey: ['orders', 'context'], queryFn: () => http.get('/sale-orders/context').then(data), staleTime: 60_000 })
export const previewOrder = (body) => http.post('/sale-orders/preview', body).then(data)
export const sendOrder = ({ idempotencyKey, ...body }) => http.post('/sale-orders', body, idem(idempotencyKey)).then(data)
// El vendedor ve el estado de sus pedidos (cobrado / rechazado) sin recargar
export const useMyOrders = () => useQuery({ queryKey: ['orders', 'mine'], queryFn: () => http.get('/sale-orders/mine').then(data), refetchInterval: 10_000 })

export const usePendingOrders = () => useQuery({ queryKey: ['orders', 'pending'], queryFn: () => http.get('/sale-orders/pending').then(data), refetchInterval: 6_000 })
/** Conteo liviano para el aviso del menú; una sola consulta compartida por el menú y la alerta. */
export const usePendingOrdersCount = (enabled) =>
  useQuery({ queryKey: ['orders', 'pending', 'count'], queryFn: () => http.get('/sale-orders/pending/count').then(data), enabled, refetchInterval: 8_000, refetchIntervalInBackground: true })
export const rejectOrder = ({ uuid, reason, idempotencyKey }) => http.post(`/sale-orders/${uuid}/reject`, { reason }, idem(idempotencyKey)).then(data)
export const chargeOrder = (uuid) => ({ idempotencyKey, ...body }) => http.post(`/sale-orders/${uuid}/charge`, body, idem(idempotencyKey)).then((r) => r.data.data.sale)

export const useSellers = (enabled = true) => useQuery({ queryKey: ['pos', 'sellers'], queryFn: () => http.get('/sales/sellers').then((r) => r.data.data), enabled, staleTime: 60_000 })
