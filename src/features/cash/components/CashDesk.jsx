import { useCallback, useMemo, useState } from 'react'
import { AdjustmentDialog, CountDialog, MovementDialog } from './ActionDialogs'
import { CloseReport, CloseStudio } from './CloseStudio'
import { DeskContext } from './desk'
import { OpenStudio } from './OpenStudio'
import { SessionDialog } from './SessionDialog'
import { ExpenseStudio } from '../../expenses/components/ExpenseStudio'

/** Ventanas de Cajas en un solo lugar: abrir → ficha → movimiento / arqueo / cierre → informe. Una a la vez. */
export function CashDesk({ children }) {
  const [view, setView] = useState(null)
  const [printing, setPrinting] = useState(null)
  const show = useCallback((kind, props = {}) => setView({ kind, props, n: Date.now() }), [])
  const close = useCallback(() => setView(null), [])
  const api = useMemo(
    () => ({
      open: (registerId) => show('open', { registerId }),
      session: (uuid) => show('session', { uuid }),
      movement: (session, type) => show('movement', { session, type }),
      count: (session) => show('count', { session }),
      close: (session) => show('close', { session }),
      adjust: (session) => show('adjust', { session }),
      expense: (session) => show('expense', { session }),
      print: (session) => setPrinting(session.closeReport),
    }),
    [show],
  )
  const k = view?.kind
  const p = view?.props ?? {}
  const back = () => (p.session ? api.session(p.session.uuid) : close())

  return (
    <DeskContext.Provider value={api}>
      {children}
      <OpenStudio key={`o-${k === 'open' && view.n}`} open={k === 'open'} registerId={p.registerId} onOpenChange={(o) => !o && close()} onDone={(sess) => api.session(sess.uuid)} />
      <SessionDialog key={`s-${p.uuid}`} uuid={k === 'session' ? p.uuid : null} onClose={close} onMovement={api.movement} onCount={api.count} onClose_={api.close} onAdjust={api.adjust} onPrint={api.print} onExpense={api.expense} />
      {k === 'movement' && <MovementDialog key={view.n} session={p.session} initialType={p.type} onClose={back} />}
      {k === 'count' && <CountDialog key={view.n} session={p.session} onClose={back} />}
      <ExpenseStudio key={`x-${k === 'expense' && view.n}`} open={k === 'expense'} presetSource="cash" onOpenChange={(o) => !o && back()} onDone={() => p.session && api.session(p.session.uuid)} />
      {k === 'adjust' && <AdjustmentDialog key={view.n} session={p.session} onClose={back} />}
      {k === 'close' && <CloseStudio key={view.n} session={p.session} onClose={() => api.session(p.session.uuid)} />}
      {printing && <CloseReport report={printing} onDone={() => setPrinting(null)} />}
    </DeskContext.Provider>
  )
}
