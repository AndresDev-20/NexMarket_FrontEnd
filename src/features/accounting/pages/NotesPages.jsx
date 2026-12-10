import { useState } from 'react'
import { motion } from 'motion/react'
import { CalendarCheck, Lock, LockOpen, NotebookPen, Plus, Search } from 'lucide-react'
import { Badge, Button, ConfirmDialog, EmptyState, Input } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice, SettingsSection } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { useAccountingActions, useNotes, usePeriods } from '../api/accounting.api'
import { Amount, Balanced, Load, Pager, Tile } from '../components/AccUi'
import { NoteDialog } from '../components/NoteDialog'
import { NoteStudio } from '../components/NoteStudio'
import { money, monthName } from '../labels'
import s from '../components/accounting.module.css'

const STATUS = [
  { value: 'all', label: 'Todas' },
  { value: 'posted', label: 'Registradas' },
  { value: 'voided', label: 'Anuladas' },
]

export function NotesPage() {
  const { can } = useAuth()
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const [creating, setCreating] = useState(false)
  const [open, setOpen] = useState(null)
  const notes = useNotes({ status: status === 'all' ? undefined : status, q: q.trim() || undefined, from, to, page, pageSize: 25 })
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection
      title="Notas de contabilidad"
      description="Ajustes y reclasificaciones que registra el contador. Cada nota genera su asiento, queda numerada (NC-) y solo se corrige anulándola."
      action={
        can({ permission: 'accounting.post' }) && (
          <Button iconLeft={<Plus />} onClick={() => setCreating(true)}>
            Nueva nota
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <div className={s.filters}>
          <Segmented label="Estado" layoutId="acc-notes-status" value={status} onChange={reset(setStatus)} options={STATUS} />
          <div className={s.filters__dates}>
            <Input aria-label="Desde" type="date" size="sm" value={from} max={to || undefined} onChange={(e) => reset(setFrom)(e.target.value)} />
            <span>a</span>
            <Input aria-label="Hasta" type="date" size="sm" value={to} min={from || undefined} onChange={(e) => reset(setTo)(e.target.value)} />
          </div>
          <div className={s.filters__end}>
            <Input aria-label="Buscar" size="sm" iconLeft={<Search size={15} />} placeholder="Número o motivo…" value={q} onChange={(e) => reset(setQ)(e.target.value)} />
          </div>
        </div>
        <Load q={notes}>
          {(r) =>
            r.data.length === 0 ? (
              <EmptyState
                icon={<NotebookPen />}
                title="Sin notas de contabilidad"
                description={status !== 'all' || q || from || to ? 'Ninguna nota coincide con el filtro.' : 'Aquí aparecen los ajustes del contador: comisiones bancarias, reclasificaciones, provisiones…'}
              />
            ) : (
              <>
                <div className={s.tableWrap}>
                  <table className={s.table}>
                    <thead>
                      <tr>
                        <th>Número</th>
                        <th>Fecha</th>
                        <th>Motivo</th>
                        <th>Sucursal</th>
                        <th>Registró</th>
                        <th className={s.right}>Valor</th>
                        <th>Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {r.data.map((n, i) => (
                        <motion.tr
                          key={n.uuid}
                          className={s['row--click']}
                          onClick={() => setOpen(n.uuid)}
                          tabIndex={0}
                          onKeyDown={(e) => e.key === 'Enter' && setOpen(n.uuid)}
                          initial={{ opacity: 0, y: 6 }}
                          animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.025, ease: EASE } }}
                        >
                          <td className={s.nowrap}>
                            <strong>{n.number}</strong>
                          </td>
                          <td className={s.nowrap}>{formatDate(n.date)}</td>
                          <td>{n.description}</td>
                          <td>{n.branch?.name ?? <span className={s.muted}>Toda la empresa</span>}</td>
                          <td>{n.createdBy}</td>
                          <td className={s.right}>
                            <Amount value={n.total} strong />
                          </td>
                          <td>
                            <Badge size="sm" tone={n.status === 'voided' ? 'neutral' : 'success'}>
                              {n.status === 'voided' ? 'Anulada' : 'Registrada'}
                            </Badge>
                          </td>
                        </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <Pager meta={r.meta} page={page} onPage={setPage} />
              </>
            )
          }
        </Load>
        <Notice>Las notas no pueden usar las cuentas que lleva su propio módulo (caja de turnos, clientes, proveedores, inventario, saldos a favor): esas se corrigen desde su operación para que los libros auxiliares sigan cuadrando.</Notice>
      </div>
      {creating && <NoteStudio open onClose={() => setCreating(false)} onDone={(n) => n?.uuid && setOpen(n.uuid)} />}
      <NoteDialog uuid={open} onClose={() => setOpen(null)} />
    </SettingsSection>
  )
}

function MonthCard({ m, i, current, onClose, onReopen, canClose, canReopen }) {
  const closed = m.status === 'closed'
  return (
    <motion.article
      className={cn(s.month, closed && s['month--closed'], m.period === current && s['month--current'])}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.04, ease: EASE } }}
    >
      <header className={s.month__head}>
        <h3>{monthName(m.period)}</h3>
        {closed ? (
          <Badge size="sm" tone="success">
            <Lock size={12} /> Cerrado
          </Badge>
        ) : m.period === current ? (
          <Badge size="sm" tone="primary">
            En curso
          </Badge>
        ) : (
          <Badge size="sm" tone="warning">
            Abierto
          </Badge>
        )}
      </header>
      <div className={s.month__nums}>
        <span>
          <small>Asientos</small>
          <strong className="nx-num">{m.entries.toLocaleString('es-CO')}</strong>
        </span>
        <span>
          <small>Movimiento</small>
          <strong className="nx-num">{money(m.total)}</strong>
        </span>
      </div>
      {closed && m.totals && <Balanced ok={m.totals.balanced} label={`Cuadró al cerrar · ${money(m.totals.debit)}`} />}
      {closed && (
        <span className={s.month__meta}>
          Cerró {m.closedBy} · {formatDateTime(m.closedAt)}
          {m.notes ? ` · ${m.notes}` : ''}
        </span>
      )}
      {!closed && m.reopenedAt && (
        <span className={s.month__meta}>
          Reabierto por {m.reopenedBy} · {formatDateTime(m.reopenedAt)} · {m.reopenReason}
        </span>
      )}
      {((canClose && m.canClose) || (canReopen && m.canReopen)) && (
        <div className={s.month__actions}>
          {canClose && m.canClose && (
            <Button size="sm" iconLeft={<Lock />} onClick={() => onClose(m)}>
              Cerrar mes
            </Button>
          )}
          {canReopen && m.canReopen && (
            <Button size="sm" variant="ghost" iconLeft={<LockOpen />} onClick={() => onReopen(m)}>
              Reabrir
            </Button>
          )}
        </div>
      )}
    </motion.article>
  )
}

