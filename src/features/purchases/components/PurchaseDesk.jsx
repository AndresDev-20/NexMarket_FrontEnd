import { useCallback, useMemo, useState } from 'react'
import { DeskContext } from './desk'
import { OrderDialog } from './OrderDialog'
import { OrderStudio } from './OrderStudio'
import { PaymentDialog } from './PaymentDialog'
import { PaymentStudio } from './PaymentStudio'
import { ReceiptDialog } from './ReceiptDialog'
import { ReceiptStudio } from './ReceiptStudio'
import { StatementDialog } from './StatementDialog'

/**
 * Ventanas de Compras en un solo lugar: desde cualquier pestaña se abre una orden, una recepción, un pago
 * o un estado de cuenta, y una ventana puede pasar a la siguiente (orden → recibir → pagar) sin perderse.
 */
export function PurchaseDesk({ children }) {
  const [view, setView] = useState(null)
  const show = useCallback((kind, props = {}) => setView({ kind, props, n: Date.now() }), [])
  const close = useCallback(() => setView(null), [])
  const api = useMemo(
    () => ({
      newOrder: () => show('newOrder'),
      openOrder: (uuid) => show('order', { uuid }),
      receive: (order) => show('receive', { order }),
      openReceipt: (uuid) => show('receipt', { uuid }),
      pay: (supplierId, receiptId) => show('pay', { supplierId, receiptId }),
      openPayment: (uuid) => show('payment', { uuid }),
      openStatement: (supplierId) => show('statement', { supplierId }),
    }),
    [show],
  )
  const p = view?.props ?? {}
  const k = view?.kind
  const toggle = (o) => !o && close()

  return (
    <DeskContext.Provider value={api}>
      {children}
      <OrderStudio key={`no-${k === 'newOrder' && view.n}`} open={k === 'newOrder'} onOpenChange={toggle} onDone={(o) => api.openOrder(o.uuid)} />
      <OrderDialog key={`o-${p.uuid}`} uuid={k === 'order' ? p.uuid : null} onClose={close} onReceive={api.receive} onOpenReceipt={api.openReceipt} />
      <ReceiptStudio key={`rs-${k === 'receive' && view.n}`} open={k === 'receive'} fromOrder={k === 'receive' ? p.order : undefined} onOpenChange={toggle} onDone={(r) => api.openReceipt(r.uuid)} />
      <ReceiptDialog key={`r-${p.uuid}`} uuid={k === 'receipt' ? p.uuid : null} onClose={close} onPay={(r) => api.pay(r.supplier.uuid, r.uuid)} onOpenOrder={api.openOrder} />
      <PaymentStudio key={`ps-${k === 'pay' && view.n}`} open={k === 'pay'} supplierId={k === 'pay' ? p.supplierId : undefined} receiptId={p.receiptId} onOpenChange={toggle} onDone={(x) => api.openPayment(x.uuid)} />
      <PaymentDialog key={`p-${p.uuid}`} uuid={k === 'payment' ? p.uuid : null} onClose={close} onOpenReceipt={api.openReceipt} onOpenStatement={api.openStatement} />
      <StatementDialog key={`st-${p.supplierId}`} supplierId={k === 'statement' ? p.supplierId : null} onClose={close} onPay={(sid) => api.pay(sid)} onOpenReceipt={api.openReceipt} onOpenPayment={api.openPayment} />
    </DeskContext.Provider>
  )
}
