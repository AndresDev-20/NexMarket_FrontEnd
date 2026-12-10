import { createContext, useCallback, useContext, useDeferredValue, useMemo, useState } from 'react'
import { motion } from 'motion/react'
import dayjs from 'dayjs'
import { CalendarDays, Plus, Search, ShieldCheck, ShoppingBag, Undo2, X } from 'lucide-react'
import { ModuleLayout } from '../../../app/layout/ModuleLayout'
import { Badge, Button, EmptyState, ErrorState, Skeleton, StudioDialog } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { canAccess } from '../../../lib/permissions'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useSales } from '../../sales/api/sales.api'
import { SaleDialog } from '../../sales/components/SaleDialog'
import { useReturns, useReturnsSummary, useWarranties } from '../api/returns.api'
import { ReturnDialog } from '../components/ReturnDialog'
import { ReturnFlow } from '../components/ReturnFlow'
import { WarrantyDialog } from '../components/WarrantyDialog'
import { GRADIENT, REFUND, RESOLUTION, RETURN_SECTIONS, WARRANTY_STATUS, num, qty } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'

const compact = (n) => (n >= 1e6 ? `$ ${(n / 1e6).toLocaleString('es-CO', { maximumFractionDigits: 1 })} M` : formatMoney(n))
const rowAnim = (i) => ({ initial: { opacity: 0, y: 8 }, animate: { opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }, whileHover: { y: -2 } })
const RANGES = {
  today: () => [dayjs(), dayjs()],
  week: () => [dayjs().subtract(6, 'day'), dayjs()],
  month: () => [dayjs().startOf('month'), dayjs()],
  last: () => [dayjs().subtract(1, 'month').startOf('month'), dayjs().subtract(1, 'month').endOf('month')],
}
const rangeOf = (k) => RANGES[k]().map((d) => d.format('YYYY-MM-DD'))

const DeskContext = createContext(null)
const useDesk = () => useContext(DeskContext)

/** Buscar la venta que el cliente trae (por número; por defecto las últimas). */
function SaleFinder({ open, onClose, onPick }) {
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const query = useSales({ pageSize: 8, status: 'completed', ...(search && { q: search }) }, { enabled: open })
  const rows = query.data?.data
  return (
    <StudioDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      kicker="Nueva devolución"
      kickerIcon={<Undo2 size={16} />}
      step="buscar"
      title="¿De qué venta es?"
      description="Busca el comprobante por su número (está en la tirilla, ej.: V-000123). Toda devolución queda ligada a su venta."
      asideNote="Si la venta no aparece, revisa que sea de tu sucursal y que no esté anulada."
    >
      <div className={inv.stack}>
        <label className={cat.search}>
          <Search size={17} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Número de la venta…" aria-label="Buscar venta" autoFocus />
          {q && (
            <button type="button" className={cat.search__clear} onClick={() => setQ('')} aria-label="Limpiar búsqueda">
              <X size={14} />
            </button>
          )}
        </label>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ShoppingBag />} title="No hay ventas con ese número" description="Prueba con los últimos dígitos del comprobante." />
        ) : (
          <div className={inv.docs}>
            {rows.map((x, i) => (
              <motion.button key={x.uuid} type="button" className={inv.docRow} onClick={() => onPick(x.uuid)} {...rowAnim(i)}>
                <span className={inv.docRow__icon} style={{ background: 'linear-gradient(135deg,#15803d,#22c55e)' }}>
                  <ShoppingBag size={20} />
                </span>
                <span className={inv.docRow__text}>
                  <strong>
                    {x.number} · {x.isDefaultCustomer ? 'Consumidor final' : x.customer}
                  </strong>
                  <small>
                    {formatDateTime(x.createdAt)}
                    {x.cashier && ` · ${x.cashier}`}
                  </small>
                </span>
                <span className={inv.docRow__end}>
                  <strong className="nx-num">{formatMoney(x.total)}</strong>
                  {num(x.creditTotal) > 0 && (
                    <Badge size="sm" tone="warning">
                      A crédito
                    </Badge>
                  )}
                </span>
              </motion.button>
            ))}
          </div>
        )}
      </div>
    </StudioDialog>
  )
}

