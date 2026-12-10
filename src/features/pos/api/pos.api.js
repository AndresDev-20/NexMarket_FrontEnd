// POS (F11): catálogo de venta, búsqueda, vista previa, venta y ventas en espera.
import { useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'

const data = (r) => r.data.data

export const usePosCatalog = () => useQuery({ queryKey: ['pos', 'catalog'], queryFn: () => http.get('/sales/catalog').then(data), staleTime: 30_000 })
// branchId: existencias de la sucursal del turno (no la suma de todas las del usuario)
export const searchProducts = (q, branchId) => http.get('/products/search', { params: { q, limit: 12, branchId } }).then(data)
export const searchCustomers = (q) => http.get('/customers/search', { params: { q } }).then(data)
export const getProduct = (uuid) => http.get(`/products/${uuid}`).then(data)
export const previewSale = (body) => http.post('/sales/preview', body).then(data)
export const createSale = ({ idempotencyKey, ...body }) => http.post('/sales', body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)
export const useHeldSales = (enabled) => useQuery({ queryKey: ['pos', 'held'], queryFn: () => http.get('/sales/held').then((r) => r.data.data), enabled })

export function useHeldActions() {
  return {
    hold: useApiMutation({ mutationFn: (body) => http.post('/sales/held', body).then(data), invalidate: [['pos', 'held']], success: 'Venta en espera' }),
    remove: useApiMutation({ mutationFn: ({ uuid }) => http.delete(`/sales/held/${uuid}`), invalidate: [['pos', 'held']] }),
  }
}

/** Línea del carrito → línea de la API. */
export const toApiLine = (l) => ({
  productId: l.product.uuid,
  unitId: l.unitId,
  quantity: String(l.quantity),
  ...(l.unitPrice !== undefined && l.unitPrice !== null && l.unitPrice !== '' && { unitPrice: String(l.unitPrice) }),
  ...(Number(l.discountPct) > 0 && { discountPct: String(l.discountPct) }),
})
