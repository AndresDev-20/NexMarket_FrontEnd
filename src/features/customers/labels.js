// Textos y utilidades de presentación de clientes (F9).
import { formatMoney } from '../../lib/format'

export { nitCheckDigit, whatsappUrl } from '../suppliers/labels'

export const ID_TYPES = [
  { value: 'CC', label: 'Cédula' },
  { value: 'NIT', label: 'NIT' },
  { value: 'CE', label: 'Extranjería' },
  { value: 'TI', label: 'T. identidad' },
  { value: 'PP', label: 'Pasaporte' },
  { value: 'NONE', label: 'Sin documento' },
]
export const ID_SHORT = Object.fromEntries(ID_TYPES.map((t) => [t.value, t.value === 'NONE' ? 'Sin documento' : t.value]))

export const docText = (c) => (c.idType === 'NONE' ? 'Sin documento' : `${c.idType} ${c.idFormatted}`)
export const creditText = (c) => (Number(c.creditLimit) > 0 ? `Crédito ${formatMoney(c.creditLimit)} · ${c.creditDays} días` : 'Sin crédito')
