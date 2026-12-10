// Textos de Cajas (F10).
export const MOVEMENT_TYPES = {
  income: { label: 'Ingreso de efectivo', hint: 'Sencillo o dinero que entra desde el fondo', direction: 1 },
  withdrawal: { label: 'Retiro (sangría)', hint: 'Efectivo que se saca de la caja hacia el fondo', direction: -1 },
  manual_in: { label: 'Corrección: entra', hint: 'Corregir un error a favor de la caja (pide PIN)', direction: 1 },
  manual_out: { label: 'Corrección: sale', hint: 'Corregir un error en contra de la caja (pide PIN)', direction: -1 },
}
export const ADJ_STATUS = {
  pending: { label: 'Pendiente', tone: 'warning' },
  approved: { label: 'Aprobado', tone: 'success' },
  rejected: { label: 'Rechazado', tone: 'danger' },
}
export const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
/** Color de cada billete y moneda (inspirado en los billetes colombianos; solo decorativo). */
export const BILL_COLORS = {
  100000: ['#7c2d12', '#ea580c'],
  50000: ['#5b21b6', '#a78bfa'],
  20000: ['#9a3412', '#fb923c'],
  10000: ['#9f1239', '#fb7185'],
  5000: ['#4d7c0f', '#a3e635'],
  2000: ['#0e7490', '#67e8f9'],
  1000: ['#b45309', '#fcd34d'],
}
export const COIN_COLORS = ['#a16207', '#fde68a']

/** Total contado de un conteo { uuid: cantidad }. */
export function countTotal(denominations, counts) {
  return (denominations ?? []).reduce((a, d) => a + num(d.value) * num(counts[d.uuid]), 0)
}

/** Hora de caja automática: '07:00' → '7:00 a. m.' */
export const hour12 = (hm) => {
  if (!hm) return ''
  const [h, m] = hm.split(':').map(Number)
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'a. m.' : 'p. m.'}`
}
