import { Combobox, Select } from '../../../design-system'
import { useAuth } from '../../auth/AuthContext'
import { formatMoney } from '../../../lib/format'
import { termsText } from '../labels'
import s from './purchases.module.css'

export function SupplierSelect({ value, onChange, suppliers, label = 'Proveedor' }) {
  return (
    <Combobox
      label={label}
      required
      options={suppliers.map((x) => ({ value: x.uuid, label: x.displayName, description: `${x.idFormatted} · ${termsText(x.paymentTerms, x.creditDays)}` }))}
      value={value}
      onValueChange={onChange}
      placeholder="Elige el proveedor"
      searchPlaceholder="Buscar por nombre o NIT…"
      emptyText="No hay proveedores activos con ese nombre"
    />
  )
}

/** Sucursal (con etiqueta visible); si el usuario solo tiene una, no se pregunta. */
export function BranchField({ label, value, onChange }) {
  const { branches } = useAuth()
  if (branches.length <= 1) return null
  return <Select label={label} options={branches.map((b) => ({ value: b.uuid, label: b.name }))} value={value} onValueChange={onChange} />
}

/** Resumen oscuro con subtotal, IVA, fletes y total. */
export function Totals({ t, taxLabel = 'IVA', note }) {
  return (
    <div className={s.totals}>
      <div>
        <span>Subtotal (sin IVA)</span>
        <strong className="nx-num">{formatMoney(t.subtotal, { decimals: 2 })}</strong>
      </div>
      {Number(t.discount) > 0 && (
        <div>
          <span>Descuentos aplicados</span>
          <strong className="nx-num">− {formatMoney(t.discount, { decimals: 2 })}</strong>
        </div>
      )}
      <div>
        <span>{taxLabel}</span>
        <strong className="nx-num">{formatMoney(t.tax, { decimals: 2 })}</strong>
      </div>
      {Number(t.charges) > 0 && (
        <div>
          <span>Fletes y otros cargos</span>
          <strong className="nx-num">{formatMoney(t.charges, { decimals: 2 })}</strong>
        </div>
      )}
      <div className={s.totals__grand}>
        <span>Total</span>
        <strong className="nx-num">{formatMoney(t.total, { decimals: 2 })}</strong>
      </div>
      {note && <small style={{ color: 'var(--nx-silver-300)', fontSize: 12 }}>{note}</small>}
    </div>
  )
}
