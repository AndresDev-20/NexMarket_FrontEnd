// Textos y reglas de presentación de usuarios y roles (F4).

/** ¿El actor puede otorgar este rol? Mismas reglas que el backend (BR-USR-003), solo para deshabilitar opciones. */
export function canGrantRole(session, role) {
  if (!session || !role) return false
  const own = new Set(session.permissions ?? [])
  const limits = session.limits ?? { maxDiscountPct: '0', maxPriceOverridePct: '0' }
  return (
    role.permissions.every((p) => own.has(p)) &&
    Number(role.maxDiscountPct) <= Number(limits.maxDiscountPct) &&
    Number(role.maxPriceOverridePct) <= Number(limits.maxPriceOverridePct)
  )
}

/** "15 %" sin ceros sobrantes ("15.0000" → "15", "2.5000" → "2,5"). */
export const pct = (v) => `${Number(v ?? 0).toLocaleString('es-CO', { maximumFractionDigits: 4 })} %`

export function roleSummary(role) {
  const n = role.permissions.length
  if (role.isSystem) return 'Todos los permisos · sin límites'
  const disc = Number(role.maxDiscountPct) > 0 ? `descuento hasta ${pct(role.maxDiscountPct)}` : 'sin descuentos'
  return `${n} ${n === 1 ? 'permiso' : 'permisos'} · ${disc}`
}

export const ROLE_TONES = {
  company_admin: 'primary',
  branch_admin: 'info',
  supervisor: 'warning',
  cashier: 'success',
}

/** Acciones que se autorizan con PIN de supervisor (mismas del backend). */
export const AUTHORIZATION_LABELS = {
  'sales.discount': 'Descuento sobre tu límite',
  'sales.price_override': 'Cambio de precio',
  'sales.void': 'Anulación de venta',
  'sales.credit': 'Venta a crédito sobre el cupo',
  'returns.approve': 'Devolución',
  'cash.withdraw': 'Retiro de caja',
  'cash.manual': 'Corrección manual de caja',
}