export function ClosingsPage() {
  const { can } = useAuth()
  const periods = usePeriods()
  const { closePeriod, reopenPeriod } = useAccountingActions()
  const [closing, setClosing] = useState(null)
  const [reopening, setReopening] = useState(null)
  const allowed = can({ permission: 'accounting.close' })

  const close = async () => {
    try {
      await closePeriod.mutateAsync({ period: closing.period })
      setClosing(null)
    } catch {
      /* el aviso lo muestra la mutación */
    }
  }
  const reopen = async (reason) => {
    try {
      await reopenPeriod.mutateAsync({ period: reopening.period, reason })
      setReopening(null)
    } catch {
      /* el aviso lo muestra la mutación */
    }
  }

  return (
    <SettingsSection title="Cierres contables" description="Cerrar un mes bloquea cualquier asiento con fecha en ese mes: ventas, compras, gastos y notas. Se cierra en orden, mes por mes, después de revisarlo.">
      <div className={s.stack}>
        <Load q={periods}>
          {(r) => {
            const pending = r.data.filter((m) => m.status === 'open' && m.period < r.current).length
            return (
              <>
                <div className={s.tiles}>
                  <Tile i={0} label="Mes en curso" text={monthName(r.current)} />
                  <Tile i={1} label="Último mes cerrado" text={r.lastClosed ? monthName(r.lastClosed) : 'Ninguno'} />
                  <Tile i={2} tone={pending ? 'warn' : undefined} label="Meses por cerrar" value={pending} format={(v) => Math.round(v).toLocaleString('es-CO')} hint={pending ? 'Ya terminaron y siguen abiertos' : 'Al día'} />
                </div>
                {r.data.length === 0 ? (
                  <EmptyState icon={<CalendarCheck />} title="Sin movimientos todavía" description="Cuando la empresa registre operaciones, aquí aparecen sus meses." />
                ) : (
                  <div className={s.months}>
                    {r.data.map((m, i) => (
                      <MonthCard key={m.period} m={m} i={i} current={r.current} canClose={allowed} canReopen={allowed} onClose={setClosing} onReopen={setReopening} />
                    ))}
                  </div>
                )}
              </>
            )
          }}
        </Load>
        <Notice tone="info">
          Antes de cerrar: revisa el balance de prueba del mes, concilia caja y bancos y registra las notas de ajuste. El mes en curso no se puede cerrar. Solo se reabre el último mes cerrado, con motivo, y queda en la auditoría.
        </Notice>
      </div>
      <ConfirmDialog
        open={Boolean(closing)}
        onOpenChange={(v) => !v && setClosing(null)}
        tone="primary"
        title={closing ? `Cerrar ${monthName(closing.period)}` : ''}
        description="Después del cierre nadie podrá registrar ni anular operaciones con fecha en ese mes. El sistema verifica que débitos y créditos cuadren antes de cerrarlo."
        confirmLabel="Cerrar mes"
        loading={closePeriod.isPending}
        onConfirm={close}
      />
      <ConfirmDialog
        open={Boolean(reopening)}
        onOpenChange={(v) => !v && setReopening(null)}
        title={reopening ? `Reabrir ${monthName(reopening.period)}` : ''}
        description="El mes vuelve a aceptar asientos. Usa esta opción solo para corregir algo puntual y ciérralo otra vez."
        confirmLabel="Reabrir mes"
        requireReason
        loading={reopenPeriod.isPending}
        onConfirm={reopen}
      />
    </SettingsSection>
  )
}
