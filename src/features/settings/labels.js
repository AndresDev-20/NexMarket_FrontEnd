// Textos de la UI para valores del API (los códigos internos no se muestran al comerciante).
export const TAX_KINDS = {
  taxed: { label: 'Gravado', tone: 'primary' },
  exempt: { label: 'Exento', tone: 'info' },
  excluded: { label: 'Excluido', tone: 'neutral' },
}

export const PAYMENT_KINDS = {
  cash: 'Efectivo',
  transfer: 'Transferencia',
  card: 'Tarjeta',
  credit: 'Crédito',
  customer_credit: 'Saldo a favor',
  financing: 'Financiera',
  other: 'Otro',
}

export const ACCOUNT_TYPES = {
  asset: { label: 'Activo', tone: 'primary' },
  liability: { label: 'Pasivo', tone: 'warning' },
  equity: { label: 'Patrimonio', tone: 'info' },
  income: { label: 'Ingreso', tone: 'success' },
  contra_income: { label: 'Menor ingreso', tone: 'neutral' },
  cost: { label: 'Costo', tone: 'danger' },
  expense: { label: 'Gasto', tone: 'danger' },
}

export const ID_TYPES = { NIT: 'NIT', CC: 'Cédula de ciudadanía', CE: 'Cédula de extranjería', PP: 'Pasaporte' }

/** "NIT 800.197.268-4" */
export function formatIdentification(c) {
  if (!c) return ''
  const n = String(c.idNumber ?? '').replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return `${c.idType} ${n}${c.checkDigit ? `-${c.checkDigit}` : ''}`
}
