// Compras, cuentas por pagar y contabilidad (F8).
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { http } from '../../../lib/http'
import { useApiMutation } from '../../../lib/mutations'
import { useSuppliers } from '../../suppliers/api/suppliers.api'

export const keys = {
  all: ['purchases'],
  orders: (p) => ['purchases', 'orders', p],
  order: (uuid) => ['purchases', 'order', uuid],
  receipts: (p) => ['purchases', 'receipts', p],
  receipt: (uuid) => ['purchases', 'receipt', uuid],
  payables: ['purchases', 'payables'],
  statement: (uuid) => ['purchases', 'statement', uuid],
  payments: (p) => ['purchases', 'payments', p],
  payment: (uuid) => ['purchases', 'payment', uuid],
}
// Comprar o pagar cambia inventario, costos, proveedores y cuentas por pagar
const ALL = [keys.all, ['inventory'], ['catalog', 'products'], ['catalog', 'product'], ['suppliers']]

const data = (r) => r.data.data
const page = (path) => (params) => http.get(path, { params }).then((r) => r.data)
const withKey = (path) => ({ idempotencyKey, ...body }) => http.post(path, body, { headers: { 'Idempotency-Key': idempotencyKey } }).then(data)

export const useOrders = (params, { enabled = true } = {}) => useQuery({ queryKey: keys.orders(params), queryFn: () => page('/purchases/orders')(params), placeholderData: keepPreviousData, enabled })
export const useOrder = (uuid) => useQuery({ queryKey: keys.order(uuid), queryFn: () => http.get(`/purchases/orders/${uuid}`).then(data), enabled: Boolean(uuid) })
export const useReceipts = (params, { enabled = true } = {}) => useQuery({ queryKey: keys.receipts(params), queryFn: () => page('/purchases/receipts')(params), placeholderData: keepPreviousData, enabled })
export const useReceipt = (uuid) => useQuery({ queryKey: keys.receipt(uuid), queryFn: () => http.get(`/purchases/receipts/${uuid}`).then(data), enabled: Boolean(uuid) })
export const usePayables = ({ enabled = true } = {}) => useQuery({ queryKey: keys.payables, queryFn: () => http.get('/payables').then(data), enabled })
export const useStatement = (uuid, { enabled = true } = {}) => useQuery({ queryKey: keys.statement(uuid), queryFn: () => http.get(`/payables/suppliers/${uuid}`).then(data), enabled: Boolean(uuid) && enabled })
export const usePayments = (params) => useQuery({ queryKey: keys.payments(params), queryFn: () => page('/payables/payments')(params), placeholderData: keepPreviousData })
export const usePayment = (uuid) => useQuery({ queryKey: keys.payment(uuid), queryFn: () => http.get(`/payables/payments/${uuid}`).then(data), enabled: Boolean(uuid) })
/** Medios con los que se le puede pagar a un proveedor en F8 (sin efectivo de caja ni cartera). */
export const usePayMethods = () =>
  useQuery({
    queryKey: ['purchases', 'pay-methods'],
    queryFn: () => http.get('/payment-methods', { params: { pageSize: 100 } }).then((r) => r.data.data.filter((m) => m.isActive && !m.affectsCashDrawer && !['credit', 'customer_credit', 'financing'].includes(m.kind))),
    staleTime: 60_000,
  })

/** Proveedores activos para elegir en una compra. */
export function useActiveSuppliers() {
  const q = useSuppliers({ status: 'active', pageSize: 100, sort: 'name' })
  return q.data?.data ?? []
}

/** Vista previa del backend: costo anterior vs. nuevo, promedio y márgenes con la misma cuenta de la recepción. */
export const useReceiptPreview = (body, { enabled = true } = {}) =>
  useQuery({ queryKey: ['purchases', 'preview', body], queryFn: () => http.post('/purchases/receipts/preview', body).then(data), enabled, staleTime: 30_000 })

/**
 * Actualiza precios de venta después de recibir: se lee la ficha fresca (versión y todos sus precios) y se
 * reemplazan solo los elegidos. Cada producto es un PATCH propio, auditado como cambio de precio.
 */
export async function applyPriceUpdates(updates) {
  const byProduct = new Map()
  for (const u of updates) byProduct.set(u.productId, [...(byProduct.get(u.productId) ?? []), u])
  const failed = []
  for (const [productId, list] of byProduct) {
    try {
      const p = await getProduct(productId)
      const prices = p.prices.map((x) => {
        const u = list.find((y) => y.priceListId === x.priceList.uuid && (y.unitId ?? null) === (x.unitId ?? null))
        return { priceListId: x.priceList.uuid, unitId: x.unitId, price: u ? u.price : x.price }
      })
      await http.patch(`/products/${productId}`, { version: p.version, prices })
    } catch {
      failed.push(list[0].name)
    }
  }
  return failed
}

export const getProduct = (uuid) => http.get(`/products/${uuid}`).then(data)
export const openAttachment = async (uuid) => {
  const res = await http.get(`/purchases/receipts/${uuid}/attachment`, { responseType: 'blob' })
  window.open(URL.createObjectURL(res.data), '_blank', 'noopener')
}

export function usePurchaseActions() {
  return {
    createOrder: useApiMutation({ mutationFn: (body) => http.post('/purchases/orders', body).then(data), invalidate: ALL, success: (o) => `Orden ${o.number} ${o.status === 'approved' ? 'creada y aprobada' : 'guardada como borrador'}` }),
    approveOrder: useApiMutation({ mutationFn: ({ uuid }) => http.post(`/purchases/orders/${uuid}/approve`).then(data), invalidate: ALL, success: (o) => `Orden ${o.number} aprobada` }),
    closeOrder: useApiMutation({ mutationFn: ({ uuid }) => http.post(`/purchases/orders/${uuid}/close`).then(data), invalidate: ALL, success: (o) => `Orden ${o.number} cerrada` }),
    voidOrder: useApiMutation({ mutationFn: ({ uuid, reason }) => http.post(`/purchases/orders/${uuid}/void`, { reason }).then(data), invalidate: ALL, success: (o) => `Orden ${o.number} anulada` }),
    receive: useApiMutation({ mutationFn: withKey('/purchases/receipts'), invalidate: ALL, success: (r) => `Recepción ${r.number} confirmada · inventario actualizado` }),
    voidReceipt: useApiMutation({ mutationFn: ({ uuid, ...rest }) => withKey(`/purchases/receipts/${uuid}/void`)(rest), invalidate: ALL, success: (r) => `Recepción ${r.number} anulada` }),
    attach: useApiMutation({
      mutationFn: ({ uuid, file }) => {
        const form = new FormData()
        form.append('file', file)
        return http.put(`/purchases/receipts/${uuid}/attachment`, form).then(data)
      },
      invalidate: [keys.all],
      success: 'Factura adjuntada',
    }),
    pay: useApiMutation({ mutationFn: withKey('/payables/payments'), invalidate: ALL, success: (p) => `Pago ${p.number} registrado` }),
  }
}
