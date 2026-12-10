import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Loader2, X } from 'lucide-react'
import { Button, Input, MoneyInput, Select } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatMoney } from '../../../lib/format'
import { ProductPicker } from '../../inventory/components/ProductPicker'
import { getProduct } from '../api/purchases.api'
import { lineFromProduct, num, packsOf, previewLine, qty } from '../labels'
import s from './purchases.module.css'

/**
 * Productos de una compra: escanear o buscar, elegir presentación (unidad o caja), cantidad, costo SIN IVA y descuento.
 * @param {{ lines, onChange, pendingOf?: (line) => number|null }} props
 */
export function LinesEditor({ lines, onChange, pendingOf, showCostChange }) {
  const [loading, setLoading] = useState(false)
  const exclude = useMemo(() => new Set(lines.filter((l) => !l.poLineId).map((l) => l.product.uuid)), [lines])
  const add = async (picked) => {
    setLoading(true)
    try {
      const p = await getProduct(picked.uuid)
      // Escanear la caja agrega la caja (el código dice qué presentación es)
      const unitId = picked.match?.presentation ? packsOf(p).find((x) => x.code === picked.match.presentation.unit)?.uuid : undefined
      onChange([...lines, lineFromProduct(p, { unitId })])
    } finally {
      setLoading(false)
    }
  }
  const update = (i, patch) => onChange(lines.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const changePack = (i, uuid) => {
    const l = lines[i]
    const pack = packsOf(l.product).find((x) => x.uuid === uuid)
    // Al cambiar de unidad a caja se reescala el costo sugerido
    update(i, { unitId: uuid, factor: pack.factor, unitCost: String(Math.round(((num(l.unitCost) / (l.factor || 1)) * pack.factor + Number.EPSILON) * 100) / 100) })
  }

  return (
    <div className={s.editor}>
      <div className={s.editor__picker}>
        <ProductPicker onPick={add} exclude={exclude} placeholder="Escanea o busca los productos que llegaron…" />
        {loading && <Loader2 size={16} className={s.spin} />}
      </div>
      {lines.length === 0 ? (
        <p className={s.muted}>Escanea el código del producto o de la caja, o búscalo por nombre.</p>
      ) : (
        <div className={s.rows}>
          <AnimatePresence initial={false}>
            {lines.map((l, i) => {
              const pv = previewLine(l)
              const pending = pendingOf?.(l)
              // Costo por unidad base frente a la última compra (aviso rápido; el cálculo exacto con fletes está en «Confirmar»)
              const last = num(l.product.cost)
              const nowUnit = (num(l.unitCost) * (1 - num(l.discountPct) / 100)) / (l.factor || 1)
              const change = showCostChange && last > 0 && nowUnit > 0 ? ((nowUnit - last) / last) * 100 : 0
              return (
                <motion.div key={l.key} layout className={s.row} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2, ease: EASE }}>
                  <div className={s.row__head}>
                    <span className={s.row__name}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {l.product.sku} · {l.taxKind === 'taxed' ? `IVA ${num(l.taxRate)} %` : l.taxKind === 'exempt' ? 'Exento' : 'Excluido'}
                        {pending !== null && pending !== undefined && ` · pendiente ${qty(pending)}`}
                      </small>
                      {/* Solo subidas: el último costo ya trae fletes, así que una «bajada» aquí podría no ser real */}
                      {change >= 0.5 && (
                        <span className={s.tagUp}>
                          ▲ Más caro que la última compra ({formatMoney(last * (l.factor || 1))} {l.factor > 1 ? 'la presentación' : 'c/u'}): +{change.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %
                        </span>
                      )}
                    </span>
                    <Button variant="ghost" size="sm" iconOnly aria-label={`Quitar ${l.product.name}`} onClick={() => onChange(lines.filter((_, j) => j !== i))}>
                      <X />
                    </Button>
                  </div>
                  <div className={s.row__fields}>
                    <Select label="Presentación" size="sm" options={packsOf(l.product).map((x) => ({ value: x.uuid, label: x.label }))} value={l.unitId} onValueChange={(v) => changePack(i, v)} />
                    <Input label="Cantidad" size="sm" inputClassName="nx-num" inputMode="decimal" value={l.quantity} onChange={(e) => update(i, { quantity: e.target.value })} />
                    <MoneyInput label="Costo c/u sin IVA" size="sm" decimals={2} value={l.unitCost} onValueChange={(v) => update(i, { unitCost: v })} />
                    <Input label="Desc. %" size="sm" inputClassName="nx-num" inputMode="decimal" placeholder="0" value={l.discountPct} onChange={(e) => update(i, { discountPct: e.target.value })} />
                    <span className={s.row__total}>
                      <small>Total</small>
                      <strong className="nx-num">{formatMoney(pv.total)}</strong>
                      {l.factor > 1 && num(l.quantity) > 0 && <small className="nx-num">= {qty(num(l.quantity) * l.factor)} {l.product.baseUnit.code.toLowerCase()}</small>}
                    </span>
                  </div>
                </motion.div>
              )
            })}
          </AnimatePresence>
        </div>
      )}
    </div>
  )
}
