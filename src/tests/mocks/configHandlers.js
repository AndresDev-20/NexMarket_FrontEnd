// API simulada de F3 (configuración y plataforma) con estado en memoria y las mismas reglas del backend.
import { http, HttpResponse } from 'msw'

const err = (status, code, message, details) => HttpResponse.json({ error: { code, message, details, requestId: 'req-test' } }, { status })
const list = (data) => HttpResponse.json({ data, meta: { page: 1, pageSize: data.length, total: data.length } })

const initial = () => ({
  company: {
    uuid: 'c-a',
    legalName: 'Cacharrería Demo S.A.S.',
    tradeName: 'Cacharrería Demo',
    idType: 'NIT',
    idNumber: '900000001',
    checkDigit: '7',
    taxRegime: null,
    fiscalResponsibilities: [],
    address: null,
    cityCode: null,
    phone: null,
    email: null,
    status: 'active',
    version: 0,
    subscription: { plan: { code: 'standard', name: 'Estándar' }, limits: { branches: 2, registers: 10, users: 25 }, usage: { branches: 1, registers: 0, users: 1 } },
  },
  settings: { timezone: 'America/Bogota', currency: 'COP', timeFormat: '12h', pricesIncludeTax: true, vatResponsible: false, purchaseTaxTreatment: 'cost', cashRoundingUnit: '0.00', allowNegativeStock: false, creditLimitPolicy: 'block', cashOpenAlertTime: '21:00', version: 0 },
  branches: [{ uuid: 'b-prin', code: 'PRIN', name: 'Principal', address: null, phone: null, isActive: true, version: 0, activeRegisters: 0 }],
  taxes: [
    { uuid: 't-19', code: 'IVA19', name: 'IVA 19 %', kind: 'taxed', rate: '19.0000', isDefault: true, isActive: true, version: 0 },
    { uuid: 't-ex', code: 'EXCLUIDO', name: 'Excluido', kind: 'excluded', rate: '0.0000', isDefault: false, isActive: true, version: 0 },
  ],
  sequences: [{ uuid: 's-v', docType: 'sale', label: 'Comprobante de venta', prefix: 'V-', padding: 6, nextNumber: 120, preview: 'V-000120', branch: { uuid: 'b-prin', code: 'PRIN', name: 'Principal' } }],
  companies: [],
  plans: [{ code: 'standard', name: 'Estándar', limits: { branches: 5, registers: 10, users: 25 } }],
  calls: [],
})

let cfg = initial()
export const configState = () => cfg
export function resetConfigState() {
  cfg = initial()
}

