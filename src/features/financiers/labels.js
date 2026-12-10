// Financieras: textos y cálculos de apoyo para la UI. El backend calcula los valores oficiales con decimal.js;
// aquí solo se muestran simulaciones (vista previa del formulario y resumen del POS).
export const FINANCIER_RULE = { permission: 'financiers.view' }

/** Colores sugeridos (el usuario puede escoger cualquiera). */
export const SWATCHES = ['#6C2BD9', '#1E6BFF', '#0EA5E9', '#16A34A', '#F59E0B', '#EA580C', '#DC2626', '#DB2777', '#0F766E', '#334155']

const n = (v) => Number(String(v ?? '').replace(',', '.')) || 0

/** "10 %" / "12,5 %" */
export const pctText = (v) => `${n(v).toLocaleString('es-CO', { maximumFractionDigits: 2 })} %`

/**
 * Resumen de una venta con financiera (redondeo al peso, como en el comprobante). Ajuste del usuario 07/12/2026:
 * el recargo es % sobre TODO el precio y lo paga el cliente a la financiera; la cuota inicial es un valor libre que
 * entra a la caja. totalWith = precio + recargo; financed = lo que la financiera le paga a la tienda;
 * owes = lo que el cliente queda debiendo a la financiera.
 */
export function financingSummary({ total, down = 0, pct = 0 }) {
  const t = n(total)
  const d = Math.min(Math.max(0, n(down)), t)
  const surcharge = Math.round((t * n(pct)) / 100)
  const financed = Math.round((t - d) * 100) / 100
  return {
    down: d,
    surcharge,
    totalWith: t + surcharge,
    financed,
    owes: financed + surcharge,
  }
}

export const ENTRY_LABELS = {
  sale: { label: 'Venta financiada', tone: 'debit' },
  sale_void: { label: 'Venta anulada', tone: 'credit' },
  payment: { label: 'Pago recibido', tone: 'credit' },
  payment_void: { label: 'Pago anulado', tone: 'debit' },
  sale_return: { label: 'Devolución', tone: 'credit' },
  return_void: { label: 'Devolución anulada', tone: 'debit' },
}
