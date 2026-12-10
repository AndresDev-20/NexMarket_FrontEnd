// Usuarios, roles, permisos y autorizaciones de supervisor (F4).
import { useMutation, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'

export const keys = {
  permissions: ['access', 'permissions'],
  roles: ['access', 'roles'],
  users: ['access', 'users'],
}

const data = (r) => r.data.data

export const usePermissionCatalog = () => useQuery({ queryKey: keys.permissions, queryFn: () => http.get('/permissions').then(data), staleTime: Infinity })
export const useRoles = ({ enabled = true } = {}) => useQuery({ queryKey: keys.roles, queryFn: () => http.get('/roles').then(data), enabled })
// Una empresa del MVP tiene pocas decenas de usuarios: se trae la lista completa (máx. 100) y la tabla filtra.
export const useUsers = ({ enabled = true } = {}) => useQuery({ queryKey: keys.users, queryFn: () => http.get('/users', { params: { pageSize: 100 } }).then(data), enabled })

export function useSaveRole() {
  const { reload } = useAuth()
  // Cambiar un rol puede cambiar los permisos de quien está trabajando: se recarga la sesión.
  const common = { invalidate: [keys.roles, keys.users], onSuccess: () => reload() }
  return {
    create: useApiMutation({ ...common, mutationFn: (body) => http.post('/roles', body).then(data), success: (r) => `Rol «${r.name}» creado` }),
    update: useApiMutation({ ...common, mutationFn: ({ uuid, ...body }) => http.patch(`/roles/${uuid}`, body).then(data), success: (r) => `Rol «${r.name}» guardado` }),
    remove: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.delete(`/roles/${uuid}`), success: 'Rol eliminado' }),
  }
}

export function useSaveUser() {
  const common = { invalidate: [keys.users, keys.roles] }
  return {
    create: useApiMutation({ ...common, mutationFn: (body) => http.post('/users', body).then(data) }),
    update: useApiMutation({ ...common, mutationFn: ({ uuid, ...body }) => http.patch(`/users/${uuid}`, body).then(data), success: (u) => `«${u.fullName}» se actualizó` }),
    resetPassword: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.post(`/users/${uuid}/reset-password`).then(data) }),
    resetPin: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.post(`/users/${uuid}/reset-pin`), success: 'PIN restablecido. El usuario debe crear uno nuevo.' }),
  }
}

/** Autorización de supervisor: los errores se muestran dentro del diálogo, no como toast. */
export const useGrantAuthorization = () => useMutation({ mutationFn: (body) => http.post('/authorizations', body).then(data) })
