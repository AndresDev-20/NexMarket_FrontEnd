import { formatMoney } from '../../lib/format'

// Utilidades compartidas del POS y del pedido a caja: números, existencias por línea y precio de lista.
export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const money = (n) => formatMoney(Math.round(n))
export const qtyText = (n) => n.toLocaleString('es-CO', { maximumFractionDigits: 3 })
/** «unidad» → «unidades», «caja» → «cajas» (los nombres de unidad vienen del catálogo de la empresa). */
export const unitWord = (name, n) => {
  const w = String(name || '').toLowerCase()
  if (!w || n === 1) return w
  return /[aeiouáéíóú]$/.test(w) ? `${w}s` : `${w}es`
}
// La existencia no se guarda con el carrito: al recargar o recuperar una venta se vuelve a consultar
export const withoutStock = (c) => ({ ...c, lines: (c.lines ?? []).map(({ stock: _stock, ...l }) => l) })

/**
 * Existencias de la sucursal del turno para una línea: unidades base y, si se vende por presentación, cuántas
 * presentaciones completas alcanzan. Avisa si lo pedido supera lo que hay.
 */
export function stockOf(l) {
  if (l.stock === undefined || l.stock === null) return null
  const base = num(l.stock)
  const baseUnit = l.product.baseUnit
  const pres = l.unitId !== baseUnit.uuid ? l.product.presentations.find((p) => p.unit.uuid === l.unitId) : null
  const factor = pres ? num(pres.factor) || 1 : 1
  const need = num(l.quantity) * factor
  const parts = [`${qtyText(base)} ${unitWord(baseUnit.name, base)}`]
  if (pres) {
    const whole = Math.floor(base / factor)
    parts.push(`${qtyText(whole)} ${unitWord(pres.unit.name, whole)}`)
  }
  if (base <= 0) return { level: 'out', text: 'Agotado en esta sucursal' }
  if (need > base) return { level: 'short', text: `Pides ${qtyText(need)} ${unitWord(baseUnit.name, need)} · hay ${parts.join(' · ')}` }
  return { level: base - need <= Math.max(factor, 3) ? 'low' : 'ok', text: `Hay ${parts.join(' · ')}` }
}
/** Precio de lista de una presentación (para mostrar mientras llega la vista previa exacta del servidor). */
export function listPrice(product, listUuid, unitId) {
  const isBase = unitId === product.baseUnit.uuid
  const factor = isBase ? 1 : num(product.presentations.find((p) => p.unit.uuid === unitId)?.factor)
  const find = (lu, u) => product.prices.find((p) => p.priceList.uuid === lu && (p.unitId ?? null) === u)
  const def = product.prices.find((p) => p.priceList.isDefault)?.priceList.uuid
  for (const lu of [listUuid, def]) {
    const exact = find(lu, isBase ? null : unitId)
    if (exact) return num(exact.price)
    const base = !isBase && find(lu, null)
    if (base) return num(base.price) * factor
  }
  return null
}
