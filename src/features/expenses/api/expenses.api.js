// Gastos (F13): registro desde caja o desde otra cuenta, categorías, soporte adjunto y anulación.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
// Un gasto mueve la caja del turno y la contabilidad
const ALL = [['expenses'], ['cash']]

export const useExpenses = (params) => useQuery({ queryKey: ['expenses', 'list', params], queryFn: () => http.get('/expenses', { params }).then((r) => r.data), placeholderData: keepPreviousData })
export const useExpense = (uuid) => useQuery({ queryKey: ['expenses', 'one', uuid], queryFn: () => http.get(`/expenses/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useExpenseSummary = () => useQuery({ queryKey: ['expenses', 'summary'], queryFn: () => http.get('/expenses/summary').then(data) })
export const useExpenseCategories = ({ all = false } = {}) => useQuery({ queryKey: ['expenses', 'categories', all], queryFn: () => http.get('/expenses/categories', { params: all ? { all: true } : {} }).then(data) })
/** Categorías, medios para pagar desde otra cuenta y turno abierto (con su efectivo) de quien registra. */
export const useExpenseCatalog = ({ enabled = true } = {}) => useQuery({ queryKey: ['expenses', 'catalog'], queryFn: () => http.get('/expenses/catalog').then(data), enabled, staleTime: 15_000 })

export const openExpenseAttachment = async (uuid) => {
  const res = await http.get(`/expenses/${uuid}/attachment`, { responseType: 'blob' })
  window.open(URL.createObjectURL(res.data), '_blank', 'noopener')
}

export function useExpenseActions() {
  return {
    create: useApiMutation({ mutationFn: withKey('/expenses'), invalidate: ALL, success: (e) => `Gasto ${e.number} registrado` }),
    voidExpense: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/expenses/${uuid}/void`)(rest), invalidate: ALL, success: (e) => `Gasto ${e.number} anulado` }),
    attach: useApiMutation({
      mutationFn: ({ uuid, file }) => {
        const form = new FormData()
        form.append('file', file)
        return http.put(`/expenses/${uuid}/attachment`, form).then(data)
      },
      invalidate: [['expenses']],
      success: 'Soporte adjuntado',
    }),
    createCategory: useApiMutation({ mutationFn: (body) => http.post('/expenses/categories', body).then(data), invalidate: [['expenses']], success: (c) => `Categoría ${c.name} creada` }),
    updateCategory: useApiMutation({ mutationFn: ({ uuid, ...body }) => http.patch(`/expenses/categories/${uuid}`, body).then(data), invalidate: [['expenses']], success: (c) => `Categoría ${c.name} actualizada` }),
  }
}
