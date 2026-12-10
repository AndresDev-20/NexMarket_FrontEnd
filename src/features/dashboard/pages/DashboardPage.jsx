import { lazy, Suspense, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import {
  AlertTriangle, ArrowRight, BadgeDollarSign, Building2, CalendarDays, ClipboardCheck, FileClock, HandCoins, LineChart, PackageSearch, Receipt, Scale, ShoppingBag, Sparkles, TrendingUp, Truck, Wallet, ArrowLeftRight,
} from 'lucide-react'
import { Badge, Card, EmptyState, ErrorState, Select, Skeleton } from '../../../design-system'
import { staggerContainer, fadeUp } from '../../../design-system/motion'
import { formatDateTime, formatLongDate, formatMoney, greeting } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { cn } from '../../../lib/cn'
import { useAuth } from '../../auth/AuthContext'
import { DevProgressWidget } from '../components/DevProgressWidget'
import { DEV_PROGRESS_RULE, DEV_TOOLS, canAccess } from '../../../lib/permissions'
import { useDashboard } from '../../reports/api/reports.api'
import { Bars } from '../../reports/components/ReportUi'
import { num, pct, qty } from '../../reports/labels'
import { StatCard, OpsCard } from '../components/StatCard'
import { PeriodBar } from '../components/PeriodBar'
import { BranchDonut } from '../components/BranchDonut'
import { SeasonBackdrop } from '../../seasons/SeasonBackdrop'
import styles from './DashboardPage.module.css'
import d$ from '../components/Dash.module.css'

const SalesChart = lazy(() => import('../components/SalesChart'))

const money = (v) => formatMoney(v)
const int = (v) => Math.round(v).toLocaleString('es-CO')
const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

/** Etiqueta del eje según la agrupación (en español, sin depender del idioma del servidor). */
const labelOf = (key, group) => {
  if (group === 'hour') return `${key.padStart(2, '0')}:00`
  if (group === 'month') return `${MONTHS[Number(key.slice(5, 7)) - 1]} ${key.slice(2, 4)}`
  return `${key.slice(8, 10)}/${key.slice(5, 7)}`
}

/** Texto del periodo y de su comparación. */
function periodText(o) {
  const fmt = (d) => `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}`
  switch (o.period) {
    case 'today':
      return { title: 'Hoy', vs: 'vs ayer' }
    case 'yesterday':
      return { title: 'Ayer', vs: 'vs el día anterior' }
    case 'day':
      return { title: fmt(o.from), vs: 'vs el día anterior' }
    case '7d':
      return { title: 'Últimos 7 días', vs: 'vs los 7 días anteriores' }
    case '30d':
      return { title: 'Últimos 30 días', vs: 'vs los 30 días anteriores' }
    case '12m':
      return { title: 'Últimos 12 meses', vs: 'vs los 12 meses anteriores' }
    default: {
      const m = `${MONTHS[Number(o.from.slice(5, 7)) - 1]} ${o.from.slice(0, 4)}`
      return { title: m.charAt(0).toUpperCase() + m.slice(1), vs: 'vs mismos días del mes anterior' }
    }
  }
}

function StatGrid({ d, t }) {
  const o = d.overview
  const k = o.kpis
  const s = o.series
  const delta = (v, positiveIsGood = true) => (v ? { pct: v.changePct, positiveIsGood, label: t.vs } : undefined)
  const cards = [
    { key: 'sales', label: 'Ventas totales', icon: <BadgeDollarSign />, tone: 'primary', value: num(k.sales.current), format: money, delta: delta(k.sales), hint: `${t.title.toLowerCase()} · ${money(k.returns)} devuelto`, spark: s.map((x) => num(x.sales)) },
    { key: 'count', label: 'Ventas registradas', icon: <Receipt />, tone: 'info', value: k.count.current, format: int, delta: delta(k.count), hint: `${money(k.credit)} fiado · ${qty(k.units.current)} unidades`, spark: s.map((x) => x.count) },
    { key: 'ticket', label: 'Ticket promedio', icon: <ShoppingBag />, tone: 'night', value: num(k.avgTicket.current), format: money, delta: delta(k.avgTicket), hint: 'Lo que se vende en promedio por venta', spark: s.map((x) => num(x.avgTicket)) },
  ]
  if (k.grossProfit) {
    cards.push(
      { key: 'gross', label: 'Utilidad bruta', icon: <TrendingUp />, tone: 'success', value: num(k.grossProfit.current), format: money, delta: delta(k.grossProfit), hint: k.grossMarginPct === null ? 'Ventas netas menos su costo' : `Margen ${pct(k.grossMarginPct)} sobre ventas netas`, spark: s[0]?.grossProfit !== undefined ? s.map((x) => num(x.grossProfit)) : undefined },
      { key: 'net', label: 'Resultado neto estimado', icon: <Scale />, tone: num(k.netResult.current) < 0 ? 'danger' : 'primary', value: num(k.netResult.current), format: money, delta: delta(k.netResult), hint: `Después de gastos por ${money(k.expenses.current)}`, spark: s[0]?.netResult !== undefined ? s.map((x) => num(x.netResult)) : undefined }
    )
  }
  if (d.receivables) cards.push({ key: 'ar', label: 'Cartera por cobrar', icon: <HandCoins />, tone: 'warning', value: num(d.receivables.total), format: money, hint: `Vencido ${money(d.receivables.overdue)} · ${d.receivables.customers} clientes` })
  if (d.inventory) cards.push({ key: 'low', label: 'Bajo el mínimo', icon: <AlertTriangle />, tone: 'danger', value: num(d.inventory.lowStock), format: int, hint: `${int(num(d.inventory.outOfStock))} agotados · productos por reponer` })
  return (
    <motion.div key={o.period + o.from} className={d$.stats} variants={staggerContainer(0.06, 0.05)} initial="initial" animate="animate">
      {cards.map(({ key, ...c }, i) => (
        <StatCard key={key} index={i} {...c} />
      ))}
    </motion.div>
  )
}

function OpsRow({ ops }) {
  const items = []
  if (ops.payablesOverdue) items.push({ key: 'ap', icon: <Truck />, label: 'Por pagar vencido', value: money(ops.payablesOverdue.amount), hint: `${ops.payablesOverdue.suppliers} proveedor${ops.payablesOverdue.suppliers === 1 ? '' : 'es'} vencido${ops.payablesOverdue.suppliers === 1 ? '' : 's'}`, to: '/compras/cuentas-por-pagar', alert: num(ops.payablesOverdue.amount) > 0 })
  if (ops.openSessions) items.push({ key: 'cash', icon: <Wallet />, label: 'Turnos abiertos', value: int(ops.openSessions.count), hint: ops.openSessions.stale ? `${ops.openSessions.stale} de otro día` : 'cajas trabajando', to: '/cajas/turnos', alert: ops.openSessions.stale > 0 })
  if (ops.counts) items.push({ key: 'counts', icon: <ClipboardCheck />, label: 'Conteos por aprobar', value: int(ops.counts.review), hint: `${ops.counts.counting} en conteo`, to: '/inventario/tomas', alert: ops.counts.review > 0 })
  if (ops.transfersInTransit !== null && ops.transfersInTransit !== undefined) items.push({ key: 'tr', icon: <ArrowLeftRight />, label: 'Traslados en tránsito', value: int(ops.transfersInTransit), hint: 'por recibir', to: '/inventario/traslados' })
  if (ops.purchaseDrafts !== null && ops.purchaseDrafts !== undefined) items.push({ key: 'po', icon: <FileClock />, label: 'Compras en borrador', value: int(ops.purchaseDrafts), hint: 'por confirmar', to: '/compras' })
  if (!items.length) return null
  return (
    <motion.div className={d$.opsRow} variants={staggerContainer(0.05, 0.25)} initial="initial" animate="animate">
      {items.map(({ key, ...it }) => (
        <OpsCard key={key} {...it} />
      ))}
    </motion.div>
  )
}

function CashCard({ boxes }) {
  return (
    <Card title="Estado de cajas" description={boxes.length ? `${boxes.length} turno${boxes.length === 1 ? '' : 's'} abierto${boxes.length === 1 ? '' : 's'}` : 'Ningún turno abierto'} animated>
      {boxes.length === 0 ? (
        <EmptyState compact icon={<Wallet />} title="Todas las cajas están cerradas" description="Los turnos abiertos aparecen aquí con su efectivo esperado." />
      ) : (
        <ul className={styles.boxes}>
          {boxes.map((b, i) => (
            <motion.li key={b.uuid} className={styles.box} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 * i } }}>
              <span className={styles.box__dot} data-stale={b.stale || undefined} />
              <span className={styles.box__body}>
                <strong>{b.register}</strong>
                <small>
                  {b.cashier} · {b.branch} · desde {formatDateTime(b.openedAt)}
                </small>
              </span>
              <span className={styles.box__end}>
                <strong className="nx-num">{money(b.cash)}</strong>
                {b.stale ? <Badge size="sm" tone="danger">De otro día</Badge> : <small>en efectivo</small>}
              </span>
            </motion.li>
          ))}
        </ul>
      )}
    </Card>
  )
}

