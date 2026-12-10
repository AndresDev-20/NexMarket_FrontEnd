// API simulada de F4 (usuarios, roles, permisos, autorizaciones) con estado en memoria y las reglas del backend.
import { http, HttpResponse } from 'msw'

const err = (status, code, message, details) => HttpResponse.json({ error: { code, message, details, requestId: 'req-test' } }, { status })
const list = (data) => HttpResponse.json({ data, meta: { page: 1, pageSize: data.length, total: data.length } })

export const CATALOG = [
  {
    module: 'users',
    label: 'Usuarios',
    permissions: [
      { code: 'users.view', action: 'view', description: 'Ver los usuarios de la empresa', phase: 'F4' },
      { code: 'users.manage', action: 'manage', description: 'Crear y administrar usuarios', phase: 'F4' },
    ],
  },
  {
    module: 'roles',
    label: 'Roles y permisos',
    permissions: [
      { code: 'roles.view', action: 'view', description: 'Ver roles y sus permisos', phase: 'F4' },
      { code: 'roles.manage', action: 'manage', description: 'Crear, editar y eliminar roles', phase: 'F4' },
    ],
  },
  {
    module: 'sales',
    label: 'Ventas y POS',
    permissions: [
      { code: 'sales.create', action: 'create', description: 'Registrar ventas en el POS', phase: 'F11' },
      { code: 'sales.void', action: 'void', description: 'Anular ventas', phase: 'F11' },
    ],
  },
]

const initial = () => ({
  roles: [
    { uuid: 'r-admin', code: 'company_admin', name: 'Administrador general', description: 'Acceso total', isSystem: true, maxDiscountPct: '100.0000', maxPriceOverridePct: '100.0000', permissions: ['roles.manage', 'roles.view', 'sales.create', 'sales.void', 'users.manage', 'users.view'], members: 1, version: 0 },
    { uuid: 'r-sup', code: 'supervisor', name: 'Supervisor', description: 'Autoriza excepciones', isSystem: false, maxDiscountPct: '15.0000', maxPriceOverridePct: '15.0000', permissions: ['sales.create', 'sales.void'], members: 1, version: 0 },
    { uuid: 'r-caj', code: 'cashier', name: 'Cajero', description: 'Vende y cobra', isSystem: false, maxDiscountPct: '5.0000', maxPriceOverridePct: '0.0000', permissions: ['sales.create'], members: 0, version: 0 },
  ],
  users: [
    { uuid: 'u-admin', username: 'admin', fullName: 'Laura Gómez', email: 'laura@example.com', status: 'active', accountStatus: 'active', role: { uuid: 'r-admin', code: 'company_admin', name: 'Administrador general', isSystem: true }, allBranches: true, branches: [], hasPin: true, mustChangePassword: false, locked: false, lastLoginAt: '2026-11-28T14:00:00Z', sharedProfile: false, isSelf: true, version: 0 },
    { uuid: 'u-sofia', username: 'sofia.sup', fullName: 'Sofía Martínez', email: null, status: 'active', accountStatus: 'active', role: { uuid: 'r-sup', code: 'supervisor', name: 'Supervisor', isSystem: false }, allBranches: false, branches: [{ uuid: 'a1a1a1a1-0000-4000-8000-000000000001', code: 'PRIN', name: 'Principal' }], hasPin: true, mustChangePassword: false, locked: false, lastLoginAt: null, sharedProfile: false, isSelf: false, version: 2 },
    { uuid: 'u-old', username: 'mario.old', fullName: 'Mario Ex', email: null, status: 'inactive', accountStatus: 'active', role: { uuid: 'r-caj', code: 'cashier', name: 'Cajero', isSystem: false }, allBranches: false, branches: [{ uuid: 'a2a2a2a2-0000-4000-8000-000000000002', code: 'SUR', name: 'Sur' }], hasPin: false, mustChangePassword: false, locked: false, lastLoginAt: null, sharedProfile: false, isSelf: false, version: 0 },
  ],
  calls: [],
})

let st = initial()
export const accessState = () => st
export function resetAccessState() {
  st = initial()
}

