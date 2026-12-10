import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from '../../design-system'
import { usePendingOrdersCount } from '../../features/orders/api/orders.api'
import { chime } from '../../features/orders/orderUtils'

/**
 * Aviso en la caja (Pedido a caja, 07/12/2026): cuando entra un pedido nuevo suena la campanita y aparece un aviso
 * con «Ver», esté donde esté el cajero dentro del sistema. Se monta solo para quien puede cobrar pedidos.
 */
export function OrdersWatcher() {
  const navigate = useNavigate()
  const { pathname } = useLocation()
  const { data } = usePendingOrdersCount(true)
  const last = useRef(undefined)

  useEffect(() => {
    if (!data) return
    const at = data.latest ? new Date(data.latest.createdAt).getTime() : 0
    // La primera lectura solo fija la referencia (no suena por los que ya esperaban); cobrar o rechazar el más
    // reciente deja otro «último» más viejo, y eso tampoco suena: solo un pedido más nuevo que el visto.
    if (last.current !== undefined && at > last.current) {
      chime()
      if (pathname !== '/cobrar-pedidos') {
        toast(`Nuevo pedido ${data.latest.number}`, {
          description: data.count > 1 ? `${data.count} pedidos esperando en la caja` : 'Un vendedor lo acaba de enviar',
          action: { label: 'Ver', onClick: () => navigate('/cobrar-pedidos') },
          duration: 8000,
        })
      }
    }
    last.current = Math.max(last.current ?? 0, at)
  }, [data, navigate, pathname])

  return null
}