function Board({ d, can, fetching }) {
  const o = d.overview
  const t = periodText(o)
  const data = o.series.map((x) => ({ label: labelOf(x.key, o.groupBy), sales: num(x.sales), previous: x.previous === null ? null : num(x.previous), ...(x.grossProfit !== undefined && { grossProfit: num(x.grossProfit) }) }))
  const showProfit = o.series[0]?.grossProfit !== undefined
  const hasSales = data.some((x) => x.sales > 0 || (x.previous ?? 0) > 0)
  return (
    <div className={cn(d$.board, fetching && d$['board--fetching'])}>
      <StatGrid d={d} t={t} />
      {d.ops && <OpsRow ops={d.ops} />}

      <motion.div className={d$.mainGrid} variants={staggerContainer(0.08, 0.35)} initial="initial" animate="animate">
        <motion.section variants={fadeUp} className={d$.panel}>
          <header className={d$.panel__head}>
            <div>
              <h2>{showProfit ? 'Ventas y utilidad' : 'Ventas'}</h2>
              <p>
                {t.title} · {o.groupBy === 'hour' ? 'por hora' : o.groupBy === 'month' ? 'por mes' : 'por día'}
              </p>
            </div>
            <ul className={d$.legend}>
              <li>
                <span style={{ background: 'var(--nx-blue-600)' }} /> Ventas
              </li>
              {showProfit && (
                <li>
                  <span style={{ background: 'var(--nx-night-800)' }} /> Utilidad bruta
                </li>
              )}
              <li>
                <span className={d$.legend__dash} /> Periodo anterior
              </li>
            </ul>
          </header>
          <div className={d$.chart}>
            {hasSales ? (
              <Suspense fallback={<Skeleton height="100%" radius={12} />}>
                <SalesChart data={data} showProfit={showProfit} />
              </Suspense>
            ) : (
              <EmptyState icon={<LineChart />} title="Aún no hay ventas en este periodo" description="Cuando vendas desde el punto de venta, aquí verás la tendencia." />
            )}
          </div>
        </motion.section>

        <motion.section variants={fadeUp} className={d$.panel}>
          <header className={d$.panel__head}>
            <div>
              <h2>Ventas por sucursal</h2>
              <p>Participación en el periodo</p>
            </div>
            <Building2 className={d$.panel__icon} size={18} />
          </header>
          {o.branches.length ? <BranchDonut branches={o.branches} /> : <EmptyState compact icon={<Building2 />} title="Sin sucursales" />}
        </motion.section>
      </motion.div>

      <motion.div className={d$.triGrid} variants={staggerContainer(0.08, 0.45)} initial="initial" animate="animate">
        <motion.section variants={fadeUp} className={d$.panel}>
          <header className={d$.panel__head}>
            <div>
              <h2>Productos más vendidos</h2>
              <p>Ventas sin IVA, netas de devoluciones</p>
            </div>
            {can({ permission: 'reports.view' }) && (
              <Link to="/reportes/productos" className={d$.more}>
                Ver más <ArrowRight size={14} />
              </Link>
            )}
          </header>
          {o.topProducts.length ? <Bars items={o.topProducts.map((p) => ({ key: p.uuid, label: p.name, value: p.revenue, sub: `${qty(p.units)} unidades` }))} /> : <EmptyState compact icon={<PackageSearch />} title="Sin ventas en el periodo" />}
        </motion.section>
        <motion.section variants={fadeUp} className={d$.panel}>
          <header className={d$.panel__head}>
            <div>
              <h2>Categorías con mejor rendimiento</h2>
              <p>Ventas sin IVA del periodo</p>
            </div>
          </header>
          {o.topCategories.length ? (
            <Bars items={o.topCategories.map((c, i) => ({ key: c.uuid ?? `none-${i}`, label: c.name, value: c.revenue, color: c.color || undefined, sub: c.marginPct !== undefined ? `Margen ${pct(c.marginPct)}` : undefined }))} />
          ) : (
            <EmptyState compact icon={<ShoppingBag />} title="Sin ventas en el periodo" />
          )}
        </motion.section>
        <motion.div variants={fadeUp}>
          {d.cash ? (
            <CashCard boxes={d.cash} />
          ) : (
            <Card title="Estado de cajas" animated>
              <EmptyState compact icon={<Wallet />} title="Sin acceso a cajas" description="Tu rol no incluye la consulta de cajas." />
            </Card>
          )}
        </motion.div>
      </motion.div>

      <p className={d$.footnote}>
        <Sparkles size={14} /> Las ventas no son ganancias: el tablero separa ventas, utilidad bruta y resultado neto estimado. Se actualiza solo cada dos minutos.
      </p>
    </div>
  )
}

