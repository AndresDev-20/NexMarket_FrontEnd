import { useState } from 'react'
import { motion } from 'motion/react'
import { FileSpreadsheet, FileText, Minus, TrendingDown, TrendingUp } from 'lucide-react'
import { AnimatedNumber, Button, Input, Select, toast } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Segmented } from '../../inventory/components/InvUi'
import { downloadReport } from '../api/reports.api'
import { QUICK, num } from '../labels'
import s from './reports.module.css'

/** Barra de filtros: periodo, fechas, sucursal, comparación y exportar. */
export function ReportFilters({ rp, kind, extra, previous, noPeriod = false, noBranch = false }) {
  const { branches, can } = useAuth()
  const [busy, setBusy] = useState(null)
  const go = async (format) => {
    setBusy(format)
    try {
      await downloadReport(kind, { ...rp.params, ...extra }, format)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className={s.filters}>
      {!noPeriod && (
        <>
          <Segmented label="Periodo" layoutId={`rep-quick-${kind}`} value={rp.quick} onChange={rp.setQuick} options={[...QUICK.map((x) => ({ value: x.value, label: x.label })), ...(rp.quick === 'custom' ? [{ value: 'custom', label: 'Fechas' }] : [])]} />
          <div className={s.filters__dates}>
            <Input aria-label="Desde" type="date" size="sm" value={rp.params.from ?? ''} max={rp.params.to} onChange={(e) => e.target.value && rp.setRange(e.target.value, rp.params.to)} />
            <span>a</span>
            <Input aria-label="Hasta" type="date" size="sm" value={rp.params.to ?? ''} min={rp.params.from} onChange={(e) => e.target.value && rp.setRange(rp.params.from, e.target.value)} />
          </div>
        </>
      )}
      {previous && <span className={s.compare}>Comparado con {formatDate(previous.from)} – {formatDate(previous.to)}</span>}
      <div className={s.filters__end}>
        {!noBranch && branches.length > 1 && (
          <div style={{ minWidth: 190 }}>
            <Select aria-label="Sucursal" size="sm" options={[{ value: 'all', label: 'Todas mis sucursales' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} value={rp.params.branchId ?? 'all'} onValueChange={rp.setBranch} />
          </div>
        )}
        {kind && can({ permission: 'reports.export' }) && (
          <>
            <Button size="sm" variant="secondary" iconLeft={<FileSpreadsheet />} loading={busy === 'xlsx'} onClick={() => go('xlsx')}>
              Excel
            </Button>
            <Button size="sm" variant="secondary" iconLeft={<FileText />} loading={busy === 'pdf'} onClick={() => go('pdf')}>
              PDF
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

/** Variación porcentual contra el periodo equivalente (verde si mejora). */
export function Delta({ value, positiveIsGood = true, label, emptyLabel = 'Sin datos del periodo anterior' }) {
  if (value === null || value === undefined) return <span className={cn(s.delta, s['delta--flat'])}>{emptyLabel}</span>
  const up = value > 0
  const flat = value === 0
  const good = positiveIsGood ? up : !up
  const Icon = flat ? Minus : up ? TrendingUp : TrendingDown
  return (
    <span className={cn(s.delta, flat ? s['delta--flat'] : good ? s['delta--up'] : s['delta--down'])}>
      <Icon size={13} />
      {Math.abs(value).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %{label && <span style={{ fontWeight: 400, color: 'var(--nx-text-muted)' }}> {label}</span>}
    </span>
  )
}

/** Cifra destacada con número animado. */
export function Stat({ label, value, format = (v) => formatMoney(v), delta, positiveIsGood, dark, hint, i = 0 }) {
  return (
    <motion.div className={cn(s.stat, dark && s['stat--dark'])} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, ease: EASE } }}>
      <small>{label}</small>
      <strong>{value === null || value === undefined ? '—' : <AnimatedNumber value={num(value)} format={format} />}</strong>
      {delta !== undefined ? <Delta value={delta} positiveIsGood={positiveIsGood} label="vs anterior" /> : hint && <small>{hint}</small>}
    </motion.div>
  )
}

/** Barras horizontales animadas (participación). */
export function Bars({ items, format = (v) => formatMoney(v) }) {
  const max = Math.max(1, ...items.map((x) => num(x.value)))
  return (
    <div className={s.bars}>
      {items.map((x, i) => (
        <div key={x.key} className={s.bar}>
          <span className={s.bar__name} title={x.label}>
            {x.label}
            {x.sub && <span className={s.sub}>{x.sub}</span>}
          </span>
          <span className={s.bar__value}>{format(x.value)}</span>
          <div className={s.bar__track}>
            <motion.div className={s.bar__fill} style={{ width: `${Math.max(2, (num(x.value) / max) * 100)}%`, ...(x.color && { background: x.color }) }} initial={{ scaleX: 0 }} animate={{ scaleX: 1, transition: { delay: 0.05 * i, duration: 0.6, ease: EASE } }} />
          </div>
        </div>
      ))}
    </div>
  )
}

/**
 * Tabla de reporte. columns: [{ key, header, right?, render?(row) }]; footer: celdas por columna.
 */
export function ReportTable({ columns, rows, footer, empty = 'Sin datos en el periodo.', rowKey = (r, i) => r.uuid ?? i }) {
  return (
    <div className={s.tableWrap}>
      <table className={s.table}>
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c.key} className={c.right ? s.right : undefined}>
                {c.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length} style={{ textAlign: 'center', color: 'var(--nx-text-muted)', padding: 24 }}>
                {empty}
              </td>
            </tr>
          ) : (
            rows.map((r, i) => (
              <motion.tr key={rowKey(r, i)} initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: Math.min(i, 15) * 0.02 } }}>
                {columns.map((c) => (
                  <td key={c.key} className={c.right ? s.right : undefined}>
                    {c.render ? c.render(r) : r[c.key]}
                  </td>
                ))}
              </motion.tr>
            ))
          )}
        </tbody>
        {footer && rows.length > 0 && (
          <tfoot>
            <tr>
              {columns.map((c) => (
                <td key={c.key} className={c.right ? s.right : undefined}>
                  {footer[c.key] ?? ''}
                </td>
              ))}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  )
}
