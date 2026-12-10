// Contabilidad PUC (08/12/2026): plan de cuentas, libros, estados financieros, notas de contabilidad y cierres.
// Todo sale de los asientos del servidor; aquí no se calcula nada contable.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { monthName } from '../labels'

const data = (r) => r.data.data
const clean = (p) => Object.fromEntries(Object.entries(p ?? {}).filter(([, v]) => v !== undefined && v !== null && v !== ''))
const useAccQuery = (key, path, params, opts = {}) =>
  useQuery({ queryKey: ['accounting', key, clean(params)], queryFn: () => http.get(path, { params: clean(params) }).then(opts.raw ? (r) => r.data : data), placeholderData: keepPreviousData, staleTime: 30_000, ...opts.query })

export const useChart = (params) => useAccQuery('chart', '/accounting/chart', params)
export const useTrialBalance = (params) => useAccQuery('trial', '/accounting/books/trial-balance', params)
export const useLedger = (params) => useAccQuery('ledger', '/accounting/books/ledger', params)
export const useJournal = (params) => useAccQuery('journal', '/accounting/books/journal', params, { raw: true })
export const useAuxiliary = (params, enabled = true) => useAccQuery('auxiliary', '/accounting/books/auxiliary', params, { raw: true, query: { enabled } })
export const useBalanceSheet = (params) => useAccQuery('balance', '/accounting/statements/balance-sheet', params)
export const useIncomeStatement = (params) => useAccQuery('income', '/accounting/statements/income-statement', params)
export const useNotes = (params) => useAccQuery('notes', '/accounting/notes', params, { raw: true })
export const useNote = (uuid) => useQuery({ queryKey: ['accounting', 'note', uuid], queryFn: () => http.get(`/accounting/notes/${uuid}`).then(data), enabled: Boolean(uuid) })
export const usePeriods = () => useQuery({ queryKey: ['accounting', 'periods'], queryFn: () => http.get('/accounting/periods').then((r) => r.data) })

/** Terceros para las notas: clientes, proveedores y financieras (los primeros 100 de cada uno, buscables). */
export const useThirdParties = (enabled) =>
  useQuery({
    queryKey: ['accounting', 'third-parties'],
    enabled,
    staleTime: 60_000,
    queryFn: async () => {
      const safe = (p) => p.catch(() => ({ data: { data: [] } }))
      const [c, s, f] = await Promise.all([
        safe(http.get('/customers', { params: { pageSize: 100 } })),
        safe(http.get('/suppliers', { params: { pageSize: 100 } })),
        safe(http.get('/financiers')),
      ])
      const fin = f.data.data?.items ?? f.data.data ?? []
      return [
        ...c.data.data.filter((x) => !x.isDefault).map((x) => ({ type: 'customer', uuid: x.uuid, name: x.displayName, doc: x.idFormatted ?? x.idNumber })),
        ...s.data.data.map((x) => ({ type: 'supplier', uuid: x.uuid, name: x.displayName, doc: x.idFormatted ?? x.idNumber })),
        ...fin.map((x) => ({ type: 'financier', uuid: x.uuid, name: x.name, doc: x.nit })),
      ]
    },
  })

const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
const ALL = [['accounting'], ['reports']]

export function useAccountingActions() {
  return {
    createNote: useApiMutation({ mutationFn: withKey('/accounting/notes'), invalidate: ALL, success: (n) => `Nota ${n.number} registrada` }),
    voidNote: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/accounting/notes/${uuid}/void`)(rest), invalidate: ALL, success: (n) => `Nota ${n.number} anulada` }),
    createAccount: useApiMutation({ mutationFn: (body) => http.post('/accounting/accounts', body).then(data), invalidate: [['accounting'], ['settings']], success: (a) => `Cuenta ${a.code} creada` }),
    updateAccount: useApiMutation({ mutationFn: ({ uuid, ...body }) => http.patch(`/accounting/accounts/${uuid}`, body).then(data), invalidate: [['accounting'], ['settings']], success: (a) => `Cuenta ${a.code} actualizada` }),
    closePeriod: useApiMutation({ mutationFn: ({ period, ...body }) => http.post(`/accounting/periods/${period}/close`, body).then(data), invalidate: ALL, success: (p) => `${monthName(p.period)} cerrado` }),
    reopenPeriod: useApiMutation({ mutationFn: ({ period, ...body }) => http.post(`/accounting/periods/${period}/reopen`, body).then(data), invalidate: ALL, success: (p) => `${monthName(p.period)} reabierto` }),
  }
}

/** Descarga un libro o estado en Excel o PDF con el mismo filtro de la pantalla. */
export async function downloadBook(kind, params, format) {
  const res = await http.get(`/accounting/export/${kind}`, { params: clean({ ...params, format }), responseType: 'blob', timeout: 120000 })
  const name = /filename="([^"]+)"/.exec(res.headers['content-disposition'] ?? '')?.[1] ?? `nexmarket-${kind}.${format}`
  const url = URL.createObjectURL(res.data)
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}