function BoardSkeleton() {
  return (
    <div className={d$.board}>
      <div className={d$.stats}>
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} height={196} radius={18} />
        ))}
      </div>
      <div className={d$.mainGrid}>
        <Skeleton height={380} radius={18} />
        <Skeleton height={380} radius={18} />
      </div>
    </div>
  )
}

export function DashboardPage() {
  const { user, company, branch, branches, session, can } = useAuth()
  const firstName = user?.fullName?.split(' ')[0] ?? ''
  const allowed = Boolean(company) && can({ permission: 'dashboard.view' })
  const [branchId, setBranchId] = useState('all')
  const [period, setPeriod] = useState({ period: 'month' })
  const q = useDashboard({ branchId: branchId === 'all' ? undefined : branchId, ...period }, { enabled: allowed })
  const today = q.data?.today ?? new Date().toLocaleDateString('en-CA')
  const branchName = branchId === 'all' ? (branches.length > 1 ? 'Todas tus sucursales' : branch?.name) : branches.find((b) => b.uuid === branchId)?.name

  return (
    <div className={styles.dashboard}>
      <SeasonBackdrop />
      <motion.header className={d$.head} variants={fadeUp} initial="initial" animate="animate">
        <div className={d$.head__text}>
          <h1 className={d$.head__title}>
            {greeting()}, <span>{firstName}</span>
          </h1>
          <div className={d$.chips}>
            <span className={d$.chip}>
              <CalendarDays size={14} /> {formatLongDate()}
            </span>
            {company && branchName && !(allowed && branches.length > 1) && (
              <span className={d$.chip}>
                <Building2 size={14} /> {branchName}
              </span>
            )}
            {company ? (
              <span className={d$.chip}>{company.name}</span>
            ) : (
              <span className={d$.chip}>Consola de plataforma de Nexoon</span>
            )}
          </div>
        </div>
        {allowed && branches.length > 1 && (
          <div className={d$.head__branch}>
            <Select aria-label="Sucursal del tablero" size="sm" value={branchId} onValueChange={setBranchId} options={[{ value: 'all', label: 'Todas mis sucursales' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} />
          </div>
        )}
      </motion.header>

      {allowed && <PeriodBar value={period} onChange={setPeriod} today={today} />}

      {company &&
        (!allowed ? (
          <Card animated>
            <EmptyState icon={<LineChart />} title="Tu rol no incluye el tablero" description="Pide a un administrador el permiso «Ver el tablero» si necesitas consultar los indicadores." />
          </Card>
        ) : q.isError ? (
          <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
        ) : !q.data?.overview ? (
          <BoardSkeleton />
        ) : (
          <Board d={q.data} can={can} fetching={q.isFetching && q.isPlaceholderData} />
        ))}

      {DEV_TOOLS && canAccess(session, DEV_PROGRESS_RULE) && (
        <div className={d$.devSlot}>
          <DevProgressWidget />
        </div>
      )}

      {!company && !DEV_TOOLS && (
        <Card animated>
          <EmptyState icon={<Building2 />} title="Consola de Nexoon" description="Desde Empresas creas y administras las empresas clientes de NexMarket." />
        </Card>
      )}
    </div>
  )
}
