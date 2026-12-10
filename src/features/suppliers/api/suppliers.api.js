// Proveedores (F6) y productos que suministran.
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const keys = {
  suppliers: ['suppliers', 'list'],
  supplier: (uuid) => ['suppliers', 'one', uuid],
  links: (by, uuid) => ['suppliers', 'links', by, uuid],
  linksAll: ['suppliers', 'links'],
}

const data = (r) => r.data.data

export const useSuppliers = (params, { enabled = true } = {}) =>
  useQuery({ queryKey: [...keys.suppliers, params], queryFn: () => http.get('/suppliers', { params }).then((r) => r.data), placeholderData: keepPreviousData, enabled })

export const useSupplier = (uuid) => useQuery({ queryKey: keys.supplier(uuid), queryFn: () => http.get(`/suppliers/${uuid}`).then(data), enabled: Boolean(uuid) })

/** Enlaces producto–proveedor vistos desde el proveedor (by = 'supplier') o desde el producto (by = 'product'). */
export const useProductSuppliers = (by, uuid, { enabled = true } = {}) =>
  useQuery({
    queryKey: keys.links(by, uuid),
    queryFn: () => http.get('/product-suppliers', { params: by === 'supplier' ? { supplierId: uuid } : { productId: uuid } }).then(data),
    enabled: Boolean(uuid) && enabled,
  })

export const searchSuppliers = (q) => http.get('/suppliers/search', { params: { q } }).then(data)
export const searchProducts = (q) => http.get('/products/search', { params: { q } }).then(data)

export function useSaveSupplier() {
  const common = { invalidate: [keys.suppliers] }
  return {
    create: useApiMutation({ ...common, mutationFn: (body) => http.post('/suppliers', body).then(data), success: (s) => `«${s.displayName}» se creó` }),
    update: useApiMutation({ ...common, mutationFn: ({ uuid, ...body }) => http.patch(`/suppliers/${uuid}`, body).then(data), success: (s) => `«${s.displayName}» se guardó` }),
    remove: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.delete(`/suppliers/${uuid}`), success: 'Proveedor eliminado' }),
  }
}

export function useSaveLink() {
  const common = { invalidate: [keys.linksAll, keys.suppliers] }
  return {
    upsert: useApiMutation({ ...common, mutationFn: (body) => http.put('/product-suppliers', body).then(data) }),
    remove: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.delete(`/product-suppliers/${uuid}`), success: 'Enlace quitado' }),
  }
}
