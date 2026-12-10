import { BadgeCheck, Boxes, Building2, Cog, CreditCard, FileText, HandCoins, KeyRound, LifeBuoy, Package, Receipt, ShieldCheck, ShoppingCart, Store, Truck, Undo2, UserCog, Users, Wallet } from 'lucide-react'

export const AUDIT_RULE = { permission: 'audit.view' }

/** Módulos de la auditoría: nombre, ícono y color. */
export const MODULES = {
  auth: { label: 'Accesos', icon: KeyRound, color: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)' },
  authorizations: { label: 'Autorizaciones', icon: BadgeCheck, color: 'linear-gradient(135deg,#7c3aed,#c084fc)' },
  branches: { label: 'Sucursales', icon: Store, color: 'linear-gradient(135deg,#0f766e,#2dd4bf)' },
  cash: { label: 'Cajas', icon: Wallet, color: 'linear-gradient(135deg,#b45309,#fbbf24)' },
  company: { label: 'Empresa', icon: Building2, color: 'linear-gradient(135deg,#334155,#94a3b8)' },
  customers: { label: 'Clientes', icon: Users, color: 'linear-gradient(135deg,#0369a1,#38bdf8)' },
  expenses: { label: 'Gastos', icon: Receipt, color: 'linear-gradient(135deg,#c2410c,#fb923c)' },
  inventory: { label: 'Inventario', icon: Boxes, color: 'linear-gradient(135deg,#15803d,#4ade80)' },
  payables: { label: 'Cuentas por pagar', icon: HandCoins, color: 'linear-gradient(135deg,#9d174d,#f472b6)' },
  platform: { label: 'Plataforma', icon: ShieldCheck, color: 'linear-gradient(135deg,#050a18,#1e6bff)' },
  products: { label: 'Productos', icon: Package, color: 'linear-gradient(135deg,#1e40af,#60a5fa)' },
  purchases: { label: 'Compras', icon: Truck, color: 'linear-gradient(135deg,#4338ca,#818cf8)' },
  receivables: { label: 'Cartera', icon: CreditCard, color: 'linear-gradient(135deg,#0e7490,#22d3ee)' },
  registers: { label: 'Cajas físicas', icon: Wallet, color: 'linear-gradient(135deg,#a16207,#facc15)' },
  returns: { label: 'Devoluciones', icon: Undo2, color: 'linear-gradient(135deg,#be123c,#fb7185)' },
  roles: { label: 'Roles', icon: UserCog, color: 'linear-gradient(135deg,#6d28d9,#a78bfa)' },
  sales: { label: 'Ventas', icon: ShoppingCart, color: 'linear-gradient(135deg,#1d4ed8,#22d3ee)' },
  settings: { label: 'Configuración', icon: Cog, color: 'linear-gradient(135deg,#475569,#cbd5e1)' },
  suppliers: { label: 'Proveedores', icon: Truck, color: 'linear-gradient(135deg,#065f46,#34d399)' },
  support: { label: 'Soporte Nexoon', icon: LifeBuoy, color: 'linear-gradient(135deg,#050a18,#5fa8ff)' },
  users: { label: 'Usuarios', icon: UserCog, color: 'linear-gradient(135deg,#7e22ce,#e879f9)' },
}
export const moduleOf = (m) => MODULES[m] ?? { label: m, icon: FileText, color: 'linear-gradient(135deg,#475569,#94a3b8)' }

/** Sustantivo de cada tipo de registro (con artículo) para armar la frase. */
const NOUNS = {
  sale: 'la venta', sales: 'la venta', sale_return: 'la devolución', warranty: 'la garantía', warranty_case: 'la garantía',
  product: 'el producto', product_supplier: 'el proveedor del producto', category: 'la categoría', tax: 'el impuesto',
  supplier: 'el proveedor', supplier_payment: 'el pago al proveedor', supplier_credit_note: 'la nota crédito del proveedor',
  purchase_order: 'la orden de compra', purchase_receipt: 'la recepción de compra',
  customer: 'el cliente', customer_payment: 'el abono', receivables: 'la cartera',
  expense: 'el gasto', expense_category: 'la categoría de gasto',
  cash_session: 'el turno de caja', cash_register: 'la caja física', cash_adjustment: 'el ajuste de caja', denomination: 'la denominación',
  inventory: 'el inventario', branch: 'la sucursal', company: 'la empresa', role: 'el rol', user: 'el usuario',
  payment_method: 'el medio de pago', document_sequence: 'la numeración', authorization: 'una autorización',
  platform: 'la empresa', support: 'una sesión de soporte',
}
const VERBS = {
  created: 'creó', updated: 'editó', deleted: 'eliminó', voided: 'anuló', approved: 'aprobó', closed: 'cerró', opened: 'abrió',
  confirmed: 'confirmó', counted: 'arqueó', sent: 'envió', resolved: 'resolvió', received: 'recibió', canceled: 'canceló',
  requested: 'solicitó', granted: 'concedió', denied: 'negó', rejected: 'rechazó', started: 'inició', ended: 'terminó',
  unlinked: 'desvinculó', linked: 'vinculó', activated: 'activó', deactivated: 'desactivó', prices_changed: 'cambió los precios de', image_changed: 'cambió la imagen de', image_removed: 'quitó la imagen de',
  attachment_set: 'adjuntó el soporte de', settings_updated: 'cambió la configuración de', variants_created: 'creó variantes de',
  limits_changed: 'cambió mínimos y máximos de', pin_reset: 'restableció el PIN de', password_reset: 'restableció la contraseña de',
}