/** Ventanas del módulo: buscar venta → asistente → nota; ficha de devolución, de garantía y de la venta. */
function ReturnsDesk({ children }) {
  const [view, setView] = useState(null)
  const show = useCallback((kind, props = {}) => setView({ kind, props, n: Date.now() }), [])
  const close = useCallback(() => setView(null), [])
  const api = useMemo(
    () => ({
      create: () => show('find'),
      returnSale: (uuid) => show('flow', { uuid }),
      open: (uuid) => show('return', { uuid }),
      sale: (uuid) => show('sale', { uuid }),
      warranty: (w) => show('warranty', { w }),
    }),
    [show]
  )
  const k = view?.kind
  const p = view?.props ?? {}
  return (
    <DeskContext.Provider value={api}>
      {children}
      <SaleFinder key={`f-${k === 'find' && view.n}`} open={k === 'find'} onClose={close} onPick={api.returnSale} />
      {k === 'flow' && <ReturnFlow key={view.n} saleUuid={p.uuid} onClose={close} onOpenSale={api.sale} />}
      <ReturnDialog key={`r-${p.uuid}`} uuid={k === 'return' ? p.uuid : null} onClose={close} onOpenSale={api.sale} />
      <SaleDialog key={`s-${p.uuid}`} uuid={k === 'sale' ? p.uuid : null} onClose={close} />
      {k === 'warranty' && <WarrantyDialog key={view.n} warranty={p.w} onClose={close} onOpenReturn={api.open} />}
    </DeskContext.Provider>
  )
}

function NewButton() {
  const { can } = useAuth()
  const desk = useDesk()
  if (!can({ permission: 'returns.create' })) return null
  return (
    <Button iconLeft={<Plus />} onClick={desk.create}>
      Nueva devolución
    </Button>
  )
}

/** Devoluciones: portada con lo devuelto hoy y en el mes, garantías abiertas y pestañas. */
export function ReturnsLayout() {
  const { session } = useAuth()
  const d = useReturnsSummary().data
  return (
    <ReturnsDesk>
      <ModuleLayout
        icon={Undo2}
        title="Devoluciones"
        description={`Devoluciones y cambios ligados a su venta, con reembolso en efectivo o saldo a favor, y garantías con proveedor. Plazo: ${d?.returnDays ?? '…'} días.`}
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Devoluciones' }]}
        stats={[
          { key: 'today', label: `Devuelto hoy · ${d?.todayCount ?? '…'}`, value: d ? num(d.today) : undefined, format: compact, icon: Undo2, tone: 'amber' },
          { key: 'month', label: `Este mes · ${d?.monthCount ?? '…'} devoluciones`, value: d ? num(d.month) : undefined, format: compact, icon: CalendarDays, tone: 'violet' },
          { key: 'w', label: `Garantías abiertas · ${d?.warrantiesOpen ?? '…'}`, value: d ? num(d.warrantiesValue) : undefined, format: compact, icon: ShieldCheck, tone: 'blue' },
        ]}
        sections={RETURN_SECTIONS.filter((x) => canAccess(session, x.rule)).map((x) => ({ to: x.path ? `/devoluciones/${x.path}` : '/devoluciones', label: x.label, icon: x.icon }))}
        layoutId="returns-pill"
        navLabel="Secciones de devoluciones"
        actions={<NewButton />}
      />
    </ReturnsDesk>
  )
}

const PAGE = 25

