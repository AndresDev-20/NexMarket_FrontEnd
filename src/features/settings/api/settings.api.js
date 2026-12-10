// Datos de configuración de la empresa (F3). Las listas son pequeñas: se traen completas (máx. 100).
import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'

export const keys = {
  company: ['settings', 'company'],
  settings: ['settings', 'policies'],
  branches: ['settings', 'branches'],
  registers: ['settings', 'registers'],
  taxes: ['settings', 'taxes'],
  paymentMethods: ['settings', 'payment-methods'],
  denominations: ['settings', 'denominations'],
  sequences: ['settings', 'sequences'],
  accounts: ['settings', 'accounts'],
}

const one = (r) => r.data.data
const all = (r) => r.data.data

const get = (path) => () => http.get(path).then(one)
const list = (path) => () => http.get(path, { params: { pageSize: 100 } }).then(all)

export const useCompany = ({ enabled = true } = {}) => useQuery({ queryKey: keys.company, queryFn: get('/company'), enabled })
export const usePolicies = () => useQuery({ queryKey: keys.settings, queryFn: get('/company/settings') })
export const useBranches = () => useQuery({ queryKey: keys.branches, queryFn: list('/branches') })
export const useRegisters = () => useQuery({ queryKey: keys.registers, queryFn: list('/cash-registers') })
export const useTaxes = () => useQuery({ queryKey: keys.taxes, queryFn: list('/taxes') })
export const usePaymentMethods = () => useQuery({ queryKey: keys.paymentMethods, queryFn: list('/payment-methods') })
export const useDenominations = () => useQuery({ queryKey: keys.denominations, queryFn: list('/cash-denominations') })
export const useSequences = () => useQuery({ queryKey: keys.sequences, queryFn: list('/document-sequences') })
export const useAccounts = () => useQuery({ queryKey: keys.accounts, queryFn: list('/accounts') })

const post = (path) => (body) => http.post(path, body).then(one)
const patch = (path) => ({ uuid, ...body }) => http.patch(uuid ? `${path}/${uuid}` : path, body).then(one)

export function useUpdateCompany() {
  const { reload } = useAuth()
  // El nombre de la empresa también aparece en la barra superior y el menú: se recarga la sesión.
  return useApiMutation({ mutationFn: patch('/company'), invalidate: [keys.company], success: 'Datos de la empresa guardados', onSuccess: () => reload() })
}
export const useUpdatePolicies = () => useApiMutation({ mutationFn: patch('/company/settings'), invalidate: [keys.settings], success: 'Políticas guardadas' })

export function useSaveBranch() {
  const { reload } = useAuth()
  // El selector de sucursal de la barra superior sale de la sesión: se recarga al cambiar sucursales.
  const common = { invalidate: [keys.branches, keys.company, keys.sequences, keys.registers], onSuccess: () => reload() }
  return {
    create: useApiMutation({ ...common, mutationFn: post('/branches'), success: (b) => `«${b.name}» se creó` }),
    update: useApiMutation({ ...common, mutationFn: patch('/branches'), success: (b) => `«${b.name}» se actualizó` }),
  }
}

export const useSaveRegister = () => ({
  create: useApiMutation({ mutationFn: post('/cash-registers'), invalidate: [keys.registers, keys.branches, keys.company], success: (r) => `«${r.name}» se creó` }),
  update: useApiMutation({ mutationFn: patch('/cash-registers'), invalidate: [keys.registers, keys.branches, keys.company], success: (r) => `«${r.name}» se actualizó` }),
})

export const useSaveTax = () => ({
  create: useApiMutation({ mutationFn: post('/taxes'), invalidate: [keys.taxes], success: (t) => `«${t.name}» se creó` }),
  update: useApiMutation({ mutationFn: patch('/taxes'), invalidate: [keys.taxes], success: (t) => `«${t.name}» se actualizó` }),
})

export const useSavePaymentMethod = () => ({
  create: useApiMutation({ mutationFn: post('/payment-methods'), invalidate: [keys.paymentMethods], success: (m) => `«${m.name}» se creó` }),
  update: useApiMutation({ mutationFn: patch('/payment-methods'), invalidate: [keys.paymentMethods], success: (m) => `«${m.name}» se actualizó` }),
})

export const useSaveDenomination = () => ({
  create: useApiMutation({ mutationFn: post('/cash-denominations'), invalidate: [keys.denominations], success: 'Denominación agregada' }),
  update: useApiMutation({ mutationFn: patch('/cash-denominations'), invalidate: [keys.denominations] }),
})

export const useUpdateSequence = () =>
  useApiMutation({ mutationFn: patch('/document-sequences'), invalidate: [keys.sequences], success: (s) => `Numeración de ${s.label.toLowerCase()} actualizada` })
