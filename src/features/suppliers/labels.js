// Textos y utilidades de presentación de proveedores (F6).

export const ID_TYPES = [
  { value: 'NIT', label: 'NIT' },
  { value: 'CC', label: 'Cédula' },
  { value: 'CE', label: 'Extranjería' },
  { value: 'PP', label: 'Pasaporte' },
  { value: 'NONE', label: 'Sin documento' },
]

/** Dígito de verificación del NIT (módulo 11 DIAN). Solo para MOSTRARLO en vivo; el backend lo calcula y valida. */
export function nitCheckDigit(nit) {
  const digits = String(nit ?? '').replace(/\D/g, '')
  if (digits.length < 5 || digits.length > 15) return null
  const weights = [3, 7, 13, 17, 19, 23, 29, 37, 41, 43, 47, 53, 59, 67, 71]
  const sum = [...digits].reverse().reduce((acc, d, i) => acc + Number(d) * weights[i], 0)
  const r = sum % 11
  return String(r > 1 ? 11 - r : r)
}

export const termsLabel = (s) => (s.paymentTerms === 'credit' ? `Crédito ${s.creditDays} días` : 'Contado')

/** Enlace de WhatsApp para un celular colombiano (10 dígitos que empiezan por 3 → +57). */
export function whatsappUrl(phone) {
  const d = String(phone ?? '').replace(/\D/g, '')
  if (!d) return null
  const full = d.length === 10 && d.startsWith('3') ? `57${d}` : d
  return full.length >= 11 ? `https://wa.me/${full}` : null
}
