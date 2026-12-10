// API simulada (msw) que imita los contratos reales del backend de F1 (docs/API_DOCUMENTATION.md).
import { http, HttpResponse } from 'msw'
import { setupServer } from 'msw/node'
import { configHandlers, resetConfigState } from './configHandlers'
import { accessHandlers, resetAccessState } from './accessHandlers'

export const COMPANY_A = { uuid: 'aaaaaaaa-0000-4000-8000-000000000001', name: 'Cacharrería Demo', isDefault: true }
export const COMPANY_B = { uuid: 'bbbbbbbb-0000-4000-8000-000000000002', name: 'Miscelánea El Centro', isDefault: false }
const BRANCHES = {
  [COMPANY_A.uuid]: [
    { uuid: 'a1a1a1a1-0000-4000-8000-000000000001', code: 'PRIN', name: 'Principal' },
    { uuid: 'a2a2a2a2-0000-4000-8000-000000000002', code: 'SUR', name: 'Sur' },
  ],
  [COMPANY_B.uuid]: [{ uuid: 'b1b1b1b1-0000-4000-8000-000000000001', code: 'CEN', name: 'Centro' }],
}

export const USERS = {
  admin: { uuid: 'u-admin', username: 'admin', fullName: 'Laura Gómez', platformRole: null, mustChangePassword: false, password: 'Clave1234' },
  nuevo: { uuid: 'u-nuevo', username: 'nuevo', fullName: 'Pedro Pérez', platformRole: null, mustChangePassword: true, password: 'Temporal1' },
  soporte: { uuid: 'u-soporte', username: 'soporte', fullName: 'Soporte Nexoon', platformRole: 'superadmin', mustChangePassword: false, password: 'Soporte123' },
  // Usuario de empresa que solo puede consultar (sin permisos de administración)
  consulta: { uuid: 'u-consulta', username: 'consulta', fullName: 'Carlos Ruiz', platformRole: null, mustChangePassword: false, password: 'Consulta1', permissions: ['company.view', 'branches.view'] },
}

export const ALL_F3_PERMISSIONS = ['company.view', 'company.edit', 'settings.view', 'settings.manage', 'branches.view', 'branches.manage', 'registers.view', 'registers.manage', 'accounts.view']
// Administrador general en F4: configuración + usuarios, roles y autorizaciones
export const ADMIN_PERMISSIONS = [...ALL_F3_PERMISSIONS, 'users.view', 'users.manage', 'roles.view', 'roles.manage', 'authorizations.grant', 'sales.create', 'sales.void', 'dashboard.view']

export const DEV_PROGRESS = {
  project: 'NexMarket',
  updatedAt: '2026-11-20T14:00:00-05:00',
  currentPhase: 'F2',
  globalProgress: 10.9,
  phases: [
    { id: 'F0', name: 'Análisis y planificación', weight: 4, status: 'approved', backend: 'n/a', frontend: 'n/a', tasks: [{ id: 'F0-01', title: 'Arquitectura', done: true }], taskCount: 1, tasksDone: 1, progress: 100, tests: { total: 0, passed: 0 }, approvedByUserAt: '2026-11-20T12:30:00-05:00', notes: '' },
    { id: 'F2', name: 'Fundación frontend y sistema de diseño', weight: 8, status: 'frontend_in_progress', backend: 'n/a', frontend: 'in_progress', tasks: [{ id: 'F2-01', title: 'Tokens', done: false }], taskCount: 1, tasksDone: 0, progress: 0, tests: { total: 0, passed: 0 }, approvedByUserAt: null, notes: '' },
  ],
  knownIssues: ['Un error conocido de ejemplo'],
  nextSteps: ['Entregar F2 para revisión del usuario.'],
}

// Estado del "servidor"
const state = { user: null, company: null, refreshCalls: 0, lastBranchHeaders: [], support: null, forgot: [], resets: [] }
export const mockState = state
export function resetMockState() {
  state.user = null
  state.company = null
  state.refreshCalls = 0
  state.lastBranchHeaders = []
  state.support = null
  state.forgot = []
  state.resets = []
  resetConfigState()
  resetAccessState()
}

