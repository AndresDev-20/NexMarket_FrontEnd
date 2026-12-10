import { useDeferredValue, useState } from 'react'
import { motion } from 'motion/react'
import { AlarmClock, FileText, HandCoins, Search, TrendingUp, UserRound, Users, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { AgingBar } from '../../purchases/components/StatementDialog'
import { useCustomerPayments, useReceivables } from '../api/receivables.api'
import { ReceivablesDesk, useReceivablesDesk } from '../components/ReceivablesDesk'
import { AGING_COLORS, GRADIENT, RECEIVABLE_SECTIONS, num } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'
import s from '../../purchases/components/purchases.module.css'

const compact = (n) => (n >= 1e6 ? `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : formatMoney(n))
const rowAnim = (i) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }, whileHover: { y: -2 } })

function CollectButton() {
  const { can } = useAuth()
  const desk = useReceivablesDesk()
  if (!can({ permission: 'receivables.collect' })) return null
  return (
    <Button iconLeft={<HandCoins />} onClick={() => desk.collect()}>
      Recibir abono
    </Button>
  )
}

/** Cartera: portada con lo que deben los clientes, lo vencido y lo cobrado hoy + pestañas. */
export function ReceivablesLayout() {
  const d = useReceivables().data
  return (
    <ReceivablesDesk>
      <ModuleLayout
        icon={FileText}
        title="Cartera"
        description="Lo que te deben los clientes por ventas a crédito, desde cuándo, y cada abono con su recibo."
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Cartera' }]}
        stats={[
          { key: 'total', label: 'Por cobrar', value: d ? num(d.total) : undefined, format: compact, icon: TrendingUp, tone: 'blue' },
          { key: 'overdue', label: 'Vencido', value: d ? num(d.overdue) : undefined, format: compact, icon: AlarmClock, tone: 'violet' },
          { key: 'today', label: `Cobrado hoy · ${d?.paymentsToday ?? '…'} abonos`, value: d ? num(d.collectedToday) : undefined, format: compact, icon: HandCoins, tone: 'green' },
          { key: 'customers', label: 'Clientes que deben', value: d?.customers.length, icon: Users, tone: 'amber' },
        ]}
        sections={RECEIVABLE_SECTIONS.map((x) => ({ to: x.path ? `/cartera/${x.path}` : '/cartera', label: x.label, icon: x.icon }))}
        layoutId="receivables-pill"
        navLabel="Secciones de cartera"
        actions={<CollectButton />}
      />
    </ReceivablesDesk>
  )
}

export function ReceivablesPage() {
  const desk = useReceivablesDesk()
  const query = useReceivables()
  const d = query.data
  const [q, setQ] = useState('')
  const [only, setOnly] = useState('all')
  const search = useDeferredValue(q.trim().toLowerCase())
  const rows = (d?.customers ?? []).filter((x) => (only === 'overdue' ? num(x.overdue) > 0 : true) && (!search || x.customer.name.toLowerCase().includes(search) || (x.customer.mobile ?? '').includes(search)))

  return (
    <SettingsSection title="Cuentas por cobrar" description="Clientes con saldo pendiente, lo más vencido primero. Toca uno para ver su estado de cuenta o recibirle un abono." action={<CollectButton />}>
      {query.isError ? (
        <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
      ) : !d ? (
        <Skeleton height={220} radius={16} />
      ) : d.customers.length === 0 ? (
        <EmptyState icon={<FileText />} title="Ningún cliente te debe" description="Las ventas a crédito del POS aparecen aquí hasta que el cliente las pague." />
      ) : (
        <div className={inv.stack}>
          <div className={s.row} style={{ gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <span className={s.muted}>Cartera total por antigüedad</span>
              <strong className="nx-num" style={{ fontSize: 'var(--nx-text-xl)', fontFamily: 'var(--nx-font-display)' }}>
                {formatMoney(d.total)}
              </strong>
            </div>
            <AgingBar aging={d.aging} buckets={d.buckets} colors={AGING_COLORS} />
          </div>
          <div className={cat.toolbar}>
            <label className={cat.search}>
              <Search size={17} />
              <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nombre o celular del cliente…" aria-label="Buscar cliente" />
              {q && (
                <button type="button" className={cat.search__clear} onClick={() => setQ('')} aria-label="Limpiar búsqueda">
                  <X size={14} />
                </button>
              )}
            </label>
            <div className={cat.toolbar__right}>
              <Segmented
                label="Mostrar"
                layoutId="receivables-only"
                value={only}
                onChange={setOnly}
                options={[
                  { value: 'all', label: 'Todos' },
                  { value: 'overdue', label: 'Con vencido' },
                ]}
              />
            </div>
          </div>
          {rows.length === 0 ? (
            <EmptyState icon={<Search />} title="Ningún cliente coincide" description="Prueba con otro nombre o quita el filtro." />
          ) : (
            <div className={inv.docs}>
              {rows.map((x, i) => {
                const overdue = num(x.overdue) > 0
                return (
                  <motion.button key={x.customer.uuid} type="button" className={inv.docRow} onClick={() => desk.openStatement(x.customer.uuid)} {...rowAnim(i)}>
                    <span className={inv.docRow__icon} style={{ background: overdue ? GRADIENT.overdue : GRADIENT.customer }}>
                      <UserRound size={20} />
                    </span>
                    <span className={inv.docRow__text}>
                      <strong>{x.customer.name}</strong>
                      <small>
                        {x.openSales} {x.openSales === 1 ? 'venta pendiente' : 'ventas pendientes'}
                        {overdue ? ` · ${x.maxOverdueDays} días de mora` : x.nextDue ? ` · próximo vencimiento ${formatDate(x.nextDue)}` : ''}
                        {x.customer.mobile && ` · ${x.customer.mobile}`}
                      </small>
                      <span className={s.aging} style={{ height: 6, marginTop: 6, maxWidth: 260 }} aria-hidden>
                        {d.buckets.map((b) => (num(x.aging[b.key]) > 0 ? <span key={b.key} style={{ width: `${(num(x.aging[b.key]) / num(x.balance)) * 100}%`, background: AGING_COLORS[b.key] }} /> : null))}
                      </span>
                    </span>
                    <span className={inv.docRow__end}>
                      <strong className="nx-num">{formatMoney(x.balance)}</strong>
                      {overdue ? (
                        <Badge size="sm" tone="danger" dot>
                          Vencido {formatMoney(x.overdue)}
                        </Badge>
                      ) : (
                        <Badge size="sm" tone="success" dot>
                          Al día
                        </Badge>
                      )}
                    </span>
                  </motion.button>
                )
              })}
            </div>
          )}
        </div>
      )}
    </SettingsSection>
  )
}

const PAGE = 25

export function PaymentsPage() {
  const desk = useReceivablesDesk()
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const query = useCustomerPayments({ page, pageSize: PAGE, ...(status !== 'all' && { status }) })
  const rows = query.data?.data

  return (
    <SettingsSection title="Abonos de clientes" description="Cada abono queda numerado (RC-) con su recibo. Se anula solo el mismo día, con motivo." action={<CollectButton />}>
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Estado"
              layoutId="payments-status"
              value={status}
              onChange={(v) => {
                setStatus(v)
                setPage(1)
              }}
              options={[
                { value: 'all', label: 'Todos' },
                { value: 'completed', label: 'Vigentes' },
                { value: 'voided', label: 'Anulados' },
              ]}
            />
          </div>
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<HandCoins />} title="Aún no hay abonos" description="Los pagos de los clientes a sus ventas a crédito aparecen aquí." />
        ) : (
          <div className={inv.docs}>
            {rows.map((p, i) => {
              const voided = p.status === 'voided'
              return (
                <motion.button key={p.uuid} type="button" className={inv.docRow} onClick={() => desk.openPayment(p.uuid)} {...rowAnim(i)}>
                  <span className={inv.docRow__icon} style={{ background: voided ? GRADIENT.voided : GRADIENT.payment }}>
                    <HandCoins size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {p.number} · {p.customer.name}
                    </strong>
                    <small>
                      {formatDate(p.date)}
                      {p.reference && ` · ref. ${p.reference}`}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num" style={voided ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                      {formatMoney(p.amount)}
                    </strong>
                    <Badge size="sm" tone={voided ? 'danger' : 'info'} dot>
                      {voided ? 'Anulado' : p.method}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}
