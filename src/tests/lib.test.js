import { http as mswHttp, HttpResponse } from 'msw'
import { formatDate, formatLongDate, formatMoney, formatNumber, initials } from '../lib/format'
import { configureHttp, http, refreshSession, toApiError } from '../lib/http'
import { sessionStore } from '../lib/session'
import { canAccess } from '../lib/permissions'
import { formatMoneyInput, parseMoneyInput } from '../design-system/components/MoneyInput/moneyFormat'
import { server } from './mocks/server'

describe('formato colombiano (CLAUDE.md §11.2)', () => {
  test('moneda COP con punto de miles y sin decimales', () => {
    expect(formatMoney('1250000.00')).toBe('$ 1.250.000')
    expect(formatMoney(78500)).toBe('$ 78.500')
    expect(formatMoney('1250000.5', { decimals: 2 })).toBe('$ 1.250.000,50')
    expect(formatMoney(null)).toBe('—')
    expect(formatMoney('abc')).toBe('—')
  })
  test('fechas DD/MM/YYYY y fecha larga en español', () => {
    expect(formatDate('2026-11-20T15:00:00')).toBe('20/11/2026')
    expect(formatLongDate(new Date(2026, 10, 20))).toBe('Viernes, 20 de noviembre de 2026')
  })
  test('números e iniciales', () => {
    expect(formatNumber('1234.5')).toBe('1.234,5')
    expect(initials('Yeison Andrés Marroquín')).toBe('YA')
  })
})

describe('MoneyInput: el valor viaja como string decimal (nunca Number)', () => {
  test('parsea lo escrito en formato colombiano', () => {
    expect(parseMoneyInput('$ 1.250.000')).toBe('1250000')
    expect(parseMoneyInput('0001.500')).toBe('1500')
    expect(parseMoneyInput('1.250,75', 2)).toBe('1250.75')
    expect(parseMoneyInput('abc')).toBe('')
  })
  test('formatea mientras se escribe', () => {
    expect(formatMoneyInput('1250000')).toBe('1.250.000')
    expect(formatMoneyInput('1250.5', 2)).toBe('1.250,5')
    expect(formatMoneyInput('')).toBe('')
  })
})

describe('permisos en la UI', () => {
  const session = { user: { platformRole: null }, permissions: ['sales.create'] }
  test('permiso simple, alguno de varios y rol de plataforma', () => {
    expect(canAccess(session, { permission: 'sales.create' })).toBe(true)
    expect(canAccess(session, { permission: 'sales.void' })).toBe(false)
    expect(canAccess(session, { anyPermission: ['x', 'sales.create'] })).toBe(true)
    expect(canAccess(session, { platformRoles: ['superadmin'] })).toBe(false)
    expect(canAccess({ user: { platformRole: 'superadmin' } }, { platformRoles: ['superadmin'] })).toBe(true)
    expect(canAccess(null, {})).toBe(false)
  })
})

describe('cliente HTTP: renovación de sesión', () => {
  test('ante 401 renueva una sola vez aunque fallen varias peticiones a la vez, y reintenta', async () => {
    let refreshes = 0
    server.use(
      mswHttp.post('*/api/v1/auth/refresh', () => {
        refreshes += 1
        return HttpResponse.json({ data: { accessToken: 'nuevo' } })
      }),
      mswHttp.get('*/api/v1/eco', ({ request }) =>
        request.headers.get('authorization') === 'Bearer nuevo'
          ? HttpResponse.json({ ok: true })
          : HttpResponse.json({ error: { code: 'TOKEN_EXPIRED', message: 'expiró' } }, { status: 401 }),
      ),
    )
    sessionStore.setToken('viejo')
    const results = await Promise.all([http.get('/eco'), http.get('/eco'), http.get('/eco')])
    expect(results.map((r) => r.data.ok)).toEqual([true, true, true])
    expect(refreshes).toBe(1)
  })

  test('si la renovación falla, avisa que la sesión expiró y limpia el token', async () => {
    const onSessionExpired = vi.fn()
    configureHttp({ onSessionExpired })
    server.use(mswHttp.get('*/api/v1/eco', () => HttpResponse.json({ error: { code: 'TOKEN_EXPIRED' } }, { status: 401 })))
    sessionStore.setToken('viejo')
    await expect(http.get('/eco')).rejects.toBeTruthy()
    expect(onSessionExpired).toHaveBeenCalledTimes(1)
    expect(sessionStore.getToken()).toBeNull()
  })

  test('envía X-Branch-Id y X-Requested-With', async () => {
    let headers
    server.use(
      mswHttp.get('*/api/v1/eco', ({ request }) => {
        headers = request.headers
        return HttpResponse.json({})
      }),
    )
    sessionStore.setToken('t')
    sessionStore.setBranch('sucursal-1')
    await http.get('/eco')
    expect(headers.get('x-branch-id')).toBe('sucursal-1')
    expect(headers.get('x-requested-with')).toBe('XMLHttpRequest')
    expect(headers.get('authorization')).toBe('Bearer t')
  })

  test('refreshSession sin cookie rechaza', async () => {
    await expect(refreshSession()).rejects.toBeTruthy()
  })

  test('toApiError normaliza errores del API y de red', () => {
    const apiErr = toApiError({ response: { status: 409, data: { error: { code: 'CONFLICT', message: 'Choca', requestId: 'r1' } } } })
    expect(apiErr).toMatchObject({ code: 'CONFLICT', status: 409, requestId: 'r1' })
    expect(toApiError(new Error('x')).code).toBe('NETWORK_ERROR')
    expect(toApiError(new Error('x')).message).toMatch(/conexión/)
  })
})
