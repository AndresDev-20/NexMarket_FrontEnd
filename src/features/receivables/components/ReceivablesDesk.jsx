import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { SaleDialog } from '../../sales/components/SaleDialog'
import { CollectStudio } from './CollectStudio'
import { PaymentDialog } from './PaymentDialog'
import { StatementDialog } from './StatementDialog'

const DeskContext = createContext(null)
/** Abre las ventanas de Cartera (estado de cuenta, abono, recibo, venta) desde cualquier pestaña. */
// eslint-disable-next-line react-refresh/only-export-components
export const useReceivablesDesk = () => useContext(DeskContext)

/** Ventanas de Cartera en un solo lugar: estado de cuenta → recibir abono → recibo impreso, sin perderse. */
export function ReceivablesDesk({ children }) {
  const [view, setView] = useState(null)
  const [params, setParams] = useSearchParams()
  const show = useCallback((kind, props = {}) => setView({ kind, props, n: Date.now() }), [])
  const close = useCallback(() => setView(null), [])
  const api = useMemo(
    () => ({
      openStatement: (customerId) => show('statement', { customerId }),
      collect: (customerId, saleId) => show('collect', { customerId, saleId }),
      openPayment: (uuid, autoPrint = false) => show('payment', { uuid, autoPrint }),
      openSale: (uuid) => show('sale', { uuid }),
    }),
    [show],
  )
  // Desde la ficha del cliente: /cartera?cliente=<uuid> abre su estado de cuenta
  const fromCustomer = params.get('cliente')
  useEffect(() => {
    if (!fromCustomer) return
    api.openStatement(fromCustomer)
    setParams({}, { replace: true })
  }, [fromCustomer, api, setParams])

  const p = view?.props ?? {}
  const k = view?.kind
  return (
    <DeskContext.Provider value={api}>
      {children}
      <StatementDialog key={`st-${p.customerId}`} customerId={k === 'statement' ? p.customerId : null} onClose={close} onCollect={(c) => api.collect(c)} onOpenSale={api.openSale} onOpenPayment={(u) => api.openPayment(u)} />
      <CollectStudio key={`c-${k === 'collect' && view.n}`} open={k === 'collect'} customerId={k === 'collect' ? p.customerId : undefined} saleId={p.saleId} onOpenChange={(o) => !o && close()} onDone={(x) => api.openPayment(x.uuid, true)} />
      <PaymentDialog key={`p-${p.uuid}-${view?.n}`} uuid={k === 'payment' ? p.uuid : null} autoPrint={k === 'payment' && p.autoPrint} onClose={close} onOpenSale={api.openSale} onOpenStatement={api.openStatement} />
      <SaleDialog key={`s-${p.uuid}`} uuid={k === 'sale' ? p.uuid : null} onClose={close} />
    </DeskContext.Provider>
  )
}