/** Frases completas para acciones que no siguen el patrón «verbo + registro». */
const SPECIAL = {
  'auth.login_succeeded': 'inició sesión',
  'auth.login_failed': 'intentó iniciar sesión sin éxito',
  'auth.logout': 'cerró sesión',
  'auth.password_changed': 'cambió su contraseña',
  'auth.password_reset': 'restableció su contraseña con el enlace',
  'auth.password_reset_requested': 'pidió restablecer la contraseña',
  'auth.company_switched': 'cambió de empresa',
  'auth.refresh_reuse_detected': 'disparó una alerta de sesión reutilizada (se cerraron sus sesiones)',
  'sales.void': 'autorizó anular una venta',
  'sales.price_override': 'autorizó cambiar un precio',
  'sales.discount': 'autorizó un descuento',
  'sales.credit': 'autorizó una venta a crédito',
  'returns.approve': 'autorizó una devolución',
  'cash_session.income': 'registró un ingreso de efectivo en el turno',
  'cash_session.withdrawal': 'registró un retiro (sangría) del turno',
  'cash_session.manual_in': 'registró una entrada manual en el turno',
  'cash_session.manual_out': 'registró una salida manual del turno',
  'inventory.adjustment_requested': 'pidió aprobar el ajuste de inventario',
  'inventory.adjustment_applied': 'aplicó el ajuste de inventario',
  'auth.account_locked': 'quedó con la cuenta bloqueada por intentos fallidos',
  'auth.pin_set': 'creó su PIN de supervisor',
  'auth.pin_changed': 'cambió su PIN de supervisor',
  'authorization.pin_failed': 'falló un PIN de supervisor',
  'authorization.pin_locked': 'bloqueó su PIN por intentos fallidos',
  'customer.credit_changed': 'cambió el cupo de crédito del cliente',
  'cash_session.open_alert': 'generó la alerta de caja abierta de otro día:',
  'receivables.overdue_alert': 'generó la alerta de cartera vencida',
  'inventory.initial_load': 'hizo la carga inicial de inventario',
  'inventory.transfer_created': 'creó el traslado',
  'inventory.transfer_sent': 'envió el traslado',
  'inventory.transfer_received': 'recibió el traslado',
  'inventory.transfer_canceled': 'canceló el traslado',
  'inventory.count_started': 'empezó la toma física',
  'inventory.count_closed': 'cerró el conteo de la toma física',
  'inventory.count_approved': 'aprobó la toma física',
  'inventory.count_canceled': 'canceló la toma física',
  'inventory.adjustment_approved': 'aprobó el ajuste de inventario',
  'inventory.adjustment_rejected': 'rechazó el ajuste de inventario',
  'inventory.limits_changed': 'cambió mínimos y máximos',
  'support.session_started': 'inició una sesión de soporte',
  'support.session_ended': 'terminó la sesión de soporte',
  'authorization.granted': 'concedió una autorización con PIN',
  'authorization.denied': 'negó una autorización con PIN',
  'platform.company_created': 'creó la empresa',
  'platform.company_updated': 'editó la empresa',
}

/** «Valentina anuló la venta V-000123» (sin el nombre: la vista lo pone en negrita aparte). */
export function describe(row) {
  const special = SPECIAL[row.action]
  const ref = row.ref ? ` ${row.ref}` : ''
  if (special) return `${special}${ref}`
  const [entity, verb] = row.action.split('.')
  const v = VERBS[verb]
  const noun = NOUNS[entity] ?? NOUNS[row.entityType] ?? 'un registro'
  if (!v) return `${row.action}${ref}`
  return `${v} ${noun}${ref}`
}

/** Nombre legible de un campo del antes/después. */
const FIELDS = {
  name: 'Nombre', number: 'Número', code: 'Código', status: 'Estado', price: 'Precio', prices: 'Precios', cost: 'Costo', amount: 'Valor',
  total: 'Total', reason: 'Motivo', description: 'Descripción', isActive: 'Activo', is_active: 'Activo', role: 'Rol', permissions: 'Permisos',
  email: 'Correo', phone: 'Teléfono', username: 'Usuario', fullName: 'Nombre completo', branch: 'Sucursal', branches: 'Sucursales',
  quantity: 'Cantidad', businessDate: 'Fecha de negocio', counted: 'Contado', expected: 'Esperado', difference: 'Diferencia',
  creditLimit: 'Cupo de crédito', rate: 'Tarifa', sku: 'SKU', barcode: 'Código de barras', category: 'Categoría', version: 'Versión',
}
export const fieldLabel = (f) => f.split('.').map((p) => FIELDS[p] ?? p).join(' › ')

/** Valor legible en la tabla de diferencias. */
export function show(v) {
  if (v === null || v === undefined || v === '') return '—'
  if (typeof v === 'boolean') return v ? 'Sí' : 'No'
  if (typeof v === 'object') return JSON.stringify(v)
  return String(v)
}

export const QUICK = [
  { value: 'today', label: 'Hoy', days: 0 },
  { value: 'week', label: '7 días', days: 6 },
  { value: 'month', label: '30 días', days: 29 },
  { value: 'quarter', label: '90 días', days: 89 },
]