export function configHandlers(currentUser) {
  const guard = (perm) => {
    const u = currentUser()
    if (!u) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    if (u.platformRole) return err(403, 'TENANT_REQUIRED', 'Selecciona una empresa.')
    const perms = u.permissions ?? null
    if (perms && !perms.includes(perm)) return err(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción.')
    return null
  }
  const platform = (role = ['superadmin', 'support']) => {
    const u = currentUser()
    if (!u || !role.includes(u.platformRole)) return err(403, 'FORBIDDEN', 'No tienes permiso.')
    return null
  }

  return [
    http.get('*/api/v1/company', () => guard('company.view') ?? HttpResponse.json({ data: cfg.company })),
    http.patch('*/api/v1/company', async ({ request }) => {
      const g = guard('company.edit')
      if (g) return g
      const body = await request.json()
      cfg.calls.push({ method: 'PATCH', path: '/company', body })
      if (body.version !== cfg.company.version) return err(409, 'VERSION_CONFLICT', 'Otro usuario modificó este registro.')
      const { version, ...changes } = body
      cfg.company = { ...cfg.company, ...changes, version: version + 1 }
      return HttpResponse.json({ data: cfg.company })
    }),
    http.get('*/api/v1/company/settings', () => guard('settings.view') ?? HttpResponse.json({ data: cfg.settings })),
    http.patch('*/api/v1/company/settings', async ({ request }) => {
      const body = await request.json()
      cfg.calls.push({ method: 'PATCH', path: '/company/settings', body })
      cfg.settings = { ...cfg.settings, ...body, purchaseTaxTreatment: (body.vatResponsible ?? cfg.settings.vatResponsible) ? 'deductible' : 'cost', version: cfg.settings.version + 1 }
      return HttpResponse.json({ data: cfg.settings })
    }),
    http.get('*/api/v1/branches', () => guard('branches.view') ?? list(cfg.branches)),
    http.post('*/api/v1/branches', async ({ request }) => {
      const g = guard('branches.manage')
      if (g) return g
      const body = await request.json()
      const code = body.code.toUpperCase()
      if (cfg.branches.some((b) => b.code === code)) {
        return err(409, 'CONFLICT', 'Ya existe una sucursal con ese código.', [{ field: 'code', issue: 'duplicate', message: 'Ya existe una sucursal con ese código.' }])
      }
      if (cfg.branches.filter((b) => b.isActive).length >= cfg.company.subscription.limits.branches) {
        return err(403, 'PLAN_LIMIT_REACHED', 'Tu plan permite hasta 2 sucursales activas.')
      }
      const branch = { uuid: `b-${code}`, code, name: body.name, address: body.address, phone: body.phone, isActive: true, version: 0, activeRegisters: 0 }
      cfg.branches.push(branch)
      cfg.company.subscription.usage.branches += 1
      return HttpResponse.json({ data: branch }, { status: 201 })
    }),
    http.get('*/api/v1/cash-registers', () => guard('registers.view') ?? list([])),
    http.get('*/api/v1/taxes', () => guard('settings.view') ?? list(cfg.taxes)),
    http.post('*/api/v1/taxes', async ({ request }) => {
      const body = await request.json()
      cfg.calls.push({ method: 'POST', path: '/taxes', body })
      const tax = { uuid: `t-${body.code}`, ...body, code: body.code.toUpperCase(), rate: Number(body.rate).toFixed(4), isDefault: Boolean(body.isDefault), isActive: true, version: 0 }
      cfg.taxes.push(tax)
      return HttpResponse.json({ data: tax }, { status: 201 })
    }),
    http.get('*/api/v1/document-sequences', () => guard('settings.view') ?? list(cfg.sequences)),
    http.patch('*/api/v1/document-sequences/:uuid', async ({ request, params }) => {
      const body = await request.json()
      const s = cfg.sequences.find((x) => x.uuid === params.uuid)
      if (body.nextNumber < s.nextNumber) return err(422, 'SEQUENCE_BACKWARDS', 'El consecutivo no puede retroceder.')
      Object.assign(s, body, { prefix: (body.prefix ?? s.prefix).toUpperCase() })
      s.preview = `${s.prefix}${String(s.nextNumber).padStart(s.padding, '0')}`
      return HttpResponse.json({ data: s })
    }),
    http.get('*/api/v1/payment-methods', () => list([])),
    http.get('*/api/v1/cash-denominations', () => list([])),
    http.get('*/api/v1/accounts', () => list([])),

    http.get('*/api/v1/platform/plans', () => platform() ?? list(cfg.plans)),
    http.get('*/api/v1/platform/companies', () => platform() ?? list(cfg.companies)),
    http.post('*/api/v1/platform/companies', async ({ request }) => {
      const g = platform(['superadmin'])
      if (g) return g
      const body = await request.json()
      cfg.calls.push({ method: 'POST', path: '/platform/companies', body })
      const company = { uuid: `c-${body.idNumber}`, legalName: body.legalName, tradeName: body.tradeName ?? null, idType: body.idType, idNumber: body.idNumber, checkDigit: '3', status: 'active', version: 0 }
      cfg.companies.push({ ...company, subscription: { plan: cfg.plans[0], limits: cfg.plans[0].limits, usage: { branches: 1, registers: 0, users: 1 } } })
      return HttpResponse.json(
        { data: { company, branch: { uuid: 'b-new', ...body.branch }, admin: { username: body.admin.username, isNew: true }, temporaryPassword: 'Nxabc123def9' } },
        { status: 201 },
      )
    }),
  ]
}
