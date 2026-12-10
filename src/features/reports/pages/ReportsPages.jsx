import { useState } from 'react'
import { motion } from 'motion/react'
import { AlertTriangle, BarChart3, CheckCircle2, CircleAlert, ShieldCheck, XCircle } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, ChartCard, EmptyState, ErrorState, Skeleton, TrendChart } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection, Notice } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { AgingBar } from '../../purchases/components/StatementDialog'
import { AGING_COLORS as AP_COLORS } from '../../purchases/labels'
import { AGING_COLORS as AR_COLORS } from '../../receivables/labels'
import { useBalancesReport, useBreakdownReport, useCashReport, useIncomeReport, useInventoryReport, useProductsReport, usePurchasesReport, useReconciliation, useSalesReport } from '../api/reports.api'
import { Bars, Delta, ReportFilters, ReportTable, Stat } from '../components/ReportUi'
import { useReportParams } from '../components/useReportParams'
import { REPORT_SECTIONS, compact, num, pct, qty } from '../labels'
import s from '../components/reports.module.css'

const money = (v) => formatMoney(v)

/** Estado común de carga/error para cada pestaña. */
function Load({ q, children, height = 320 }) {
  if (q.isError) return <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
  if (!q.data) return <Skeleton height={height} radius={16} />
  return children(q.data)
}

export function ReportsLayout() {
  const { session } = useAuth()
  return (
    <ModuleLayout
      icon={BarChart3}
      title="Reportes"
      description="Ventas, resultados, productos, cartera, inventario y conciliaciones con datos reales, comparados con el periodo equivalente y listos para Excel o PDF."
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Reportes' }]}
      sections={REPORT_SECTIONS.filter((x) => canAccess(session, x.rule)).map((x) => ({ to: x.path ? `/reportes/${x.path}` : '/reportes', label: x.label, icon: x.icon }))}
      layoutId="reports-pill"
      navLabel="Secciones de reportes"
    />
  )
}

// ---------------------------------------------------------------------------
// Ventas
// ---------------------------------------------------------------------------
export function SalesReportPage() {
  const rp = useReportParams()
  const [group, setGroup] = useState('auto')
  const q = useSalesReport({ ...rp.params, ...(group !== 'auto' && { groupBy: group }) })
  return (
    <SettingsSection title="Ventas por periodo" description="Lo cobrado (con IVA) y lo que queda después de devoluciones, comparado con el periodo equivalente anterior.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="sales" extra={group !== 'auto' ? { groupBy: group } : undefined} previous={q.data?.previous} />
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Stat i={0} dark label="Ventas (cobrado)" value={r.totals.sales.current} delta={r.totals.sales.changePct} />
                <Stat i={1} label="Menos devoluciones" value={r.totals.net.current} delta={r.totals.net.changePct} />
                <Stat i={2} label="N.º de ventas" value={r.totals.count.current} format={(v) => Math.round(v).toLocaleString('es-CO')} delta={r.totals.count.changePct} />
                <Stat i={3} label="Ticket promedio" value={r.totals.avgTicket.current} delta={r.totals.avgTicket.changePct} />
              </div>
              <ChartCard
                title="Tendencia"
                description={`${formatDate(r.from)} – ${formatDate(r.to)} contra ${formatDate(r.previous.from)} – ${formatDate(r.previous.to)}`}
                height={320}
                actions={
                  <Segmented
                    label="Agrupar"
                    layoutId="rep-group"
                    value={group}
                    onChange={setGroup}
                    options={[
                      { value: 'auto', label: 'Auto' },
                      { value: 'day', label: 'Día' },
                      { value: 'week', label: 'Semana' },
                      { value: 'month', label: 'Mes' },
                    ]}
                  />
                }
              >
                {r.series.some((x) => num(x.total) > 0 || num(x.previous) > 0) ? (
                  <TrendChart data={r.series.map((x) => ({ ...x, total: num(x.total), previous: num(x.previous) }))} series={[{ key: 'total', name: 'Periodo' }, { key: 'previous', name: 'Anterior' }]} formatValue={money} formatAxis={compact} />
                ) : (
                  <EmptyState icon={<BarChart3 />} title="Sin ventas en estos periodos" description="Cambia el periodo o la sucursal para ver la tendencia." />
                )}
              </ChartCard>
              <div className={s.tiles}>
                <Stat i={0} label="Base sin IVA" value={r.totals.subtotal} />
                <Stat i={1} label="IVA generado" value={r.totals.tax} />
                <Stat i={2} label="Vendido a crédito" value={r.totals.credit} />
                <Stat i={3} label={`Devoluciones · ${r.totals.returnsCount}`} value={r.totals.returns} />
              </div>
              <Notice icon={<AlertTriangle size={16} />}>Las ventas no son ganancia: la utilidad está en la pestaña «Resultados».</Notice>
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Resultados (estado de resultados por niveles)
// ---------------------------------------------------------------------------
function PlRow({ label, cur, prev, kind, showDelta = true }) {
  const c = num(cur)
  const p = num(prev)
  const change = p ? ((c - p) / Math.abs(p)) * 100 : null
  return (
    <motion.div className={cn(s.pl__row, kind && s[`pl__row--${kind}`])} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0, transition: { ease: EASE } }}>
      <span>{label}</span>
      <strong className={cn(s.right, c < 0 && s.neg)}>{money(cur)}</strong>
      <span className={cn(s.right, p < 0 && s.neg)} style={{ opacity: 0.75 }}>
        {money(prev)}
      </span>
      <span className={s.right}>{showDelta && <Delta value={change === null ? null : Math.round(change * 10) / 10} emptyLabel="—" positiveIsGood={kind !== 'minus'} />}</span>
    </motion.div>
  )
}

