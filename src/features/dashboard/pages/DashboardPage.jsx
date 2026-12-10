import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { AlertTriangle, ArrowRight, BadgeDollarSign, CalendarDays, HandCoins, LineChart, PackageX, Receipt, Scale, ShoppingBag, TrendingUp, Truck, Wallet } from 'lucide-react'
import { Badge, Card, ChartCard, EmptyState, ErrorState, KpiCard, PageHeader, Select, Skeleton, TrendChart } from '../../../design-system'
import { staggerContainer, fadeUp } from '../../../design-system/motion'
import { formatDateTime, formatLongDate, formatMoney, greeting } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { DevProgressWidget } from '../components/DevProgressWidget'
import { DEV_PROGRESS_RULE, canAccess } from '../../../lib/permissions'
import { useDashboard } from '../../reports/api/reports.api'
import { Bars } from '../../reports/components/ReportUi'
import { compact, num, pct, qty } from '../../reports/labels'
import { useState } from 'react'
import styles from './DashboardPage.module.css'

const money = (v) => formatMoney(v)
const int = (v) => Math.round(v).toLocaleString('es-CO')
/** Variación del backend ({ current, changePct }) → delta de KpiCard. */
const deltaOf = (v, label, positiveIsGood = true) => (v?.changePct === null || v?.changePct === undefined ? undefined : { value: num(v.changePct), label, positiveIsGood })

