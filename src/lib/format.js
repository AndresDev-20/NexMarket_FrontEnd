// Formato colombiano (CLAUDE.md §11.2): $ 1.250.000 · 20/11/2026 · hora 12 h o 24 h.
// Solo para MOSTRAR valores. Los cálculos de dinero se hacen en el backend con decimal.js.
import dayjs from 'dayjs'
import 'dayjs/locale/es'

dayjs.locale('es')

const moneyFormatters = new Map()
function moneyFormatter(decimals) {
  if (!moneyFormatters.has(decimals)) {
    moneyFormatters.set(
      decimals,
      new Intl.NumberFormat('es-CO', {
        style: 'currency',
        currency: 'COP',
        minimumFractionDigits: decimals,
        maximumFractionDigits: decimals,
      }),
    )
  }
  return moneyFormatters.get(decimals)
}

/** Normaliza el espacio duro de Intl para que el texto sea predecible: "$ 1.250.000". */
const HARD_SPACES = new RegExp(`[${String.fromCharCode(0xa0)}${String.fromCharCode(0x202f)}]`, 'g')
const normalizeSpaces = (s) => s.replace(HARD_SPACES, ' ')

/** @param {string|number|null|undefined} value  monto (string decimal del API o número) */
export function formatMoney(value, { decimals = 0, fallback = '—' } = {}) {
  if (value === null || value === undefined || value === '') return fallback
  const n = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(n)) return fallback
  return normalizeSpaces(moneyFormatter(decimals).format(n))
}

const numberFormatter = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 3 })
export function formatNumber(value, { fallback = '—' } = {}) {
  if (value === null || value === undefined || value === '') return fallback
  const n = Number(value)
  return Number.isFinite(n) ? normalizeSpaces(numberFormatter.format(n)) : fallback
}

export function formatPercent(value, { decimals = 1, fallback = '—' } = {}) {
  if (value === null || value === undefined) return fallback
  const n = Number(value)
  if (!Number.isFinite(n)) return fallback
  return `${n.toLocaleString('es-CO', { minimumFractionDigits: decimals, maximumFractionDigits: decimals })} %`
}

export function formatDate(value, { fallback = '—' } = {}) {
  if (!value) return fallback
  const d = dayjs(value)
  return d.isValid() ? d.format('DD/MM/YYYY') : fallback
}

export function formatDateTime(value, { timeFormat = '12h', fallback = '—' } = {}) {
  if (!value) return fallback
  const d = dayjs(value)
  if (!d.isValid()) return fallback
  return timeFormat === '24h' ? d.format('DD/MM/YYYY HH:mm') : d.format('DD/MM/YYYY h:mm a')
}

/** "viernes, 20 de noviembre de 2026" */
export function formatLongDate(value = new Date()) {
  const text = dayjs(value).format('dddd, D [de] MMMM [de] YYYY')
  return text.charAt(0).toUpperCase() + text.slice(1) // "Viernes, 20 de noviembre de 2026"
}

export function greeting(date = new Date()) {
  const h = date.getHours()
  if (h < 12) return 'Buenos días'
  if (h < 19) return 'Buenas tardes'
  return 'Buenas noches'
}

/** Iniciales para avatares: "Yeison Marroquín" → "YM". */
export function initials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}
