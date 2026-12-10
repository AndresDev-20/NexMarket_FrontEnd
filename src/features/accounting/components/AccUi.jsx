import { useState } from 'react'
import { motion } from 'motion/react'
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText } from 'lucide-react'
import { AnimatedNumber, Button, ErrorState, Input, Select, Skeleton, toast } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'

import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Segmented } from '../../inventory/components/InvUi'
import { QUICK } from '../../reports/labels'
import { downloadBook } from '../api/accounting.api'
import { CLASS_COLOR, money, num } from '../labels'
import s from './accounting.module.css'


/** Monto contable: en rojo si es negativo (saldo contrario a la naturaleza). */
export const Amount = ({ value, strong, muted }) => (
  <span className={cn(s.amount, num(value) < 0 && s['amount--neg'], strong && s['amount--strong'], muted && num(value) === 0 && s['amount--zero'])}>{money(value)}</span>
)

/** Código PUC con el color de su clase. */
export const Code = ({ code }) => (
  <span className={s.code} style={{ '--c': CLASS_COLOR[code?.[0]] ?? 'var(--nx-blue-600)' }}>
    {code}
  </span>
)

/** Carga / error / contenido. */
export function Load({ q, children, height = 320 }) {
  if (q.isError) return <ErrorState description={toApiError(q.error).message} onRetry={q.refetch} />
  if (!q.data) return <Skeleton height={height} radius={16} />
  return children(q.data)
}

/**
 * Filtros de los libros: periodo (rápido o fechas) o «a la fecha», sucursal y exportación a Excel / PDF.
 * `asOf` muestra solo la fecha de corte (situación financiera, plan de cuentas).
 */
export function AccFilters({ rp, kind, extra, asOf = false, children }) {
  const { branches } = useAuth()
  const [busy, setBusy] = useState(null)
  const go = async (format) => {
    setBusy(format)
    try {
      await downloadBook(kind, { ...rp.params, ...(asOf && { from: undefined }), ...extra }, format)
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <div className={s.filters}>
      {asOf ? (
        <div className={s.filters__dates}>
          <span>Al</span>
          <Input aria-label="Fecha de corte" type="date" size="sm" value={rp.params.to ?? ''} onChange={(e) => e.target.value && rp.setRange(rp.params.from && rp.params.from <= e.target.value ? rp.params.from : `${e.target.value.slice(0, 8)}01`, e.target.value)} />
        </div>
      ) : (
        <>
          <Segmented label="Periodo" layoutId={`acc-quick-${kind ?? 'x'}`} value={rp.quick} onChange={rp.setQuick} options={[...QUICK.filter((x) => x.value !== 'week').map((x) => ({ value: x.value, label: x.label })), ...(rp.quick === 'custom' ? [{ value: 'custom', label: 'Fechas' }] : [])]} />
          <div className={s.filters__dates}>
            <Input aria-label="Desde" type="date" size="sm" value={rp.params.from ?? ''} max={rp.params.to} onChange={(e) => e.target.value && rp.setRange(e.target.value, rp.params.to)} />
            <span>a</span>
            <Input aria-label="Hasta" type="date" size="sm" value={rp.params.to ?? ''} min={rp.params.from} onChange={(e) => e.target.value && rp.setRange(rp.params.from, e.target.value)} />
          </div>
        </>
      )}
      {children}
      <div className={s.filters__end}>
        {branches.length > 1 && (
          <div style={{ minWidth: 180 }}>
            <Select aria-label="Sucursal" size="sm" options={[{ value: 'all', label: 'Toda la empresa' }, ...branches.map((b) => ({ value: b.uuid, label: b.name }))]} value={rp.params.branchId ?? 'all'} onValueChange={rp.setBranch} />
          </div>
        )}
        {kind && (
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

/** Cifra destacada con número animado. */
export function Tile({ label, value, text, hint, dark, tone, i = 0, format = money }) {
  return (
    <motion.div className={cn(s.tile, dark && s['tile--dark'], tone && s[`tile--${tone}`])} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, ease: EASE } }}>
      <small>{label}</small>
      <strong>{text ?? (value === null || value === undefined ? '—' : <AnimatedNumber value={num(value)} format={format} />)}</strong>
      {hint && <span className={s.tile__hint}>{hint}</span>}
    </motion.div>
  )
}

/** Sello «Cuadra» / «No cuadra». */
export function Balanced({ ok, label = 'Cuadra', bad = 'No cuadra' }) {
  return <span className={cn(s.seal, ok ? s['seal--ok'] : s['seal--bad'])}>{ok ? `✓ ${label}` : `✕ ${bad}`}</span>
}

/** Paginación simple de los libros. */
export function Pager({ meta, page, onPage }) {
  if (!meta || meta.total <= meta.pageSize) return null
  const pages = Math.ceil(meta.total / meta.pageSize)
  return (
    <div className={s.pager}>
      <span>
        {((page - 1) * meta.pageSize + 1).toLocaleString('es-CO')}–{Math.min(page * meta.pageSize, meta.total).toLocaleString('es-CO')} de {meta.total.toLocaleString('es-CO')}
      </span>
      <Button size="sm" variant="ghost" iconLeft={<ChevronLeft />} disabled={page <= 1} onClick={() => onPage(page - 1)}>
        Anterior
      </Button>
      <Button size="sm" variant="ghost" iconRight={<ChevronRight />} disabled={page >= pages} onClick={() => onPage(page + 1)}>
        Siguiente
      </Button>
    </div>
  )
}
