import { useDeferredValue, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Boxes, Search, SlidersHorizontal, X } from 'lucide-react'
import { Badge, Button, Combobox, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useCategories } from '../../catalog/api/catalog.api'
import { useStocks } from '../api/inventory.api'
import { BranchSelect, Pager, Segmented } from '../components/InvUi'
import { StockDialog } from '../components/StockDialog'
import { AdjustmentStudio } from '../components/AdjustmentStudio'
import { STOCK_STATUS, num, qty } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import s from './inventory.module.css'

const PAGE_SIZE = 24
const STATUS = [
  { value: 'all', label: 'Todos' },
  { value: 'low', label: 'Bajo mínimo' },
  { value: 'out', label: 'Agotados' },
  { value: 'over', label: 'Sobre máximo' },
]

function StockCard({ row, index, onOpen }) {
  const q = num(row.quantity)
  const min = row.minQty === null ? null : num(row.minQty)
  const max = row.maxQty === null ? null : num(row.maxQty)
  const top = Math.max(max ?? 0, (min ?? 0) * 2, q, 1)
  const st = STOCK_STATUS[row.status]
  return (
    <motion.button
      type="button"
      layout
      className={cn(s.stock, s[`stock--${row.status}`])}
      onClick={() => onOpen(row)}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 11) * 0.03, duration: 0.3, ease: EASE } }}
      whileHover={{ y: -3 }}
      aria-label={`${row.product.name}: ${qty(q)} ${row.product.unit}`}
    >
      <div className={s.stock__head}>
        <div>
          <strong>{row.product.name}</strong>
          <small>
            {row.product.sku}
            {row.category ? ` · ${row.category.name}` : ''}
          </small>
        </div>
        <Badge size="sm" tone={st.tone}>
          {st.label}
        </Badge>
      </div>
      <div className={s.stock__qty}>
        <strong className={cn('nx-num', q <= 0 && s.out)}>{qty(q)}</strong>
        <span>{row.product.unit.toLowerCase()}</span>
      </div>
      <div className={s.level} aria-hidden="true">
        <motion.span className={cn(s.level__fill, row.status === 'low' && s['level__fill--low'], row.status === 'out' && s['level__fill--out'])} initial={{ scaleX: 0 }} animate={{ scaleX: q > 0 ? Math.min(q / top, 1) : 1 }} transition={{ duration: 0.6, ease: EASE }} />
        {min !== null && <span className={s.level__min} style={{ left: `${Math.min((min / top) * 100, 100)}%` }} />}
      </div>
      <div className={s.stock__foot}>
        <span>
          Mín. <strong className="nx-num">{min === null ? '—' : qty(min)}</strong> · Máx. <strong className="nx-num">{max === null ? '—' : qty(max)}</strong>
        </span>
        <strong className="nx-num">{formatMoney(row.value)}</strong>
      </div>
    </motion.button>
  )
}

export function StocksPage() {
  const { branch, can } = useAuth()
  const categories = useCategories()
  const [branchId, setBranchId] = useState(branch?.uuid ?? 'all')
  const [status, setStatus] = useState('all')
  const [categoryId, setCategoryId] = useState('all')
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState(null)
  const [adjust, setAdjust] = useState(null)
  const params = { page, pageSize: PAGE_SIZE, status, ...(branchId !== 'all' && { branchId }), ...(categoryId !== 'all' && { categoryId }), ...(search && { q: search }) }
  const query = useStocks(params)
  const rows = query.data?.data
  const total = query.data?.meta.total ?? 0
  const catOptions = useMemo(() => [{ value: 'all', label: 'Todas las categorías' }, ...(categories.data ?? []).filter((c) => c.isActive).map((c) => ({ value: c.uuid, label: c.fullName }))], [categories.data])
  const reset = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection
      title="Existencias"
      description="Lo que hay en cada sucursal, valorizado al costo promedio. Toca un producto para ver su detalle, mínimo y máximo."
      action={
        can({ permission: 'inventory.adjust' }) && (
          <Button iconLeft={<SlidersHorizontal />} onClick={() => setAdjust({ product: null })}>
            Nuevo ajuste
          </Button>
        )
      }
    >
      <div className={s.stack}>
        <div className={cat.toolbar}>
          <label className={cat.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => reset(setQ)(e.target.value)} placeholder="Buscar por nombre o SKU…" aria-label="Buscar en existencias" />
            {q && (
              <button type="button" className={cat.search__clear} onClick={() => reset(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <div className={cat.toolbar__right}>
            <BranchSelect value={branchId} onChange={reset(setBranchId)} className={s.branchSelect} />
            <Combobox options={catOptions} value={categoryId} onValueChange={reset(setCategoryId)} searchPlaceholder="Buscar categoría…" className={s.branchSelect} />
          </div>
        </div>
        <Segmented options={STATUS} value={status} onChange={reset(setStatus)} layoutId="stock-status" label="Estado de las existencias" />

        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <div className={s.grid}>
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} height={170} radius={16} />
            ))}
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Boxes />} title={status === 'all' && !search ? 'Aún no hay productos con inventario' : 'Nada coincide con el filtro'} description="Los productos con «Controla inventario» aparecen aquí con sus existencias por sucursal." />
        ) : (
          <motion.div className={s.grid} layout>
            <AnimatePresence mode="popLayout">
              {rows.map((r, i) => (
                <StockCard key={r.product.uuid} row={r} index={i} onOpen={setOpen} />
              ))}
            </AnimatePresence>
          </motion.div>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
      </div>
      <StockDialog key={open?.product.uuid ?? 'none'} row={open} branchId={branchId === 'all' ? branch?.uuid : branchId} onClose={() => setOpen(null)} onAdjust={(p) => setAdjust({ product: p })} />
      <AdjustmentStudio key={adjust ? `adj-${adjust.product?.uuid ?? 'new'}` : 'closed'} open={Boolean(adjust)} initialProduct={adjust?.product} onOpenChange={(o) => !o && setAdjust(null)} />
    </SettingsSection>
  )
}
