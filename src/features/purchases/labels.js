// Textos, estados y cálculo de vista previa de Compras (F8). El cálculo definitivo lo hace el backend.
export const ORDER_STATUS = {
  draft: { label: 'Borrador', tone: 'neutral' },
  approved: { label: 'Aprobada', tone: 'info' },
  partially_received: { label: 'Recibida en parte', tone: 'warning' },
  received: { label: 'Recibida', tone: 'success' },
  closed: { label: 'Cerrada', tone: 'neutral' },
  voided: { label: 'Anulada', tone: 'danger' },
}
export const RECEIPT_STATUS = {
  confirmed: { label: 'Confirmada', tone: 'success' },
  voided: { label: 'Anulada', tone: 'danger' },
}
export const CHARGE_CONCEPTS = [
  { value: 'freight', label: 'Flete' },
  { value: 'handling', label: 'Cargue y descargue' },
  { value: 'other', label: 'Otro' },
]
export const termsText = (terms, days) => (terms === 'credit' ? `Crédito ${days} días` : 'Contado')

export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
export const qty = (v) => Number(v ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 3 })
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** Vista previa de una línea: bruto → descuento → subtotal → IVA (igual que BR-COM-009). */
export function previewLine(l) {
  const gross = r2(num(l.quantity) * num(l.unitCost))
  const discount = r2((gross * num(l.discountPct)) / 100)
  const subtotal = r2(gross - discount)
  const rate = l.taxKind === 'taxed' ? num(l.taxRate) : 0
  const tax = r2((subtotal * rate) / 100)
  return { subtotal, discount, tax, total: r2(subtotal + tax) }
}

export function previewTotals(lines, charges = []) {
  const ls = lines.map(previewLine)
  const subtotal = r2(ls.reduce((a, l) => a + l.subtotal, 0))
  const tax = r2(ls.reduce((a, l) => a + l.tax, 0))
  const discount = r2(ls.reduce((a, l) => a + l.discount, 0))
  const chargesTotal = r2(charges.reduce((a, c) => a + num(c.amount), 0))
  return { subtotal, tax, discount, charges: chargesTotal, total: r2(subtotal + tax + chargesTotal) }
}

/** Opciones de presentación de un producto (unidad base + presentaciones). */
export function packsOf(p) {
  return [{ uuid: p.baseUnit.uuid, code: p.baseUnit.code, label: `${p.baseUnit.name}`, factor: 1 }, ...(p.presentations ?? []).map((x) => ({ uuid: x.unit.uuid, code: x.unit.code, label: `${x.unit.name} × ${qty(x.factor)}`, factor: num(x.factor) }))]
}

/** Línea nueva a partir del detalle del producto: costo sugerido = último costo por la presentación elegida. */
export function lineFromProduct(p, { unitId, quantity = '1', unitCost, poLineId } = {}) {
  const pack = packsOf(p).find((x) => x.uuid === unitId) ?? packsOf(p)[0]
  return {
    key: `${p.uuid}-${pack.uuid}-${poLineId ?? Math.random().toString(36).slice(2, 7)}`,
    product: p,
    unitId: pack.uuid,
    factor: pack.factor,
    quantity: String(quantity),
    unitCost: unitCost !== undefined ? String(num(unitCost)) : String(r2(num(p.cost) * pack.factor)),
    discountPct: '',
    taxKind: p.tax.kind,
    taxRate: p.tax.rate,
    poLineId,
  }
}

export const AGING_COLORS = { current: '#1e6bff', d0_30: '#f59e0b', d31_60: '#f97316', d61_90: '#ef4444', d90p: '#991b1b' }

export const priceKey = (productId, listId, unitId) => `${productId}|${listId}|${unitId ?? ''}`

/** Valores iniciales: se propone actualizar cuando el costo subió y el precio sugerido supera al actual. */
export function initialEdits(preview) {
  const out = {}
  for (const x of preview?.products ?? []) {
    const up = num(x.changePct) > 0
    for (const p of x.prices) {
      const k = priceKey(x.product.uuid, p.priceList.uuid, p.unit?.uuid)
      out[k] = { on: up && p.suggested !== null && num(p.suggested) > num(p.price), price: p.suggested ?? p.price }
    }
  }
  return out
}

