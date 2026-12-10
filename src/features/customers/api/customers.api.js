// Clientes (F9).
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const keys = {
  all: ['customers'],
  list: ['customers', 'list'],
  one: (uuid) => ['customers', 'one', uuid],
  summary: ['customers', 'summary'],
}
const data = (r) => r.data.data

export const useCustomers = (params, { enabled = true } = {}) =>
  useQuery({ queryKey: [...keys.list, params], queryFn: () => http.get('/customers', { params }).then((r) => r.data), placeholderData: keepPreviousData, enabled })
export const useCustomer = (uuid) => useQuery({ queryKey: keys.one(uuid), queryFn: () => http.get(`/customers/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useCustomerSummary = () => useQuery({ queryKey: keys.summary, queryFn: () => http.get('/customers/summary').then(data) })
export const searchCustomers = (q) => http.get('/customers/search', { params: { q } }).then(data)

export function useSaveCustomer() {
  const common = { invalidate: [keys.all] }
  return {
    create: useApiMutation({ ...common, mutationFn: (body) => http.post('/customers', body).then(data), success: (c) => `«${c.displayName}» se creó` }),
    update: useApiMutation({ ...common, mutationFn: ({ uuid, ...body }) => http.patch(`/customers/${uuid}`, body).then(data), success: (c) => `«${c.displayName}» se guardó` }),
    remove: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.delete(`/customers/${uuid}`), success: 'Cliente eliminado' }),
  }
}
