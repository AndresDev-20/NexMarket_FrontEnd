import { motion } from 'motion/react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { Checkbox, MoneyInput, Skeleton, StudioSection } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { num, priceKey, qty } from '../labels'
import s from './purchases.module.css'

const r2 = (n) => Math.round(n * 100) / 100
/** Margen sobre el precio sin IVA (igual que la ficha de producto). */
const marginOf = (price, cost, rate) => {
  const base = num(price) / (1 + num(rate) / 100)
  return base > 0 ? ((base - cost) / base) * 100 : 0
}
const pct = (v) => `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`
const costFmt = (v) => formatMoney(v, { decimals: num(v) >= 100 || num(v) % 1 === 0 ? 0 : 2 })

/**
 * «Costos y precios de venta» antes de confirmar una recepción: costo anterior → nuevo, promedio resultante y,
 * si subió, el margen que queda con el precio actual y un precio sugerido que lo conserva (editable).
 */
export function PriceReview({ preview, loading, edits, onEdit, canEdit, branchName }) {
  if (loading) return <Skeleton height={140} radius={16} />
  const changed = (preview?.products ?? []).filter((x) => x.changePct !== null && Math.abs(num(x.changePct)) >= 0.01)
  const fresh = (preview?.products ?? []).filter((x) => x.changePct === null)
  if (!changed.length && !fresh.length) return null
  return (
    <StudioSection icon={<TrendingUp size={18} />} title="Costos y precios de venta" text="Lo que cambió frente a la última compra. Revisa los precios antes de vender.">
      <div className={s.rows}>
        {changed.map((x, i) => {
          const up = num(x.changePct) > 0
          return (
            <motion.div key={x.product.uuid} className={cn(s.cost, up ? s['cost--up'] : s['cost--down'])} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, ease: EASE } }}>
              <div className={s.cost__head}>
                <strong>{x.product.name}</strong>
                <span className={s.cost__change}>
                  {up ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                  {up ? '+' : ''}
                  {pct(x.changePct)}
                </span>
              </div>
              <p className={s.cost__line}>
                Costo por unidad: antes <span className="nx-num">{costFmt(x.previousCost)}</span> → ahora <strong className="nx-num">{costFmt(x.newCost)}</strong>
                {num(x.stockBefore.quantity) > 0 && (
                  <>
                    {' '}
                    · con las {qty(x.stockBefore.quantity)} que ya había{branchName ? ` en ${branchName}` : ''}, el promedio queda en <strong className="nx-num">{costFmt(x.avgCostAfter)}</strong>
                  </>
                )}
              </p>
              {x.prices.length === 0 ? (
                <p className={s.muted}>Este producto no tiene precio de venta.</p>
              ) : (
                <div className={s.prices}>
                  {x.prices.map((p) => {
                    const k = priceKey(x.product.uuid, p.priceList.uuid, p.unit?.uuid)
                    const e = edits[k] ?? { on: false, price: p.price }
                    const newMargin = marginOf(e.price, num(x.newCost) * num(p.factor), x.taxRate)
                    return (
                      <div key={k} className={s.price}>
                        <span className={s.price__label}>
                          <strong>
                            {p.unit ? `${p.unit.name} × ${qty(p.factor)}` : 'Unidad'}
                            {!p.priceList.isDefault && <small> · {p.priceList.name}</small>}
                          </strong>
                          <small>
                            Vende a <span className="nx-num">{formatMoney(p.price)}</span> · margen {pct(p.marginBefore)} →{' '}
                            <span className={cn('nx-num', num(p.marginAfter) < num(p.marginBefore) && s.overdue)}>{pct(p.marginAfter)}</span>
                          </small>
                        </span>
                        {canEdit ? (
                          <span className={s.price__edit}>
                            <Checkbox aria-label="Actualizar este precio" label="Cambiar" checked={e.on} onCheckedChange={(v) => onEdit(k, { ...e, on: Boolean(v) })} />
                            <MoneyInput aria-label="Precio nuevo" size="sm" value={e.price} disabled={!e.on} onValueChange={(v) => onEdit(k, { ...e, price: v, on: true })} />
                            {e.on && <small className="nx-num">margen {pct(r2(newMargin))}</small>}
                          </span>
                        ) : null}
                      </div>
                    )
                  })}
                </div>
              )}
            </motion.div>
          )
        })}
        {fresh.length > 0 && <p className={s.muted}>Primera compra de: {fresh.map((x) => x.product.name).join(', ')}. Su costo queda como referencia para el margen.</p>}
        {!canEdit && changed.some((x) => num(x.changePct) > 0) && <p className={s.muted}>Avísale a quien maneja los precios: no tienes permiso para cambiarlos.</p>}
      </div>
    </StudioSection>
  )
}