export function accessHandlers(currentUser) {
  const guard = (perm) => {
    const u = currentUser()
    if (!u) return err(401, 'TOKEN_INVALID', 'La sesión no es válida.')
    if (u.platformRole && !u.supporting) return err(403, 'TENANT_REQUIRED', 'Selecciona una empresa.')
    const perms = u.permissions ?? null
    if (perms && !perms.includes(perm)) return err(403, 'FORBIDDEN', 'No tienes permiso para realizar esta acción.')
    return null
  }
  const record = async (request, path) => {
    const body = request.method === 'GET' || request.method === 'DELETE' ? null : await request.clone().json().catch(() => null)
    st.calls.push({ method: request.method, path, body })
    return body
  }

  return [
    http.get('*/api/v1/permissions', () => guard('roles.view') ?? HttpResponse.json({ data: CATALOG })),
    http.get('*/api/v1/roles', () => guard('roles.view') ?? list(st.roles)),
    http.post('*/api/v1/roles', async ({ request }) => {
      const g = guard('roles.manage')
      if (g) return g
      const body = await record(request, '/roles')
      if (st.roles.some((r) => r.name === body.name)) return err(409, 'CONFLICT', 'Ya existe un rol con ese nombre.', [{ field: 'name', message: 'Ya existe un rol con ese nombre.' }])
      const role = { uuid: `r-${st.roles.length + 1}`, code: 'custom_x', isSystem: false, members: 0, version: 0, ...body, maxDiscountPct: Number(body.maxDiscountPct).toFixed(4), maxPriceOverridePct: Number(body.maxPriceOverridePct).toFixed(4) }
      st.roles.push(role)
      return HttpResponse.json({ data: role }, { status: 201 })
    }),
    http.patch('*/api/v1/roles/:uuid', async ({ request, params }) => {
      const g = guard('roles.manage')
      if (g) return g
      const body = await record(request, `/roles/${params.uuid}`)
      const role = st.roles.find((r) => r.uuid === params.uuid)
      if (!role) return err(404, 'NOT_FOUND', 'El rol no existe.')
      if (body.version !== role.version) return err(409, 'VERSION_CONFLICT', 'Otro usuario modificó este registro.')
      Object.assign(role, body, { version: role.version + 1, maxDiscountPct: Number(body.maxDiscountPct ?? role.maxDiscountPct).toFixed(4) })
      return HttpResponse.json({ data: role })
    }),
    http.delete('*/api/v1/roles/:uuid', async ({ request, params }) => {
      const g = guard('roles.manage')
      if (g) return g
      await record(request, `/roles/${params.uuid}`)
      st.roles = st.roles.filter((r) => r.uuid !== params.uuid)
      return new HttpResponse(null, { status: 204 })
    }),

    http.get('*/api/v1/users', () => guard('users.view') ?? list(st.users)),
    http.post('*/api/v1/users', async ({ request }) => {
      const g = guard('users.manage')
      if (g) return g
      const body = await record(request, '/users')
      if (st.users.some((u) => u.username === body.username)) {
        return err(409, 'USERNAME_TAKEN', 'Ese nombre de usuario no está disponible. Elige otro.', [{ field: 'username', message: 'Ese nombre de usuario no está disponible. Elige otro.' }])
      }
      const role = st.roles.find((r) => r.uuid === body.roleId)
      const user = { uuid: `u-${st.users.length + 1}`, username: body.username, fullName: body.fullName, email: body.email, status: 'active', accountStatus: 'active', role: { uuid: role.uuid, code: role.code, name: role.name, isSystem: role.isSystem }, allBranches: Boolean(body.allBranches), branches: [], hasPin: false, mustChangePassword: true, locked: false, lastLoginAt: null, sharedProfile: false, isSelf: false, version: 0 }
      st.users.push(user)
      return HttpResponse.json({ data: { user, temporaryPassword: 'Nxa1b2c3d4e57' } }, { status: 201 })
    }),
    http.patch('*/api/v1/users/:uuid', async ({ request, params }) => {
      const g = guard('users.manage')
      if (g) return g
      const body = await record(request, `/users/${params.uuid}`)
      const user = st.users.find((u) => u.uuid === params.uuid)
      if (body.version !== user.version) return err(409, 'VERSION_CONFLICT', 'Otro usuario modificó este registro.')
      if (body.status) user.status = body.status
      if (body.fullName) user.fullName = body.fullName
      user.version += 1
      return HttpResponse.json({ data: user })
    }),
    http.post('*/api/v1/users/:uuid/reset-password', async ({ request, params }) => {
      const g = guard('users.manage')
      if (g) return g
      await record(request, `/users/${params.uuid}/reset-password`)
      return HttpResponse.json({ data: { temporaryPassword: 'Nxffee99887' } })
    }),
    http.post('*/api/v1/users/:uuid/reset-pin', async ({ request, params }) => {
      const g = guard('users.manage')
      if (g) return g
      await record(request, `/users/${params.uuid}/reset-pin`)
      st.users.find((u) => u.uuid === params.uuid).hasPin = false
      return new HttpResponse(null, { status: 204 })
    }),

    http.post('*/api/v1/authorizations', async ({ request }) => {
      const body = await record(request, '/authorizations')
      if (body.username !== 'sofia.sup' || body.pin !== '482915') return err(403, 'AUTHORIZATION_DENIED', 'La autorización no fue aprobada. Verifica el usuario y el PIN.')
      return HttpResponse.json({ data: { uuid: 'auth-1', token: 'tok', action: body.action, pct: '12.0000', amount: null, expiresAt: '2026-11-28T15:02:00Z', authorizer: { uuid: 'u-sofia', fullName: 'Sofía Martínez' } } }, { status: 201 })
    }),
  ]
}