function Kpis({ d }) {
  const kpis = [
    { label: 'Ventas de hoy', icon: <BadgeDollarSign />, tone: 'primary', value: num(d.sales.today.current), format: money, delta: deltaOf(d.sales.today, 'vs ayer'), hint: `${d.sales.todayCount} ventas hoy` },
    { label: 'Ventas del mes', icon: <ShoppingBag />, tone: 'primary', value: num(d.sales.month.current), format: money, delta: deltaOf(d.sales.month, 'vs mismo corte del mes anterior'), hint: `${d.sales.monthCount} ventas` },
  ]
  if (d.results) {
    kpis.push(
      { label: d.results.grossMarginPct === null ? 'Utilidad bruta del mes' : `Utilidad bruta del mes · margen ${pct(d.results.grossMarginPct)}`, icon: <TrendingUp />, tone: 'success', value: num(d.results.grossProfit.current), format: money, delta: deltaOf(d.results.grossProfit, 'vs mes anterior') },
      { label: 'Gastos del mes', icon: <Receipt />, tone: 'warning', value: num(d.results.expenses.current), format: money, delta: deltaOf(d.results.expenses, 'vs mes anterior', false) },
      { label: 'Resultado neto estimado', icon: <Scale />, tone: 'info', value: num(d.results.netResult.current), format: money, delta: deltaOf(d.results.netResult, 'vs mes anterior') }
    )
  } else {
    kpis.push(
      { label: 'Ticket promedio del mes', icon: <Receipt />, tone: 'info', value: num(d.sales.avgTicketMonth), format: money, hint: `${qty(d.sales.unitsMonth)} unidades vendidas` },
      { label: 'Ventas del año', icon: <TrendingUp />, tone: 'success', value: num(d.sales.year), format: money, hint: 'Desde el 1 de enero' }
    )
  }
  if (d.inventory) kpis.push({ label: 'Productos agotados', icon: <PackageX />, tone: 'danger', value: num(d.inventory.outOfStock), format: int, hint: `${int(num(d.inventory.lowStock))} bajo el mínimo · ${int(num(d.inventory.references))} referencias` })
  if (d.receivables) kpis.push({ label: 'Cartera por cobrar', icon: <HandCoins />, tone: 'primary', value: num(d.receivables.total), format: money, hint: `Vencido ${money(d.receivables.overdue)} · ${d.receivables.customers} clientes` })
  if (d.payables) kpis.push({ label: 'Cuentas por pagar', icon: <Truck />, tone: 'warning', value: num(d.payables.total), format: money, hint: `Vencido ${money(d.payables.overdue)}` })
  return (
    <motion.div className={styles.kpis} variants={staggerContainer(0.06, 0.1)} initial="initial" animate="animate">
      {kpis.map((k) => (
        <KpiCard key={k.label} {...k} />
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

function Board({ d, can }) {
  const hasSales = d.chart.some((x) => num(x.total) > 0 || num(x.previous) > 0)
  return (
    <>
      <Kpis d={d} />
      <motion.div className={styles.grid} variants={staggerContainer(0.08, 0.3)} initial="initial" animate="animate">
        <ChartCard
          title="Ventas de los últimos 30 días"
          description="Comparado con los 30 días anteriores"
          height={300}
          actions={
            can({ permission: 'reports.view' }) && (
              <Link to="/reportes" className={styles.more}>
                Ver reportes <ArrowRight size={14} />
              </Link>
            )
          }
        >
          {hasSales ? (
            <TrendChart data={d.chart.map((x) => ({ ...x, total: num(x.total), previous: num(x.previous) }))} series={[{ key: 'total', name: 'Últimos 30 días' }, { key: 'previous', name: 'Anteriores' }]} formatValue={money} formatAxis={compact} />
          ) : (
            <EmptyState icon={<LineChart />} title="Aún no hay ventas en estos días" description="Cuando vendas desde el punto de venta, aquí verás la tendencia diaria." />
          )}
        </ChartCard>
        {d.cash ? (
          <CashCard boxes={d.cash} />
        ) : (
          <Card title="Estado de cajas" animated>
            <EmptyState compact icon={<Wallet />} title="Sin acceso a cajas" description="Tu rol no incluye la consulta de cajas." />
          </Card>
        )}
      </motion.div>
      <motion.div className={styles.grid2} variants={staggerContainer(0.08, 0.4)} initial="initial" animate="animate">
        <ChartCard title="Productos más vendidos del mes" description="Ventas sin IVA, netas de devoluciones" height="auto">
          {d.topProducts.length ? <Bars items={d.topProducts.map((p) => ({ key: p.uuid, label: p.name, value: p.revenue, sub: `${qty(p.units)} unidades` }))} /> : <EmptyState compact icon={<ShoppingBag />} title="Sin ventas este mes" />}
        </ChartCard>
        <ChartCard title="Categorías con mejor rendimiento" description="Ventas sin IVA del mes" height="auto">
          {d.topCategories.length ? (
            <Bars items={d.topCategories.map((c, i) => ({ key: c.uuid ?? `none-${i}`, label: c.name, value: c.revenue, color: c.color || undefined, sub: c.marginPct !== undefined ? `Margen ${pct(c.marginPct)}` : undefined }))} />
          ) : (
            <EmptyState compact icon={<ShoppingBag />} title="Sin ventas este mes" />
          )}
        </ChartCard>
      </motion.div>
    </>
  )
}

export function DashboardPage() {
  const { user, company, branch, branches, session, can } = useAuth()
  const firstName = user?.fullName?.split(' ')[0] ?? ''
  const allowed = Boolean(company) && can({ permission: 'dashboard.view' })
  const [branchId, setBranchId] = useState('all')
  const q = useDashboard({ branchId: branchId === 'all' ? undefined : branchId }, { enabled: allowed })

  return (
    <div className={styles.dashboard}>
      <PageHeader
        eyebrow={
          <>
            <CalendarDays size={14} /> {formatLongDate()}
          </>
        }
        title={`${greeting()}, ${firstName}`}
        description={company ? `Este es el resumen de ${company.name}${branch ? ` · sucursal ${branch.name}` : ''}.` : 'Estás en la consola de plataforma de Nexoon.'}
        actions={
          allowed && branches.length > 1 ? (
            <div style={{ minWidth: 210 }}>
              <Select aria-label="Sucursal del tablero" size="sm" value={branchId} onValueChange={setBranchId} options={[{ value: 'all', label: 'Todas mis sucursales' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} />
            </div>
          ) : (
            company && (
              <Badge tone="primary" dot>
                {company.role === 'company_admin' ? 'Administrador general' : company.role}
              </Badge>
            )
          )
        }
      />

      {canAccess(session, DEV_PROGRESS_RULE) && (
        <div className={styles.dashboard__section}>
          <DevProgressWidget />
        </div>
      )}

      {company && (
        <>
          <motion.section className={styles.hero} variants={fadeUp} initial="initial" animate="animate">
            <div className={styles.hero__art} aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
            <div className={styles.hero__text}>
              <h2>Tu centro de control comercial</h2>
              <p>Ventas, utilidad, inventario, caja y cartera con datos reales, comparados con el periodo equivalente anterior. Se actualiza solo cada dos minutos.</p>
            </div>
            <div className={styles.hero__note}>
              <AlertTriangle size={16} />
              <span>Las ventas no son ganancias: el tablero siempre separa ventas, utilidad bruta y resultado neto.</span>
            </div>
          </motion.section>

          {!allowed ? (
            <Card animated>
              <EmptyState icon={<LineChart />} title="Tu rol no incluye el tablero" description="Pide a un administrador el permiso «Ver el tablero» si necesitas consultar los indicadores." />
            </Card>
          ) : q.isError ? (
            <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
          ) : !q.data ? (
            <div className={styles.kpis}>
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} height={132} radius={16} />
              ))}
            </div>
          ) : (
            <Board d={q.data} can={can} />
          )}
        </>
      )}
    </div>
  )
}