const err = (status, code, message) => HttpResponse.json({ error: { code, message, requestId: 'req-test' } }, { status })

function session() {
  const u = state.user
  const companies = u.platformRole ? [] : [COMPANY_A, COMPANY_B]
  const company = state.company
  return {
    accessToken: `token-${u.username}-${company?.uuid ?? 'none'}`,
    expiresIn: 900,
    user: { uuid: u.uuid, username: u.username, fullName: u.fullName, platformRole: u.platformRole, mustChangePassword: u.mustChangePassword },
    activeCompany: company ? { uuid: company.uuid, name: company.name, role: state.support ? 'nexoon_support' : 'company_admin' } : null,
    support: state.support,
    companies,
  }
}

const authed = (request) => state.user && request.headers.get('authorization') === `Bearer ${session().accessToken}`

export const handlers = [
  http.post('*/api/v1/auth/login', async ({ request }) => {
    const { username, password } = await request.json()
    const u = Object.values(USERS).find((x) => x.username === username)
    if (!u || u.password !== password) return err(401, 'INVALID_CREDENTIALS', 'Usuario o contraseña incorrectos.')
    state.user = { ...u }
    state.company = u.platformRole ? null : COMPANY_A
    return HttpResponse.json({ data: session() })
  }),
  http.post('*/api/v1/auth/refresh', () => {
    state.refreshCalls += 1
    if (!state.user) return err(401, 'REFRESH_INVALID', 'La sesión terminó. Inicia sesión de nuevo.')
    return HttpResponse.json({ data: session() })
  }),
  http.post('*/api/v1/auth/logout', () => {
    state.user = null
    return new HttpResponse(null, { status: 204 })
  }),
  http.get('*/api/v1/auth/me', ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    const branches = state.company ? BRANCHES[state.company.uuid] : []
    const branchHeader = request.headers.get('x-branch-id')
    state.lastBranchHeaders.push(branchHeader)
    // Igual que el backend (BR-TEN-004): una sucursal ajena a la empresa del token responde 404
    if (branchHeader && !branches.some((b) => b.uuid === branchHeader)) return err(404, 'NOT_FOUND', 'La sucursal no existe.')
    const permissions = state.support ? ADMIN_PERMISSIONS : state.user.platformRole ? [] : (state.user.permissions ?? ADMIN_PERMISSIONS)
    const limits = { maxDiscountPct: '100.0000', maxPriceOverridePct: '100.0000' }
    return HttpResponse.json({ data: { ...session(), permissions, branches, limits, allBranches: true, hasPin: Boolean(state.user.hasPin) } })
  }),
  http.post('*/api/v1/auth/switch-company', async ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    const { companyId } = await request.json()
    const target = [COMPANY_A, COMPANY_B].find((c) => c.uuid === companyId)
    if (!target) return err(404, 'NOT_FOUND', 'No tienes acceso a esa empresa.')
    state.company = target
    return HttpResponse.json({ data: session() })
  }),
  http.post('*/api/v1/auth/change-password', async ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    const { currentPassword } = await request.json()
    if (currentPassword !== state.user.password) return err(401, 'INVALID_CREDENTIALS', 'La contraseña actual no es correcta.')
    state.user.mustChangePassword = false
    return HttpResponse.json({ data: session() })
  }),
  // F4: PIN, recuperación de contraseña y sesión de soporte
  http.post('*/api/v1/auth/pin', async ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    const { currentPassword } = await request.json()
    if (currentPassword !== state.user.password) return err(401, 'INVALID_CREDENTIALS', 'La contraseña actual no es correcta.')
    state.user.hasPin = true
    return HttpResponse.json({ data: { hasPin: true } })
  }),
  http.post('*/api/v1/auth/forgot-password', async ({ request }) => {
    state.forgot.push((await request.json()).identifier)
    return HttpResponse.json({ data: { message: 'Si el usuario existe y tiene correo registrado, enviamos un enlace.' } }, { status: 202 })
  }),
  http.post('*/api/v1/auth/reset-password', async ({ request }) => {
    const body = await request.json()
    state.resets.push(body)
    if (body.token !== 'token-valido') return err(400, 'RESET_TOKEN_INVALID', 'El enlace de recuperación no es válido o ya venció. Solicita uno nuevo.')
    return new HttpResponse(null, { status: 204 })
  }),
  http.post('*/api/v1/auth/support-session', async ({ request }) => {
    if (!authed(request) || !state.user.platformRole) return err(403, 'FORBIDDEN', 'No tienes permiso.')
    const { companyId, reason } = await request.json()
    state.company = COMPANY_A.uuid === companyId ? COMPANY_A : COMPANY_B
    state.user.supporting = true
    state.support = { uuid: 'ss-1', companyUuid: state.company.uuid, companyName: state.company.name, reason, expiresAt: '2026-11-28T19:00:00Z' }
    return HttpResponse.json({ data: session() }, { status: 201 })
  }),
  http.post('*/api/v1/auth/end-support', ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    state.support = null
    state.company = null
    state.user.supporting = false
    return HttpResponse.json({ data: session() })
  }),
  // Temporadas: apagadas en pruebas (sin decoración ni música que cambien según la fecha del día)
  http.get('*/api/v1/system/seasons', () => HttpResponse.json({ data: { mode: 'off', forcedSeason: null, tracks: {} } })),
  http.get('*/api/v1/system/dev-progress', ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    // Igual que el backend (decisión 04/12/2026): plataforma o Administrador general de la empresa
    if (!state.user.platformRole && session().activeCompany?.role !== 'company_admin') return err(403, 'FORBIDDEN', 'No tienes permiso.')
    return HttpResponse.json({ data: DEV_PROGRESS })
  }),
  // Tablero (F15): empresa sin ventas todavía. Los montos llegan como texto, igual que el backend.
  http.get('*/api/v1/dashboard', ({ request }) => {
    if (!authed(request)) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    const zero = { current: '0.00', previous: '0.00', changePct: null }
    return HttpResponse.json({
      data: {
        sales: { today: zero, month: zero, todayCount: 0, monthCount: 0, avgTicketMonth: '0.00', unitsMonth: '0.000', year: '0.00' },
        results: { grossProfit: zero, expenses: zero, netResult: zero, grossMarginPct: null },
        inventory: { outOfStock: 0, lowStock: 0, references: 0 },
        receivables: { total: '0.00', overdue: '0.00', customers: 0 },
        payables: { total: '0.00', overdue: '0.00' },
        cash: [],
        chart: [],
        topProducts: [],
        topCategories: [],
        today: '2026-12-10',
        overview: {
          period: 'month', from: '2026-12-01', to: '2026-12-10', previous: { from: '2026-11-01', to: '2026-11-10' }, groupBy: 'day',
          kpis: { sales: zero, returns: '0.00', credit: '0.00', count: { current: 0, previous: 0, changePct: null }, avgTicket: zero, units: { current: '0.000', previous: '0.000', changePct: null }, netSales: zero, grossProfit: zero, grossMarginPct: null, expenses: zero, netResult: zero },
          series: [{ key: '2026-12-01', label: '01/12', sales: '0.00', count: 0, avgTicket: '0.00', previous: '0.00', grossProfit: '0.00', netResult: '0.00', previousGrossProfit: '0.00' }],
          branches: [{ uuid: 'b-1', name: 'Principal', count: 0, total: '0.00' }],
          topProducts: [],
          topCategories: [],
        },
        ops: { payablesOverdue: null, openSessions: { count: 0, stale: 0 }, counts: null, transfersInTransit: null, purchaseDrafts: null },
      },
    })
  }),
]

export const server = setupServer(...handlers, ...configHandlers(() => state.user), ...accessHandlers(() => state.user))
