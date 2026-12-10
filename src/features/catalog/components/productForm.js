// Utilidades de la ficha de producto (sin componentes, para que Fast Refresh funcione).
import { useMemo } from 'react'
import { useWatch } from 'react-hook-form'

export const priceKey = (listId, unitId) => `${listId}__${unitId || 'base'}`
export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
/** Plural sencillo en español: unidad → unidades, caja → cajas. */
export const plural = (word = '') => {
  const w = word.toLowerCase()
  if (!w || w.endsWith('s')) return w
  return /[aeiouáéó]$/.test(w) ? `${w}s` : `${w}es`
}
export const qtyFmt = (n) => Number(n).toLocaleString('es-CO', { maximumFractionDigits: 3 })

/** Presentaciones válidas del formulario: [{ key, unitId, name, factor }], la unidad base primero. */
export function usePacks(control, unitById) {
  const [baseUnitId, presentations] = useWatch({ control, name: ['baseUnitId', 'presentations'] })
  return useMemo(() => {
    const base = unitById.get(baseUnitId)
    const rows = [{ key: 'base', unitId: '', name: base?.name ?? 'Unidad', factor: 1 }]
    for (const p of presentations ?? []) if (p.unitId && num(p.factor) > 0) rows.push({ key: p.unitId, unitId: p.unitId, name: unitById.get(p.unitId)?.name ?? 'Presentación', factor: num(p.factor) })
    return rows
  }, [baseUnitId, presentations, unitById])
}

/** "3 cajas + 10 unidades" a partir de una cantidad en unidad base. */
export function breakdown(qty, packs) {
  const q = num(qty)
  const big = [...packs].filter((p) => p.factor > 1).sort((a, b) => b.factor - a.factor)[0]
  if (!big || q < big.factor) return null
  const n = Math.floor(q / big.factor)
  const rest = +(q - n * big.factor).toFixed(3)
  return `${qtyFmt(n)} ${n === 1 ? big.name.toLowerCase() : plural(big.name)}${rest ? ` + ${qtyFmt(rest)}` : ''}`
}

export function stockTotal(entry, packs) {
  return packs.reduce((acc, p) => acc + num(entry?.[p.key]) * p.factor, 0)
}

