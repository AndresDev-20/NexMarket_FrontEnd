import { useState } from 'react'
import { motion } from 'motion/react'
import { AlarmClock, ArrowDownLeft, ArrowUpRight, Banknote, Calculator, Check, ClipboardCheck, History, LockKeyhole, LockOpen, Monitor, Wallet, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Input, Select, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useCashActions, useCashAdjustments, useCashBoard, useCashSessions } from '../api/cash.api'
import { CashDesk } from '../components/CashDesk'
import { useCashDesk } from '../components/desk'
import { num } from '../labels'
import { CASH_SECTIONS } from '../sections'
import inv from '../../inventory/pages/inventory.module.css'
import s from '../components/cash.module.css'

const compact = (n) => (n >= 1e6 ? `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : formatMoney(n))
const timeOf = (d) => new Date(d).toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' })

/** Cajas: portada con el estado de las cajas + pestañas. */
export function CashLayout() {
  const { session, can } = useAuth()
  const board = useCashBoard('all').data
  const pending = useCashAdjustments('pending', { enabled: can({ permission: 'cash.adjust_approve' }) }).data
  const regs = board?.registers ?? []
  const open = regs.filter((r) => r.session)
  const late = open.filter((r) => r.session.overdue)
  const manage = can({ permission: 'cash.manage_all' })
  return (
    <CashDesk>
      <ModuleLayout
        icon={Wallet}
        title="Cajas"
        description="Turnos de cada caja: apertura con base contada, ingresos y retiros, arqueos y cierre con su informe."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Cajas' }]}
        stats={[
          { key: 'open', label: `Abiertas · de ${regs.length} cajas`, value: board ? open.length : undefined, icon: LockOpen, tone: 'green' },
          { key: 'late', label: 'Abiertas fuera de horario', value: board ? late.length : undefined, icon: AlarmClock, tone: 'amber' },
          ...(manage ? [{ key: 'cash', label: 'Efectivo en cajas ahora', value: board ? open.reduce((a, r) => a + num(r.session.expectedCash), 0) : undefined, format: compact, icon: Banknote, tone: 'blue' }] : []),
          ...(can({ permission: 'cash.adjust_approve' }) ? [{ key: 'adj', label: 'Ajustes por aprobar', value: pending?.length, icon: ClipboardCheck, tone: 'violet' }] : []),
        ]}
        sections={CASH_SECTIONS.filter((x) => canAccess(session, x.rule)).map((x) => ({ to: x.path ? `/cajas/${x.path}` : '/cajas', label: x.label, icon: x.icon }))}
        layoutId="cash-pill"
        navLabel="Secciones de cajas"
      />
    </CashDesk>
  )
}

/** Mi turno: lo primero que ve el cajero (ingreso, retiro, arqueo y cierre a un clic). */
function MyShift({ x }) {
  const desk = useCashDesk()
  return (
    <motion.div className={s.mine} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ ease: EASE }}>
      <span className={s.mine__icon}>
        <Monitor size={24} />
      </span>
      <span className={s.mine__text}>
        <small>
          <span className={cn(s.pulse, x.overdue && s['pulse--late'])} />
          Tu turno {x.number} · desde las {timeOf(x.openedAt)}
          {x.overdue && ' · fuera de horario'}
        </small>
        <strong>
          {x.register.code} · {x.register.name}
        </strong>
        <small>{x.canSeeExpected ? `Esperado ${formatMoney(x.expectedCash)}` : 'Arqueo ciego: lo esperado se ve al cerrar'}</small>
      </span>
      <span className={s.mine__actions}>
        <Button size="sm" variant="secondary" iconLeft={<ArrowDownLeft />} onClick={() => desk.movement(x, 'income')}>
          Ingreso
        </Button>
        <Button size="sm" variant="secondary" iconLeft={<ArrowUpRight />} onClick={() => desk.movement(x, 'withdrawal')}>
          Retiro
        </Button>
        <Button size="sm" variant="secondary" iconLeft={<Calculator />} onClick={() => desk.count(x)}>
          Arqueo
        </Button>
        <Button size="sm" iconLeft={<LockKeyhole />} onClick={() => desk.close(x)}>
          Cerrar turno
        </Button>
      </span>
    </motion.div>
  )
}

export function BoardPage() {
  const { can, branches } = useAuth()
  const desk = useCashDesk()
  const [branch, setBranch] = useState('all')
  const q = useCashBoard(branch)
  const d = q.data
  const canOpen = can({ permission: 'cash.operate' }) && !d?.mySession
  const manage = can({ permission: 'cash.manage_all' })

  return (
    <SettingsSection
      title="Cajas"
      description="Quién tiene cada caja ahora. Abre tu turno contando la base."
      action={
        canOpen && (
          <Button iconLeft={<LockOpen />} onClick={() => desk.open()}>
            Abrir turno
          </Button>
        )
      }
    >
      <div className={s.stack}>
        {d?.mySession && <MyShift x={d.mySession} />}
        {branches.length > 1 && (
          <div style={{ maxWidth: 260 }}>
            <Select size="sm" aria-label="Sucursal" options={[{ value: 'all', label: 'Todas mis sucursales' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} value={branch} onValueChange={setBranch} />
          </div>
        )}
        {q.isError ? (
          <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
        ) : !d ? (
          <div className={s.board}>
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} height={170} radius={16} />
            ))}
          </div>
        ) : d.registers.length === 0 ? (
          <EmptyState icon={<Monitor />} title="No hay cajas activas" description="Crea las cajas de cada sucursal en Configuración → Cajas, con su base de apertura." />
        ) : (
          <div className={s.board}>
            {d.registers.map((r, i) => {
              const x = r.session
              const visible = x && (x.mine || manage)
              return (
                <motion.article key={r.uuid} className={cn(s.reg, x && s['reg--open'], x?.overdue && s['reg--late'])} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04, ease: EASE } }}>
                  <header className={s.reg__head}>
                    <span className={s.reg__icon}>
                      <Monitor size={20} />
                    </span>
                    <span className={s.reg__name}>
                      <strong>
                        {r.code} · {r.name}
                      </strong>
                      <small>{r.branch.name}</small>
                    </span>
                    <Badge size="sm" tone={x ? (x.overdue ? 'warning' : 'success') : 'neutral'} dot>
                      {x ? (x.overdue ? 'Fuera de horario' : 'Abierta') : 'Libre'}
                    </Badge>
                  </header>
                  <div className={s.reg__body}>
                    {x ? (
                      <>
                        <span>
                          <strong>{x.cashier.name}</strong> · desde las {timeOf(x.openedAt)}
                        </span>
                        <span>
                          {x.number} · base {formatMoney(x.openingFloat)}
                        </span>
                        {manage && (
                          <span>
                            Esperado <strong className="nx-num">{formatMoney(x.expectedCash)}</strong>
                          </span>
                        )}
                      </>
                    ) : (
                      <>
                        <span>
                          Base sugerida <strong className="nx-num">{formatMoney(r.suggestedFloat)}</strong>
                        </span>
                        <span>{r.lastClosedAt ? `Último cierre ${formatDateTime(r.lastClosedAt)}` : 'Sin turnos todavía'}</span>
                      </>
                    )}
                  </div>
                  <footer className={s.reg__foot}>
                    {!x && canOpen && (
                      <Button size="sm" iconLeft={<LockOpen />} onClick={() => desk.open(r.uuid)}>
                        Abrir aquí
                      </Button>
                    )}
                    {visible && (
                      <Button size="sm" variant="secondary" onClick={() => desk.session(x.uuid)}>
                        Ver turno
                      </Button>
                    )}
                  </footer>
                </motion.article>
              )
            })}
          </div>
        )}
      </div>
    </SettingsSection>
  )
}

const PAGE = 25

export function HistoryPage() {
  const desk = useCashDesk()
  const { can } = useAuth()
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const q = useCashSessions({ page, pageSize: PAGE, ...(status === 'review' ? { needsReview: true } : status !== 'all' && { status }) })
  const rows = q.data?.data
  return (
    <SettingsSection title="Turnos y cierres" description={can({ permission: 'cash.manage_all' }) ? 'Todos los turnos de tus sucursales, con su diferencia.' : 'Tus turnos, con su diferencia.'}>
      <div className={s.stack}>
        <Segmented
          options={[
            { value: 'all', label: 'Todos' },
            { value: 'open', label: 'Abiertos' },
            { value: 'closed', label: 'Cerrados' },
            { value: 'review', label: 'Para revisión' },
          ]}
          value={status}
          onChange={(v) => {
            setStatus(v)
            setPage(1)
          }}
          layoutId="cash-hist"
          label="Estado"
        />
        {q.isError ? (
          <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<History />} title="No hay turnos aquí" description="Cada vez que se abre y se cierra una caja queda su turno con el informe." />
        ) : (
          <div className={inv.docs}>
            {rows.map((x, i) => {
              const diff = num(x.difference)
              return (
                <motion.button key={x.uuid} type="button" className={inv.docRow} onClick={() => desk.session(x.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={inv.docRow__icon} style={{ background: x.status === 'open' ? 'linear-gradient(135deg,#15803d,#4ade80)' : 'linear-gradient(135deg,#334155,#94a3b8)' }}>
                    <Monitor size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {x.number} · {x.register.name}
                    </strong>
                    <small>
                      {x.cashier.name} · {formatDate(x.businessDate)} · {timeOf(x.openedAt)}
                      {x.closedAt && ` – ${timeOf(x.closedAt)}`}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    {x.status === 'closed' ? (
                      <strong className={cn('nx-num', diff < 0 ? s.amountOut : diff > 0 ? '' : s.amountIn)}>{diff === 0 ? 'Cuadró' : `${diff > 0 ? '+' : '−'} ${formatMoney(Math.abs(diff))}`}</strong>
                    ) : (
                      <strong>En curso</strong>
                    )}
                    <Badge size="sm" tone={x.needsReview ? 'danger' : x.status === 'open' ? (x.overdue ? 'warning' : 'success') : 'neutral'} dot>
                      {x.needsReview ? 'Para revisión' : x.status === 'open' ? (x.overdue ? 'Fuera de horario' : 'Abierto') : 'Cerrado'}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE} total={q.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}

export function AdjustmentsPage() {
  const desk = useCashDesk()
  const { can } = useAuth()
  const [status, setStatus] = useState('pending')
  const q = useCashAdjustments(status)
  const { decide } = useCashActions()
  const [notes, setNotes] = useState({})
  const [keys] = useState(() => new Map())
  const keyFor = (uuid) => keys.get(uuid) ?? keys.set(uuid, crypto.randomUUID()).get(uuid)
  const canDecide = can({ permission: 'cash.adjust_approve' })
  const run = async (a, approve) => {
    try {
      await decide.mutateAsync({ uuid: a.uuid, idempotencyKey: keyFor(a.uuid), approve, notes: notes[a.uuid]?.trim() || null })
    } catch {
      // el aviso lo muestra la mutación
    }
  }
  return (
    <SettingsSection title="Ajustes sobre cierres" description="Correcciones pedidas después de cerrar un turno. Las aprueba otra persona y quedan con su asiento.">
      <div className={s.stack}>
        <Segmented
          options={[
            { value: 'pending', label: 'Pendientes' },
            { value: 'approved', label: 'Aprobados' },
            { value: 'rejected', label: 'Rechazados' },
          ]}
          value={status}
          onChange={setStatus}
          layoutId="cash-adj"
          label="Estado"
        />
        {!q.data ? (
          <Skeleton height={160} radius={16} />
        ) : q.data.length === 0 ? (
          <EmptyState icon={<ClipboardCheck />} title={status === 'pending' ? 'Nada por aprobar' : 'No hay ajustes aquí'} description="Cuando alguien pida corregir un cierre, aparecerá aquí." />
        ) : (
          <div className={inv.docs}>
            {q.data.map((a) => (
              <div key={a.uuid} className={inv.docRow} style={{ cursor: 'default', flexWrap: 'wrap' }}>
                <span className={inv.docRow__icon} style={{ background: num(a.amount) < 0 ? 'linear-gradient(135deg,#b91c1c,#f87171)' : 'linear-gradient(135deg,#15803d,#4ade80)' }}>
                  <ClipboardCheck size={20} />
                </span>
                <span className={inv.docRow__text}>
                  <strong>
                    <button type="button" className={s.choice} style={{ display: 'inline', padding: '0 6px', border: 0 }} onClick={() => desk.session(a.session.uuid)}>
                      {a.session.number}
                    </button>{' '}
                    {a.reason}
                  </strong>
                  <small>
                    Pidió {a.requestedBy} · {formatDateTime(a.createdAt)}
                    {a.decidedBy && ` · ${a.status === 'approved' ? 'aprobó' : 'rechazó'} ${a.decidedBy}`}
                  </small>
                </span>
                <span className={inv.docRow__end}>
                  <strong className={cn('nx-num', num(a.amount) < 0 ? s.amountOut : s.amountIn)}>{formatMoney(a.amount)}</strong>
                </span>
                {status === 'pending' && canDecide && (
                  <span style={{ display: 'flex', gap: 8, width: '100%', alignItems: 'end', flexWrap: 'wrap' }}>
                    <Input size="sm" aria-label="Nota de la decisión" placeholder="Nota (opcional)" value={notes[a.uuid] ?? ''} onChange={(e) => setNotes((n) => ({ ...n, [a.uuid]: e.target.value }))} />
                    <Button size="sm" variant="ghost" iconLeft={<X />} onClick={() => run(a, false)} disabled={decide.isPending}>
                      Rechazar
                    </Button>
                    <Button size="sm" iconLeft={<Check />} onClick={() => run(a, true)} disabled={decide.isPending}>
                      Aprobar
                    </Button>
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </SettingsSection>
  )
}