export function IncomeReportPage() {
  const rp = useReportParams()
  const q = useIncomeReport(rp.params)
  return (
    <SettingsSection title="Estado de resultados" description="Cada nivel por separado: ventas netas, utilidad bruta, utilidad operativa y resultado neto estimado.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="income" previous={q.data?.previous} />
        <Load q={q}>
          {(r) => {
            const c = r.current
            const b = r.before
            const prevExp = (code) => b.expensesByAccount.find((x) => x.code === code)?.amount ?? 0
            const prevOther = (k) => b.otherResults.find((x) => x.key === k)?.amount ?? 0
            return (
              <>
                <div className={s.tiles}>
                  <Stat i={0} label="Ventas netas" value={c.netSales} />
                  <Stat i={1} label={c.grossMarginPct === null ? 'Utilidad bruta' : `Utilidad bruta · margen ${pct(c.grossMarginPct)}`} value={c.grossProfit} />
                  <Stat i={2} label="Utilidad operativa" value={c.operatingProfit} />
                  <Stat i={3} dark label={c.netMarginPct === null ? 'Resultado neto estimado' : `Resultado neto estimado · ${pct(c.netMarginPct)}`} value={c.netResult} />
                </div>
                <div className={s.pl}>
                  <div className={cn(s.pl__row, s['pl__row--head'])}>
                    <span>Concepto</span>
                    <span className={s.right}>Periodo</span>
                    <span className={s.right}>Anterior</span>
                    <span className={s.right}>Var.</span>
                  </div>
                  <PlRow label="Ventas brutas (sin IVA)" cur={c.grossSales} prev={b.grossSales} />
                  <PlRow label="(−) Devoluciones" cur={c.returns} prev={b.returns} kind="minus" />
                  <PlRow label="Ventas netas" cur={c.netSales} prev={b.netSales} kind="level" />
                  <PlRow label="(−) Costo de ventas" cur={c.costOfSales} prev={b.costOfSales} kind="minus" />
                  <PlRow label="Utilidad bruta" cur={c.grossProfit} prev={b.grossProfit} kind="level" />
                  {c.expensesByAccount.map((e) => (
                    <PlRow key={e.code} label={`(−) ${e.name}`} cur={e.amount} prev={prevExp(e.code)} kind="minus" />
                  ))}
                  <PlRow label="Utilidad operativa" cur={c.operatingProfit} prev={b.operatingProfit} kind="level" />
                  {c.otherResults.map((o) => (
                    <PlRow key={o.key} label={`(−) ${o.label}`} cur={o.amount} prev={prevOther(o.key)} kind="minus" />
                  ))}
                  <PlRow label="Resultado neto estimado" cur={c.netResult} prev={b.netResult} kind="final" />
                </div>
                <Notice icon={<AlertTriangle size={16} />}>{r.note}</Notice>
              </>
            )
          }}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Productos
// ---------------------------------------------------------------------------
export function ProductsReportPage() {
  const rp = useReportParams()
  const { can } = useAuth()
  const fin = can({ permission: 'reports.financial' })
  const [sort, setSort] = useState('revenue')
  const [order, setOrder] = useState('desc')
  const q = useProductsReport({ ...rp.params, sort, order, limit: 50 })
  const cols = [
    { key: 'name', header: 'Producto', render: (r) => (<><strong>{r.name}</strong><span className={s.sub}>{[r.sku, r.category].filter(Boolean).join(' · ')}</span></>) },
    { key: 'units', header: 'Unidades', right: true, render: (r) => qty(r.units) },
    { key: 'revenue', header: 'Ventas sin IVA', right: true, render: (r) => money(r.revenue) },
    ...(fin
      ? [
          { key: 'cost', header: 'Costo', right: true, render: (r) => money(r.cost) },
          { key: 'margin', header: 'Margen', right: true, render: (r) => <span className={num(r.margin) < 0 ? s.neg : undefined}>{money(r.margin)}</span> },
          { key: 'marginPct', header: 'Margen %', right: true, render: (r) => <Badge size="sm" tone={num(r.marginPct) < 0 ? 'danger' : num(r.marginPct) < 15 ? 'warning' : 'success'}>{pct(r.marginPct)}</Badge> },
        ]
      : []),
  ]
  return (
    <SettingsSection title="Productos" description="Ventas netas de devoluciones por producto: los que más y menos se venden, su margen y lo que no se mueve.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="products" extra={{ sort, order, limit: 50 }} />
        <div className={s.filters} style={{ boxShadow: 'none' }}>
          <Segmented label="Ordenar por" layoutId="rep-psort" value={sort} onChange={setSort} options={[{ value: 'revenue', label: 'Ventas' }, { value: 'units', label: 'Unidades' }, ...(fin ? [{ value: 'margin', label: 'Margen' }, { value: 'marginPct', label: 'Margen %' }] : [])]} />
          <Segmented label="Orden" layoutId="rep-porder" value={order} onChange={setOrder} options={[{ value: 'desc', label: 'Más' }, { value: 'asc', label: 'Menos' }]} />
        </div>
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Stat i={0} label="Referencias vendidas" value={r.totals.references} format={(v) => Math.round(v).toLocaleString('es-CO')} />
                <Stat i={1} label="Unidades" value={r.totals.units} format={(v) => qty(v)} />
                <Stat i={2} label="Ventas sin IVA" value={r.totals.revenue} />
                {fin ? <Stat i={3} dark label={r.totals.marginPct === null ? 'Margen' : `Margen · ${pct(r.totals.marginPct)}`} value={r.totals.margin} /> : <Stat i={3} label="Sin movimiento" value={r.stale.length} format={(v) => Math.round(v).toLocaleString('es-CO')} />}
              </div>
              <ReportTable columns={cols} rows={r.products} />
              <ChartCard title="Sin movimiento" description="Con existencias y sin ninguna venta en el periodo (mayor valor primero)" height="auto" animated={false}>
                <ReportTable
                  columns={[
                    { key: 'name', header: 'Producto', render: (x) => (<><strong>{x.name}</strong><span className={s.sub}>{[x.sku, x.category].filter(Boolean).join(' · ')}</span></>) },
                    { key: 'quantity', header: 'Existencias', right: true, render: (x) => qty(x.quantity) },
                    { key: 'value', header: 'Valor al costo', right: true, render: (x) => money(x.value) },
                    { key: 'last', header: 'Último movimiento', right: true, render: (x) => (x.lastMovementAt ? formatDate(x.lastMovementAt) : '—') },
                  ]}
                  rows={r.stale}
                  empty="Todo lo que tiene existencias se vendió en el periodo."
                />
              </ChartCard>
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Categorías, empleados y sucursales
// ---------------------------------------------------------------------------
export function BreakdownReportPage() {
  const rp = useReportParams()
  const { can } = useAuth()
  const fin = can({ permission: 'reports.financial' })
  const q = useBreakdownReport(rp.params)
  const margin = fin ? [{ key: 'marginPct', header: 'Margen %', right: true, render: (r) => pct(r.marginPct) }] : []
  return (
    <SettingsSection title="Categorías, equipo y sucursales" description="Dónde se vende: participación de cada categoría, cajero y sucursal en las ventas netas (sin IVA).">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="breakdown" />
        <Load q={q}>
          {(r) => (
            <>
              <div className={s.grid2}>
                <ChartCard title="Categorías" description={`Ventas netas ${money(r.revenue)}`} height="auto">
                  {r.categories.length ? <Bars items={r.categories.map((c) => ({ key: c.category.uuid ?? 'none', label: c.category.name, value: c.revenue, sub: `${pct(c.sharePct)} del total${fin ? ` · margen ${pct(c.marginPct)}` : ''}`, color: c.category.color || undefined }))} /> : <EmptyState compact icon={<BarChart3 />} title="Sin ventas en el periodo" />}
                </ChartCard>
                <ChartCard title="Sucursales" description="Ventas netas por sucursal" height="auto">
                  {r.branches.length ? <Bars items={r.branches.map((b) => ({ key: b.branch.uuid, label: b.branch.name, value: b.revenue, sub: `${b.sales} ventas · ${pct(b.sharePct)}` }))} /> : <EmptyState compact icon={<BarChart3 />} title="Sin ventas en el periodo" />}
                </ChartCard>
              </div>
              <ReportTable
                columns={[
                  { key: 'name', header: 'Empleado' },
                  { key: 'sales', header: 'Ventas', right: true },
                  { key: 'avgTicket', header: 'Ticket promedio', right: true, render: (x) => money(x.avgTicket) },
                  { key: 'units', header: 'Unidades', right: true, render: (x) => qty(x.units) },
                  { key: 'revenue', header: 'Ventas sin IVA', right: true, render: (x) => money(x.revenue) },
                  ...margin,
                  { key: 'sharePct', header: 'Participación', right: true, render: (x) => pct(x.sharePct) },
                ]}
                rows={r.employees}
                rowKey={(x, i) => `${x.name}-${i}`}
              />
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Compras y cartera
// ---------------------------------------------------------------------------
function AgingCard({ title, data, kind }) {
  if (!data) return null
  return (
    <ChartCard title={title} description={`Total ${money(data.total)} · vencido ${money(data.overdue)}`} height="auto">
      <div className={s.stack}>
        {num(data.total) > 0 && <AgingBar aging={data.aging} buckets={data.buckets} colors={kind === 'ar' ? AR_COLORS : AP_COLORS} />}
        <ReportTable
          columns={[
            { key: 'name', header: kind === 'ar' ? 'Cliente' : 'Proveedor' },
            { key: 'balance', header: 'Saldo', right: true, render: (x) => money(x.balance) },
            { key: 'overdue', header: 'Vencido', right: true, render: (x) => <span className={num(x.overdue) > 0 ? s.neg : undefined}>{money(x.overdue)}</span> },
          ]}
          rows={data.top}
          rowKey={(x, i) => `${x.name}-${i}`}
          empty={kind === 'ar' ? 'Nadie le debe.' : 'No le debe a ningún proveedor.'}
        />
      </div>
    </ChartCard>
  )
}

export function BalancesReportPage() {
  const rp = useReportParams()
  const purchases = usePurchasesReport(rp.params)
  const balances = useBalancesReport({})
  return (
    <SettingsSection title="Compras y cartera" description="Compras por proveedor en el periodo y, a hoy, lo que le deben y lo que debe, por edades.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="purchases" />
        <Load q={purchases} height={200}>
          {(r) => (
            <ChartCard title="Compras por proveedor" description={`${r.receipts} recepciones · ${money(r.total)}`} height="auto">
              {r.suppliers.length ? <Bars items={r.suppliers.slice(0, 12).map((x) => ({ key: x.supplier.uuid, label: x.supplier.name, value: x.total, sub: `${x.receipts} recepciones · ${pct(x.sharePct)}` }))} /> : <EmptyState compact icon={<BarChart3 />} title="Sin compras recibidas en el periodo" />}
            </ChartCard>
          )}
        </Load>
        <ReportFilters rp={rp} kind="balances" noPeriod noBranch />
        <Load q={balances} height={260}>
          {(r) => (
            <div className={s.grid2}>
              <AgingCard title="Cuentas por cobrar" data={r.receivables} kind="ar" />
              <AgingCard title="Cuentas por pagar" data={r.payables} kind="ap" />
            </div>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Inventario y caja
// ---------------------------------------------------------------------------
export function InventoryCashReportPage() {
  const rp = useReportParams()
  const { can } = useAuth()
  const inv = useInventoryReport({ branchId: rp.params.branchId })
  const cash = useCashReport(rp.params)
  return (
    <SettingsSection title="Inventario y caja" description="Valor del inventario al costo promedio y diferencias de los arqueos de caja.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="inventory" noPeriod />
        <Load q={inv} height={220}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Stat i={0} dark label="Valor del inventario" value={can({ permission: 'reports.financial' }) || can({ permission: 'inventory.view' }) ? r.value : null} />
                <Stat i={1} label="Referencias" value={r.references} format={(v) => Math.round(v).toLocaleString('es-CO')} />
                <Stat i={2} label="Agotadas" value={r.outOfStock} format={(v) => Math.round(v).toLocaleString('es-CO')} />
                <Stat i={3} label="Bajo mínimo" value={r.lowStock} format={(v) => Math.round(v).toLocaleString('es-CO')} />
              </div>
              <ChartCard title="Valor por categoría" description={`${qty(r.units)} unidades en existencia`} height="auto">
                {r.byCategory.length ? <Bars items={r.byCategory.map((c, i) => ({ key: c.category?.uuid ?? i, label: c.category?.name ?? 'Sin categoría', value: c.value, sub: `${c.references} referencias · ${qty(c.units)} und.`, color: c.category?.color || undefined }))} /> : <EmptyState compact icon={<BarChart3 />} title="Sin existencias" />}
              </ChartCard>
            </>
          )}
        </Load>
        <ReportFilters rp={rp} kind="cash" />
        <Load q={cash} height={220}>
          {(r) => (
            <>
              <div className={s.tiles}>
                <Stat i={0} label="Turnos cerrados" value={r.sessions} format={(v) => Math.round(v).toLocaleString('es-CO')} hint={`${r.withDifference} con diferencia`} />
                <Stat i={1} label="Sobrantes" value={r.over} />
                <Stat i={2} label="Faltantes" value={r.short} />
                <Stat i={3} dark label="Neto" value={r.net} />
              </div>
              <ReportTable
                columns={[
                  { key: 'number', header: 'Turno', render: (x) => (<><strong>{x.number}</strong><span className={s.sub}>{formatDateTime(x.closedAt)}</span></>) },
                  { key: 'register', header: 'Caja', render: (x) => (<>{x.register}<span className={s.sub}>{x.branch}</span></>) },
                  { key: 'cashier', header: 'Cajero' },
                  { key: 'expected', header: 'Esperado', right: true, render: (x) => money(x.expected) },
                  { key: 'counted', header: 'Contado', right: true, render: (x) => money(x.counted) },
                  { key: 'difference', header: 'Diferencia', right: true, render: (x) => <Badge size="sm" tone={num(x.difference) === 0 ? 'success' : num(x.difference) > 0 ? 'info' : 'danger'}>{money(x.difference)}</Badge> },
                ]}
                rows={r.rows}
                empty="No hay turnos cerrados en el periodo."
              />
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}

// ---------------------------------------------------------------------------
// Conciliaciones
// ---------------------------------------------------------------------------
export function ReconciliationPage() {
  const rp = useReportParams()
  const q = useReconciliation({})
  return (
    <SettingsSection title="Conciliaciones" description="El libro interno contra los documentos, a hoy. Si algo no cuadra, aquí aparece la diferencia.">
      <div className={s.stack}>
        <ReportFilters rp={rp} kind="reconciliation" noPeriod noBranch />
        <Load q={q}>
          {(r) => (
            <>
              <motion.div className={cn(s.stat, s['stat--dark'])} initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }}>
                <small>Estado general a {formatDate(r.asOf)}</small>
                <strong style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  {r.ok ? <CheckCircle2 color="#4ade80" /> : <CircleAlert color="#fbbf24" />}
                  {r.ok ? 'Todo cuadra' : 'Hay diferencias por revisar'}
                </strong>
                <small>
                  Libro {r.balanced ? 'cuadrado' : 'DESCUADRADO'}: débitos {money(r.totalDebit)} = créditos {money(r.totalCredit)}
                </small>
              </motion.div>
              {r.checks.map((c, i) => (
                <motion.div key={c.key} className={s.check} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 * i, ease: EASE } }}>
                  <span className={s.check__icon} style={{ background: c.ok ? 'linear-gradient(135deg,#15803d,#22c55e)' : 'linear-gradient(135deg,#b91c1c,#f87171)' }}>
                    {c.ok ? <ShieldCheck size={20} /> : <XCircle size={20} />}
                  </span>
                  <span className={s.check__body}>
                    <strong>{c.label}</strong>
                    <small>{c.ok ? `Cuadra con ${c.documentsLabel.toLowerCase()}.` : c.hint}</small>
                  </span>
                  <span className={s.check__nums}>
                    <span>Libro</span>
                    <span>Documentos</span>
                    <span>Diferencia</span>
                    <strong>{money(c.book)}</strong>
                    <strong>{money(c.documents)}</strong>
                    <strong className={num(c.difference) !== 0 ? s.neg : undefined}>{money(c.difference)}</strong>
                  </span>
                </motion.div>
              ))}
            </>
          )}
        </Load>
      </div>
    </SettingsSection>
  )
}
