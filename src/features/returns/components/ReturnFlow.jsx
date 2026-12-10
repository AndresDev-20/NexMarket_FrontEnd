import { useState } from 'react'
import { ReturnDialog } from './ReturnDialog'
import { ReturnStudio } from './ReturnStudio'

/** Devolución completa: asistente → nota DV- recién registrada (se imprime de una vez). */
export function ReturnFlow({ saleUuid, onClose, onOpenSale }) {
  const [done, setDone] = useState(null)
  if (done) return <ReturnDialog uuid={done} autoPrint onClose={onClose} onOpenSale={onOpenSale} />
  return <ReturnStudio saleUuid={saleUuid} onClose={onClose} onDone={(r) => setDone(r.uuid)} />
}