export function ReturnsPage() {
  const desk = useDesk()
  const [range, setRange] = useState('month')
  const [refund, setRefund] = useState('all')
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [page, setPage] = useState(1)
  const [from, to] = rangeOf(range)
  const query = useReturns({ page, pageSize: PAGE, from, to, ...(refund !== 'all' && { refundMethod: refund }), ...(search && { q: search }) })
  const rows = query.data?.data
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection title="Historial de devoluciones" description="Toca una devolución para ver su nota, reimprimirla o anularla el mismo día." action={<NewButton />}>
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Número DV, número de venta o motivo…" aria-label="Buscar devolución" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <Segmented
              label="Periodo"
              layoutId="returns-range"
              value={range}
              onChange={reset(setRange)}
              options={[
                { value: 'today', label: 'Hoy' },
                { value: 'week', label: '7 días' },
                { value: 'month', label: 'Este mes' },
                { value: 'last', label: 'Mes pasado' },
              ]}
            />
          </div>
        </div>
        <div className={cat.toolbar}>
          <Segmented
            label="Reembolso"
            layoutId="returns-refund"
            value={refund}
            onChange={reset(setRefund)}
            options={[
              { value: 'all', label: 'Todos' },
              { value: 'cash', label: REFUND.cash },
              { value: 'store_credit', label: REFUND.store_credit },
              { value: 'receivable', label: 'A la deuda' },
              { value: 'financier', label: 'Financiera' },
            ]}
          />
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={220} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<Undo2 />} title="No hay devoluciones con estos filtros" description="Las devoluciones que registres desde aquí o desde la ficha de una venta aparecen en esta lista." />
        ) : (
          <div className={inv.docs}>
            {rows.map((x, i) => {
              const voided = x.status === 'voided'
              return (
                <motion.button key={x.uuid} type="button" className={inv.docRow} onClick={() => desk.open(x.uuid)} {...rowAnim(i)}>
                  <span className={inv.docRow__icon} style={{ background: voided ? GRADIENT.voided : GRADIENT[x.refundMethod] }}>
                    <Undo2 size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {x.number} · {x.customer.isDefault ? 'Consumidor final' : x.customer.name}
                    </strong>
                    <small>
                      {formatDate(x.date)} · venta {x.sale.number} · {x.reason}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num" style={voided ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                      {formatMoney(x.total)}
                    </strong>
                    <Badge size="sm" tone={voided ? 'danger' : x.refundMethod === 'cash' ? 'warning' : 'info'} dot>
                      {voided ? 'Anulada' : REFUND[x.refundMethod]}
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

export function WarrantiesPage() {
  const desk = useDesk()
  const [status, setStatus] = useState('active')
  const [page, setPage] = useState(1)
  const query = useWarranties({ page, pageSize: PAGE, status })
  const rows = query.data?.data

  return (
    <SettingsSection title="Garantías con proveedor" description="Productos devueltos en garantía: envíalos al proveedor y registra cómo respondió (repuesto, nota crédito o rechazo).">
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <Segmented
            label="Estado"
            layoutId="warranty-status"
            value={status}
            onChange={(v) => (setStatus(v), setPage(1))}
            options={[
              { value: 'active', label: 'Pendientes' },
              { value: 'open', label: 'En tienda' },
              { value: 'sent', label: 'Con el proveedor' },
              { value: 'resolved', label: 'Resueltas' },
            ]}
          />
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={220} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<ShieldCheck />} title={status === 'resolved' ? 'Aún no hay garantías resueltas' : 'No hay garantías pendientes'} description="Cuando una devolución llega con el estado «Garantía», el caso aparece aquí." />
        ) : (
          <div className={inv.docs}>
            {rows.map((w, i) => (
              <motion.button key={w.uuid} type="button" className={inv.docRow} onClick={() => desk.warranty(w)} {...rowAnim(i)}>
                <span className={inv.docRow__icon} style={{ background: w.status === 'cancelled' ? GRADIENT.voided : GRADIENT.warranty }}>
                  <ShieldCheck size={20} />
                </span>
                <span className={inv.docRow__text}>
                  <strong>
                    {qty(w.quantity)} × {w.product.name}
                  </strong>
                  <small>
                    {w.supplier?.name ?? 'Sin proveedor'} · {w.saleReturn.number} del {formatDate(w.saleReturn.date)}
                  </small>
                </span>
                <span className={inv.docRow__end}>
                  <strong className="nx-num">{formatMoney(w.totalCost)}</strong>
                  <Badge size="sm" tone={WARRANTY_STATUS[w.status].tone} dot>
                    {w.status === 'resolved' ? RESOLUTION[w.resolution].label : WARRANTY_STATUS[w.status].label}
                  </Badge>
                </span>
              </motion.button>
            ))}
          </div>
        )}
        <Pager page={page} pageSize={PAGE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}
