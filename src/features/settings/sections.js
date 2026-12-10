import { BookOpen, Building2, Banknote, CreditCard, FileText, Hash, Monitor, Percent, SlidersHorizontal, Store } from 'lucide-react'

/** Secciones de Configuración con el permiso que exige cada una (el backend vuelve a validar). */
export const SETTINGS_SECTIONS = [
  { path: 'empresa', label: 'Empresa', description: 'Datos legales y plan', icon: Building2, access: { permission: 'company.view' } },
  { path: 'politicas', label: 'Políticas', description: 'IVA, redondeo, stock y crédito', icon: SlidersHorizontal, access: { permission: 'settings.view' } },
  { path: 'sucursales', label: 'Sucursales', description: 'Puntos de venta físicos', icon: Store, access: { permission: 'branches.view' } },
  { path: 'cajas', label: 'Cajas', description: 'Cajas físicas por sucursal', icon: Monitor, access: { permission: 'registers.view' } },
  { path: 'impuestos', label: 'Impuestos', description: 'Gravado, exento, excluido', icon: Percent, access: { permission: 'settings.view' } },
  { path: 'medios-de-pago', label: 'Medios de pago', description: 'Cómo te pagan', icon: CreditCard, access: { permission: 'settings.view' } },
  { path: 'denominaciones', label: 'Denominaciones', description: 'Billetes y monedas del arqueo', icon: Banknote, access: { permission: 'settings.view' } },
  { path: 'numeracion', label: 'Numeración', description: 'Consecutivos de documentos', icon: Hash, access: { permission: 'settings.view' } },
  { path: 'documentos', label: 'Documentos', description: 'Logo, tirilla y PDF', icon: FileText, access: { permission: 'settings.view' } },
  { path: 'cuentas', label: 'Plan de cuentas', description: 'Cuentas internas', icon: BookOpen, access: { permission: 'accounts.view' } },
]

export const SETTINGS_ACCESS = { anyPermission: ['company.view', 'settings.view', 'branches.view', 'registers.view', 'accounts.view'] }
