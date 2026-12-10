// Cajas (F10): tablero, turnos, movimientos, arqueos, cierres y ajustes.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const keys = {
  all: ['cash'],
  catalog: ['cash', 'catalog'],
  board: (b) => ['cash', 'board', b],
  sessions: (p) => ['cash', 'sessions', p],
  session: (uuid) => ['cash', 'session', uuid],
  adjustments: (s) => ['cash', 'adjustments', s],
}
const data = (r) => r.data.data
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)

export const useCashCatalog = () => useQuery({ queryKey: keys.catalog, queryFn: () => http.get('/cash/catalog').then(data), staleTime: 5 * 60_000 })
export const useCashBoard = (branchId) => useQuery({ queryKey: keys.board(branchId), queryFn: () => http.get('/cash/registers', { params: branchId && branchId !== 'all' ? { branchId } : {} }).then(data), refetchInterval: 60_000 })
export const useCashSessions = (params) => useQuery({ queryKey: keys.sessions(params), queryFn: () => http.get('/cash/sessions', { params }).then((r) => r.data), placeholderData: keepPreviousData })
export const useCashSession = (uuid) => useQuery({ queryKey: keys.session(uuid), queryFn: () => http.get(`/cash/sessions/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useCashAdjustments = (status, { enabled = true } = {}) => useQuery({ queryKey: keys.adjustments(status), queryFn: () => http.get('/cash/adjustments', { params: status ? { status } : {} }).then((r) => r.data.data), enabled })

/** Conteo { uuidDenominación: cantidad } → líneas para la API. */
export const toLines = (counts) => Object.entries(counts).filter(([, q]) => Number(q) > 0).map(([denominationId, q]) => ({ denominationId, quantity: Number(q) }))

export function useCashActions() {
  // El POS también depende del turno (catálogo del punto de venta)
  const inv = { invalidate: [keys.all, ['pos', 'catalog']] }
  return {
    open: useApiMutation({ ...inv, mutationFn: withKey('/cash/sessions'), success: (s) => `Turno ${s.number} abierto` }),
    // Caja automática: abre con la base fija (o reabre fuera de horario si la caja lo permite)
    start: useApiMutation({ ...inv, mutationFn: withKey('/cash/sessions/start'), success: (s) => (s.openMode === 'reopen' ? `Caja reabierta · turno ${s.number}` : `Caja abierta · turno ${s.number}`) }),
    movement: useApiMutation({ ...inv, mutationFn: ({ uuid, ...rest }) => withKey(`/cash/sessions/${uuid}/movements`)(rest), success: 'Movimiento registrado' }),
    count: useApiMutation({ ...inv, mutationFn: ({ uuid, ...body }) => http.post(`/cash/sessions/${uuid}/counts`, body).then(data), success: 'Arqueo guardado' }),
    close: useApiMutation({ ...inv, mutationFn: ({ uuid, ...rest }) => withKey(`/cash/sessions/${uuid}/close`)(rest), success: (s) => `Turno ${s.number} cerrado` }),
    adjust: useApiMutation({ ...inv, mutationFn: ({ uuid, ...body }) => http.post(`/cash/sessions/${uuid}/adjustments`, body).then(data), success: 'Ajuste enviado para aprobación' }),
    decide: useApiMutation({ ...inv, mutationFn: ({ uuid, ...rest }) => withKey(`/cash/adjustments/${uuid}/decide`)(rest), success: 'Decisión registrada' }),
  }
}
