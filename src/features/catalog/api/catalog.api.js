// Catálogo (F5): categorías, marcas, unidades, listas de precios y productos.
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

export const keys = {
  categories: ['catalog', 'categories'],
  brands: ['catalog', 'brands'],
  units: ['catalog', 'units'],
  priceLists: ['catalog', 'price-lists'],
  products: ['catalog', 'products'],
  product: (uuid) => ['catalog', 'product', uuid],
  stock: (uuid) => ['catalog', 'product', uuid, 'stock'],
  taxes: ['settings', 'taxes'],
}

const data = (r) => r.data.data
const all = (path) => () => http.get(path).then(data)

export const useCategories = () => useQuery({ queryKey: keys.categories, queryFn: all('/categories') })
export const useBrands = () => useQuery({ queryKey: keys.brands, queryFn: all('/brands') })
export const useUnits = () => useQuery({ queryKey: keys.units, queryFn: all('/units') })
export const usePriceLists = () => useQuery({ queryKey: keys.priceLists, queryFn: all('/price-lists') })
// Los impuestos se configuran en F3; aquí solo se listan para elegir el del producto.
export const useTaxes = () => useQuery({ queryKey: keys.taxes, queryFn: () => http.get('/taxes', { params: { pageSize: 100 } }).then(data) })

/** Productos paginados en el servidor; mientras llega la página nueva se conserva la anterior (sin parpadeo). */
export const useProducts = (params) =>
  useQuery({
    queryKey: [...keys.products, params],
    queryFn: () => http.get('/products', { params }).then((r) => r.data),
    placeholderData: keepPreviousData,
  })

export const useProduct = (uuid) => useQuery({ queryKey: keys.product(uuid), queryFn: () => http.get(`/products/${uuid}`).then(data), enabled: Boolean(uuid) })

const post = (path) => (body) => http.post(path, body).then(data)
const patch = (path) => ({ uuid, ...body }) => http.patch(`${path}/${uuid}`, body).then(data)

export const useSaveCategory = () => {
  const common = { invalidate: [keys.categories, keys.products] }
  return {
    create: useApiMutation({ ...common, mutationFn: post('/categories'), success: (c) => `«${c.name}» se creó` }),
    update: useApiMutation({ ...common, mutationFn: patch('/categories'), success: (c) => `«${c.name}» se actualizó` }),
    remove: useApiMutation({ ...common, mutationFn: ({ uuid }) => http.delete(`/categories/${uuid}`), success: 'Categoría eliminada' }),
  }
}

/** Marcas, unidades y listas de precios comparten forma. */
export const useSaveSimple = (path, key, noun) => ({
  create: useApiMutation({ mutationFn: post(path), invalidate: [key], success: (x) => `${noun} «${x.name}» creada` }),
  update: useApiMutation({ mutationFn: patch(path), invalidate: [key, keys.products], success: (x) => `«${x.name}» se actualizó` }),
})

export function useSaveProduct() {
  const qc = useQueryClient()
  const after = (p) => qc.setQueryData(keys.product(p.uuid), p)
  return {
    // Con existencias iniciales la operación mueve inventario: viaja con Idempotency-Key (una por intención).
    create: useApiMutation({
      mutationFn: ({ idempotencyKey, ...body }) => http.post('/products', body, idempotencyKey ? { headers: { 'Idempotency-Key': idempotencyKey } } : undefined).then(data),
      invalidate: [keys.products, keys.categories],
      success: (p) => `«${p.name}» se creó · ${p.sku}${p.initialLoads?.length ? ' con sus existencias' : ''}`,
      onSuccess: after,
    }),
    update: useApiMutation({ mutationFn: patch('/products'), invalidate: [keys.products, keys.categories], success: (p) => `«${p.name}» se guardó`, onSuccess: after }),
    remove: useApiMutation({ mutationFn: ({ uuid }) => http.delete(`/products/${uuid}`), invalidate: [keys.products, keys.categories], success: 'Producto eliminado' }),
    variants: useApiMutation({ mutationFn: post('/products/variants'), invalidate: [keys.products, keys.categories], success: (r) => `${r.products.length} variantes creadas` }),
  }
}

/** Reserva un EAN-13 interno (el número no se reutiliza aunque no se guarde el producto). */
export const useGenerateBarcode = () => useMutation({ mutationFn: () => http.post('/products/barcodes/generate').then(data) })

export function useProductImage(uuid) {
  const qc = useQueryClient()
  const refresh = () => Promise.all([qc.invalidateQueries({ queryKey: keys.product(uuid) }), qc.invalidateQueries({ queryKey: keys.products })])
  return {
    upload: useApiMutation({
      mutationFn: (file) => {
        const form = new FormData()
        form.append('image', file)
        return http.put(`/products/${uuid}/image`, form).then(data)
      },
      success: 'Imagen actualizada',
      onSuccess: refresh,
    }),
    remove: useApiMutation({ mutationFn: () => http.delete(`/products/${uuid}/image`), success: 'Imagen quitada', onSuccess: refresh }),
  }
}

/** Existencias del producto por sucursal (base de inventario). */
export const useProductStock = (uuid, { enabled = true } = {}) =>
  useQuery({ queryKey: keys.stock(uuid), queryFn: () => http.get(`/products/${uuid}/stock`).then(data), enabled: Boolean(uuid) && enabled })

/** Carga inicial de existencias de un producto ya creado (una vez por sucursal). */
export function useInitialLoad(uuid) {
  return useApiMutation({
    mutationFn: ({ idempotencyKey, ...body }) => http.post('/inventory/initial-loads', body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data),
    invalidate: [keys.stock(uuid), keys.products],
    success: (r) => `Existencias registradas · ${r.number}`,
  })
}
