import { createContext, useContext } from 'react'

export const DeskContext = createContext(null)
/** Abre las ventanas de Cajas (abrir turno, ficha, movimiento, arqueo, cierre, ajuste, informe). */
export const useCashDesk = () => useContext(DeskContext)
