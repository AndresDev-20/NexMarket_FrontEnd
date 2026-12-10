// Flujos de la app completa: sesión, rutas protegidas, permisos, dashboard y cambio de empresa.
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from './renderApp'
import { COMPANY_A, COMPANY_B, USERS, mockState } from './mocks/server'

async function loginAs(user, password = user.password) {
  await userEvent.type(await screen.findByLabelText('Usuario o correo'), user.username)
  await userEvent.type(screen.getByLabelText('Contraseña'), password)
  await userEvent.click(screen.getByRole('button', { name: /ingresar/i }))
}

describe('sesión y rutas protegidas', () => {
  test('sin sesión, una ruta privada lleva al login', async () => {
    renderApp('/roadmap')
    expect(await screen.findByRole('heading', { name: 'Bienvenido de nuevo' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/login')
  })

  test('validación del formulario en español', async () => {
    renderApp('/login')
    await userEvent.click(await screen.findByRole('button', { name: /ingresar/i }))
    expect(await screen.findByText('Escribe tu usuario o correo.')).toBeInTheDocument()
    expect(screen.getByText('Escribe tu contraseña.')).toBeInTheDocument()
  })

  test('credenciales incorrectas muestran el mensaje del API', async () => {
    renderApp('/login')
    await loginAs(USERS.admin, 'Equivocada1')
    expect(await screen.findByText('Usuario o contraseña incorrectos.')).toBeInTheDocument()
  })

  test('login correcto → dashboard con saludo, empresa y sucursal', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    expect(await screen.findByRole('heading', { name: /, Laura$/ })).toBeInTheDocument()
    // La empresa aparece en el selector de la barra superior y en el encabezado del Inicio
    expect(screen.getAllByText('Cacharrería Demo').length).toBeGreaterThan(0)
    // Datos reales (F15 + nuevo Inicio): ventas, utilidad y resultado separados; sin ventas, estados vacíos en vez de cifras inventadas
    expect(await screen.findByText('Ventas totales')).toBeInTheDocument()
    expect(screen.getAllByText('Utilidad bruta').length).toBeGreaterThan(0)
    expect(screen.getByText('Resultado neto estimado')).toBeInTheDocument()
    expect(screen.getByText('Aún no hay ventas en este periodo')).toBeInTheDocument()
    expect(screen.getByText('Todas las cajas están cerradas')).toBeInTheDocument()
  })

  test('al recargar, la sesión se recupera con la cookie (refresh) sin volver a escribir la clave', async () => {
    mockState.user = { ...USERS.admin }
    mockState.company = COMPANY_A
    renderApp('/')
    expect(await screen.findByRole('heading', { name: /, Laura$/ })).toBeInTheDocument()
    expect(mockState.refreshCalls).toBeGreaterThanOrEqual(1)
  })

  test('usuario con contraseña temporal solo puede ir a crear su contraseña', async () => {
    renderApp('/login')
    await loginAs(USERS.nuevo)
    expect(await screen.findByRole('heading', { name: 'Crea tu contraseña personal' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/cambiar-clave')
    // Sin menú lateral mientras no la cambie
    expect(screen.queryByRole('navigation', { name: 'Navegación principal' })).not.toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Contraseña actual'), USERS.nuevo.password)
    await userEvent.type(screen.getByLabelText('Nueva contraseña'), 'MiClave2026')
    await userEvent.type(screen.getByLabelText('Confirmar nueva contraseña'), 'MiClave2026')
    await userEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))
    expect(await screen.findByRole('heading', { name: /, Pedro$/ })).toBeInTheDocument()
  })

  test('cerrar sesión vuelve al login', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    await userEvent.click(await screen.findByRole('button', { name: 'Menú de usuario' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /cerrar sesión/i }))
    expect(await screen.findByRole('heading', { name: 'Bienvenido de nuevo' })).toBeInTheDocument()
    expect(mockState.user).toBeNull()
  })
})

describe('permisos y herramientas internas de Nexoon', () => {
  test('el Administrador general de la empresa ve el avance del proyecto en Inicio y el Roadmap (decisión 04/12/2026)', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    expect(await screen.findByRole('heading', { name: 'Avance del proyecto' })).toBeInTheDocument()
    const nav = await screen.findByRole('navigation', { name: 'Navegación principal' })
    expect(within(nav).getByText('Roadmap del proyecto')).toBeInTheDocument()
  })

  test('el soporte Nexoon ve el widget de avance con datos reales y el Roadmap', async () => {
    renderApp('/login')
    await loginAs(USERS.soporte)
    expect(await screen.findByRole('heading', { name: 'Avance del proyecto' })).toBeInTheDocument()
    expect(await screen.findByLabelText('10,9 %')).toBeInTheDocument()
    expect(screen.getByText(/F2 · Fundación frontend y sistema de diseño/)).toBeInTheDocument()

    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    await userEvent.click(within(nav).getByText('Roadmap del proyecto'))
    expect(await screen.findByRole('heading', { name: 'Roadmap del proyecto', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('Análisis y planificación')).toBeInTheDocument()
  })
})

describe('cambio de empresa (regresión)', () => {
  test('al cambiar de empresa no se envía la sucursal de la empresa anterior', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    await screen.findByRole('button', { name: 'Cambiar de empresa' })
    expect(screen.getAllByText('Cacharrería Demo').length).toBeGreaterThan(0)

    await userEvent.click(screen.getByRole('button', { name: 'Cambiar de empresa' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: COMPANY_B.name }))

    await waitFor(() => expect(screen.getAllByText(COMPANY_B.name).length).toBeGreaterThan(0))
    expect(screen.queryByText('Cacharrería Demo')).not.toBeInTheDocument()
    // La última llamada a /auth/me (ya con el token de B) no llevó la sucursal "Principal" de A
    await waitFor(() => expect(mockState.lastBranchHeaders.at(-1)).toBeNull())
    expect(screen.queryByText('No se pudo cambiar de empresa')).not.toBeInTheDocument()
  })
})
