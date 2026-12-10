// Cartera (F12): cuentas por cobrar, estado de cuenta y abonos de clientes.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
// Un abono cambia la cartera, la caja del turno y el saldo del cliente
const ALL = [['receivables'], ['customers'], ['cash'], ['sales']]

export const useReceivables = ({ enabled = true } = {}) => useQuery({ queryKey: ['receivables', 'summary'], queryFn: () => http.get('/receivables').then(data), enabled })
export const useCustomerStatement = (uuid) => useQuery({ queryKey: ['receivables', 'statement', uuid], queryFn: () => http.get(`/receivables/customers/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useCustomerPayments = (params) => useQuery({ queryKey: ['receivables', 'payments', params], queryFn: () => http.get('/receivables/payments', { params }).then((r) => r.data), placeholderData: keepPreviousData })
export const useCustomerPayment = (uuid) => useQuery({ queryKey: ['receivables', 'payment', uuid], queryFn: () => http.get(`/receivables/payments/${uuid}`).then(data), enabled: Boolean(uuid) })
/** Medios permitidos para abonos y el turno de caja abierto de quien recibe. */
export const useCollectCatalog = ({ enabled = true } = {}) => useQuery({ queryKey: ['receivables', 'catalog'], queryFn: () => http.get('/receivables/catalog').then(data), enabled, staleTime: 30_000 })

export function useReceivableActions() {
  return {
    pay: useApiMutation({ mutationFn: withKey('/receivables/payments'), invalidate: ALL, success: (p) => `Abono ${p.number} registrado` }),
    voidPayment: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/receivables/payments/${uuid}/void`)(rest), invalidate: ALL, success: (p) => `Abono ${p.number} anulado` }),
  }
}
