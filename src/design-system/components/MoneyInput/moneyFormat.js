const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.')

/** Convierte lo escrito a string decimal canónico: "1.250.000,5" → "1250000.5". */
export function parseMoneyInput(text, decimals = 0) {
  const clean = String(text ?? '').replace(/[^\d,]/g, '')
  const [intPart = '', ...rest] = clean.split(',')
  const int = intPart.replace(/^0+(?=\d)/, '')
  if (decimals === 0 || rest.length === 0) return int
  return `${int || '0'}.${rest.join('').slice(0, decimals)}`
}

/** "1250000.5" → "1.250.000,5" (formato colombiano mientras se escribe). */
export function formatMoneyInput(value, decimals = 0) {
  if (value === null || value === undefined || value === '') return ''
  const [int, dec] = String(value).split('.')
  const grouped = group(int || '0')
  return decimals > 0 && dec !== undefined ? `${grouped},${dec}` : grouped
}
