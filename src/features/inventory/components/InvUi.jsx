// Piezas comunes del módulo Inventario: filtros segmentados, selector de sucursal, paginador y línea de tiempo del kardex.
import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight, FileText } from 'lucide-react'
import { Button, Select } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney, formatNumber } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { movementOf, num, qty } from '../labels'
import cat from '../../catalog/pages/catalog.module.css'
import s from '../pages/inventory.module.css'

export function Segmented({ options, value, onChange, layoutId, label }) {
  return (
    <div className={cat.segmented} role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={value === o.value} className={cn(cat.segmented__item, value === o.value && cat['segmented__item--active'])} onClick={() => onChange(o.value)}>
          {value === o.value && <motion.span layoutId={layoutId} className={cat.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span>
            {o.label}
            {o.count ? <em className={s.count}>{o.count}</em> : null}
          </span>
        </button>
      ))}
    </div>
  )
}

/** Sucursal a consultar: «Todas mis sucursales» o una (el valor 'all' significa todas). */
export function BranchSelect({ value, onChange, includeAll = true, label = 'Sucursal', className }) {
  const { branches } = useAuth()
  const options = [...(includeAll && branches.length > 1 ? [{ value: 'all', label: 'Todas mis sucursales' }] : []), ...branches.map((b) => ({ value: b.uuid, label: b.name }))]
  return <Select aria-label={label} size="sm" className={className} options={options} value={value} onValueChange={onChange} />
}

export function Pager({ page, pageSize, total, onPage }) {
  const pages = Math.max(1, Math.ceil(total / pageSize))
  if (pages <= 1) return null
  return (
    <nav className={cat.pager} aria-label="Paginación">
      <span className="nx-num">
        {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} de {formatNumber(total)}
      </span>
      <div>
        <Button variant="secondary" size="sm" iconLeft={<ChevronLeft />} disabled={page === 1} onClick={() => onPage(page - 1)}>
          Anterior
        </Button>
        <Button variant="secondary" size="sm" iconRight={<ChevronRight />} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Siguiente
        </Button>
      </div>
    </nav>
  )
}

/** Línea de tiempo de movimientos (kardex): entradas en verde, salidas en rojo, con saldo y documento. */
export function KardexTimeline({ rows, unit = '', showProduct = false, compact = false }) {
  return (
    <ol className={cn(s.timeline, compact && s['timeline--compact'])}>
      {rows.map((m, i) => {
        const mv = movementOf(m.type)
        const Icon = mv.icon
        const sign = m.direction > 0 ? '+' : '−'
        return (
          <motion.li key={m.uuid} className={s.tl} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }}>
            <span className={cn(s.tl__dot, s[`tone--${mv.tone}`])}>
              <Icon size={14} />
            </span>
            <div className={s.tl__body}>
              <div className={s.tl__top}>
                <strong>{mv.label}</strong>
                {m.document?.number && (
                  <span className={s.doc}>
                    <FileText size={12} /> {m.document.number}
                  </span>
                )}
                <span className={s.tl__when}>{formatDateTime(m.createdAt)}</span>
              </div>
              <small className={s.tl__meta}>
                {[showProduct && m.product?.name, m.branch?.name, m.user, m.notes].filter(Boolean).join(' · ')}
              </small>
            </div>
            <div className={s.tl__nums}>
              <strong className={cn('nx-num', m.direction > 0 ? s.in : s.out)}>
                {sign}
                {qty(m.quantity)} {!compact && unit.toLowerCase()}
              </strong>
              <small className="nx-num">
                Saldo {qty(m.balanceAfter)} · {formatMoney(num(m.unitCost), { decimals: num(m.unitCost) % 1 ? 2 : 0 })} c/u
              </small>
            </div>
          </motion.li>
        )
      })}
    </ol>
  )
}
