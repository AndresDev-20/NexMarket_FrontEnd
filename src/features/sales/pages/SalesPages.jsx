import { useDeferredValue, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import dayjs from 'dayjs'
import { Ban, Receipt, Search, ShoppingCart, TrendingUp, Wallet, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useSales, useSalesSummary } from '../api/sales.api'
import { SaleDialog } from '../components/SaleDialog'
import { SALES_SECTIONS } from '../sections'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'
import s from './sales.module.css'

const compact = (n) => (n >= 1e6 ? `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : formatMoney(n))
const RANGES = {
  today: () => [dayjs(), dayjs()],
  yesterday: () => [dayjs().subtract(1, 'day'), dayjs().subtract(1, 'day')],
  week: () => [dayjs().subtract(6, 'day'), dayjs()],
  month: () => [dayjs().startOf('month'), dayjs()],
}
const rangeOf = (k) => RANGES[k]().map((d) => d.format('YYYY-MM-DD'))

/** Ventas: portada con las cifras de hoy + historial de comprobantes. */
export function SalesLayout() {
  const today = useSalesSummary({}).data
  const month = useSalesSummary((([from, to]) => ({ from, to }))(rangeOf('month'))).data
  const { can } = useAuth()
  return (
    <ModuleLayout
      icon={Receipt}
      title="Ventas"
      description="Cada venta del punto de venta con su comprobante interno: productos, pagos, cambio y quién la hizo."
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Ventas' }]}
      stats={[
        { key: 'today', label: `Vendido hoy · ${today?.count ?? '…'} ventas`, value: today ? Number(today.total) : undefined, format: compact, icon: TrendingUp, tone: 'green' },
        { key: 'avg', label: 'Ticket promedio hoy', value: today ? Number(today.averageTicket) : undefined, format: compact, icon: ShoppingCart, tone: 'blue' },
        { key: 'month', label: 'Vendido este mes', value: month ? Number(month.total) : undefined, format: compact, icon: Wallet, tone: 'violet' },
        { key: 'void', label: 'Anuladas hoy', value: today?.voided, icon: Ban, tone: 'amber' },
      ]}
      sections={SALES_SECTIONS.map((x) => ({ to: '/ventas', label: x.label, icon: x.icon }))}
      layoutId="sales-pill"
      navLabel="Secciones de ventas"
      actions={
        can({ permission: 'sales.create' }) && (
          <Link to="/pos" style={{ textDecoration: 'none' }}>
            <Button iconLeft={<ShoppingCart />}>Abrir POS</Button>
          </Link>
        )
      }
    />
  )
}

const PAGE = 25

export function SalesPage() {
  const [range, setRange] = useState('today')
  const [status, setStatus] = useState('all')
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [from, to] = rangeOf(range)
  const query = useSales({ page, pageSize: PAGE, from, to, ...(status !== 'all' && { status }), ...(search && { q: search }) })
  const rows = query.data?.data
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }
  return (
    <SettingsSection title="Historial de ventas" description="Toca una venta para ver su comprobante, reimprimirlo o anularla (solo el mismo día con el turno abierto).">
      <div className={s.stack}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Número de la venta (V-000123)…" aria-label="Buscar venta" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Periodo"
              layoutId="sales-range"
              value={range}
              onChange={reset(setRange)}
              options={[
                { value: 'today', label: 'Hoy' },
                { value: 'yesterday', label: 'Ayer' },
                { value: 'week', label: '7 días' },
                { value: 'month', label: 'Este mes' },
              ]}
            />
            <Segmented
              label="Estado"
              layoutId="sales-status"
              value={status}
              onChange={reset(setStatus)}
              options={[
                { value: 'all', label: 'Todas' },
                { value: 'completed', label: 'Completadas' },
                { value: 'voided', label: 'Anuladas' },
              ]}
            />
          </div>
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={220} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Receipt />} title="No hay ventas en este periodo" description="Las ventas del POS aparecen aquí con su comprobante." />
        ) : (
          <div className={inv.docs}>
            {rows.map((x, i) => {
              const voided = x.status === 'voided'
              return (
                <motion.button key={x.uuid} type="button" className={inv.docRow} onClick={() => setOpen(x.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={inv.docRow__icon} style={{ background: voided ? 'linear-gradient(135deg,#64748b,#94a3b8)' : 'linear-gradient(135deg,#15803d,#22c55e)' }}>
                    <Receipt size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {x.number} · {x.isDefaultCustomer ? 'Consumidor final' : x.customer}
                    </strong>
                    <small>
                      {new Date(x.createdAt).toLocaleString('es-CO', { day: '2-digit', month: '2-digit', hour: 'numeric', minute: '2-digit' })} · {x.cashier}
                      {x.seller && x.seller !== x.cashier && ` · vendió ${x.seller}`}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className={cn('nx-num', voided && s.strike)}>{formatMoney(x.total)}</strong>
                    {x.financing && (
                      <small className={cn('nx-num', s.finTotal)} style={{ '--fin': x.financing.color }} title="Total que paga el cliente con el recargo de la financiera (no es venta ni ganancia de la tienda)">
                        Con {x.financing.financier}: {formatMoney(x.financing.totalWithSurcharge)}
                      </small>
                    )}
                    <Badge size="sm" tone={voided ? 'danger' : x.financing ? 'info' : Number(x.creditTotal) > 0 ? 'warning' : 'success'} dot>
                      {voided ? 'Anulada' : x.financing ? 'Financiera' : Number(x.creditTotal) > 0 ? 'Crédito' : 'Pagada'}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
      <SaleDialog key={open ?? 'none'} uuid={open} onClose={() => setOpen(null)} />
    </SettingsSection>
  )
}
