import { createContext, useContext } from 'react'

export const DeskContext = createContext(null)
/** Abre las ventanas de Compras (orden, recepción, pago, estado de cuenta) desde cualquier pestaña. */
export const usePurchaseDesk = () => useContext(DeskContext)
