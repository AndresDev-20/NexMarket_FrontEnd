// Financieras (ajuste 07/12/2026): ADDI, Sistecrédito… Lo financiado en el POS queda por cobrar a la financiera.
import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
// Un pago de la financiera cambia su saldo, los reportes y la conciliación
const ALL = [['financiers'], ['pos', 'catalog'], ['reports']]

export const useFinanciers = ({ enabled = true } = {}) => useQuery({ queryKey: ['financiers', 'list'], queryFn: () => http.get('/financiers').then(data), enabled })
export const useFinancier = (uuid) => useQuery({ queryKey: ['financiers', 'one', uuid], queryFn: () => http.get(`/financiers/${uuid}`).then(data), enabled: Boolean(uuid) })

export function useFinancierActions() {
  return {
    create: useApiMutation({ mutationFn: (body) => http.post('/financiers', body).then(data), invalidate: ALL, success: (f) => `Financiera ${f.name} creada` }),
    update: useApiMutation({ mutationFn: ({ uuid, ...body }) => http.patch(`/financiers/${uuid}`, body).then(data), invalidate: ALL, success: (f) => `${f.name} actualizada` }),
    pay: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/financiers/${uuid}/payments`)(rest), invalidate: ALL, success: (p) => `Pago ${p.number} registrado` }),
    voidPayment: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/financiers/payments/${uuid}/void`)(rest), invalidate: ALL, success: (p) => `Pago ${p.number} anulado` }),
  }
}
