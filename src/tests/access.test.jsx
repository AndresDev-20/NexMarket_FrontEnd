// F4 · Usuarios y permisos, PIN, recuperación de contraseña, autorización de supervisor y sesión de soporte.
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderApp } from './renderApp'
import { COMPANY_A, USERS, mockState } from './mocks/server'
import { accessState } from './mocks/accessHandlers'
import { configState } from './mocks/configHandlers'
import { SupervisorAuthorizationDialog } from '../features/access/components/SupervisorAuthorizationDialog'

async function loginAs(user) {
  await userEvent.type(await screen.findByLabelText('Usuario o correo'), user.username)
  await userEvent.type(screen.getByLabelText('Contraseña'), user.password)
  await userEvent.click(screen.getByRole('button', { name: /ingresar/i }))
  await screen.findByRole('navigation', { name: 'Navegación principal' })
}

const go = (path) => {
  window.history.pushState({}, '', path)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

const lastCall = (path) => accessState().calls.filter((c) => c.path === path).at(-1)

describe('Usuarios', () => {
  test('el menú lleva a Usuarios y permisos: lista, resumen y filtro por estado', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    await userEvent.click(within(nav).getByText('Usuarios y permisos'))
    expect(window.location.pathname).toBe('/usuarios')
    const table = await screen.findByRole('list', { name: 'Usuarios' })
    expect(within(table).getByText('Laura Gómez')).toBeInTheDocument()
    expect(within(table).getByText('Tú')).toBeInTheDocument()
    expect(within(table).getByText('Sofía Martínez')).toBeInTheDocument()
    // Por defecto solo activos
    expect(within(table).queryByText('Mario Ex')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Inactivos' }))
    expect(await within(screen.getByRole('list', { name: 'Usuarios' })).findByText('Mario Ex')).toBeInTheDocument()
    expect(screen.getByText('Pueden autorizar con PIN')).toBeInTheDocument()
  })

  test('crear usuario: valida, envía rol y sucursales, y muestra la contraseña temporal una sola vez', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/usuarios')
    await userEvent.click(await screen.findByRole('button', { name: /nuevo usuario/i }))
    const drawer = await screen.findByRole('dialog')
    const next = () => userEvent.click(within(drawer).getByRole('button', { name: 'Siguiente' }))

    // Paso 1: el usuario no admite espacios (no deja avanzar)
    await userEvent.type(within(drawer).getByLabelText(/^Usuario/), 'ana caja')
    await next()
    expect(await within(drawer).findByText(/sin espacios/)).toBeInTheDocument()
    await userEvent.clear(within(drawer).getByLabelText(/^Usuario/))
    await userEvent.type(within(drawer).getByLabelText(/^Usuario/), 'Ana.Caja')
    await userEvent.type(within(drawer).getByLabelText(/Nombre completo/), 'Ana Caja')
    await next()
    // Paso 2: el rol es obligatorio
    await within(drawer).findByRole('radio', { name: 'Cajero' })
    await next()
    expect(await within(drawer).findByText('Selecciona un rol.')).toBeInTheDocument()
    await userEvent.click(within(drawer).getByRole('radio', { name: 'Cajero' }))
    await next()
    // Paso 3: sucursales
    await userEvent.click(await within(drawer).findByRole('checkbox', { name: 'Sur' }))
    await userEvent.click(within(drawer).getByRole('button', { name: /crear usuario/i }))

    expect(await screen.findByText('Ana Caja ya puede ingresar')).toBeInTheDocument()
    expect(screen.getByTestId('temporary-password')).toHaveTextContent('Nxa1b2c3d4e57')
    expect(lastCall('/users').body).toEqual({ username: 'ana.caja', fullName: 'Ana Caja', email: null, roleId: 'r-caj', allBranches: false, branchIds: ['a2a2a2a2-0000-4000-8000-000000000002'] })
  })

  test('usuario ya tomado: el error aparece en el campo', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/usuarios')
    await userEvent.click(await screen.findByRole('button', { name: /nuevo usuario/i }))
    const drawer = await screen.findByRole('dialog')
    await userEvent.type(within(drawer).getByLabelText(/^Usuario/), 'sofia.sup')
    await userEvent.type(within(drawer).getByLabelText(/Nombre completo/), 'Otra Sofía')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Siguiente' }))
    await userEvent.click(await within(drawer).findByRole('radio', { name: 'Cajero' }))
    await userEvent.click(within(drawer).getByRole('button', { name: 'Siguiente' }))
    await userEvent.click(await within(drawer).findByRole('switch', { name: /Todas las sucursales/ }))
    await userEvent.click(within(drawer).getByRole('button', { name: /crear usuario/i }))
    // El error del servidor lleva al paso y al campo del usuario
    expect(await within(drawer).findByText('Ese nombre de usuario no está disponible. Elige otro.')).toBeInTheDocument()
  })

  test('restablecer contraseña e inactivar desde el menú de la fila (con confirmación)', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/usuarios')
    await userEvent.click(await screen.findByRole('button', { name: 'Acciones de Sofía Martínez' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Restablecer contraseña/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Restablecer' }))
    expect(await screen.findByTestId('temporary-password')).toHaveTextContent('Nxffee99887')
    await userEvent.click(screen.getByRole('button', { name: 'Entendido' }))

    await userEvent.click(screen.getByRole('button', { name: 'Acciones de Sofía Martínez' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Inactivar/ }))
    expect(screen.getByText(/sus sesiones abiertas se cerrarán/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Inactivar' }))
    await waitFor(() => expect(lastCall('/users/u-sofia').body).toEqual({ version: 2, status: 'inactive' }))
  })

  test('sin permisos de usuarios no ve el menú y la ruta muestra "sin permiso"', async () => {
    renderApp('/login')
    await loginAs(USERS.consulta)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    expect(within(nav).queryByText('Usuarios y permisos')).not.toBeInTheDocument()
    go('/usuarios')
    expect(await screen.findByText(/no tienes acceso a esta sección/i)).toBeInTheDocument()
  })
})

describe('Roles y permisos', () => {
  test('editar la matriz de un rol muestra la barra de cambios y guarda los permisos', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/usuarios/roles')
    const roles = await screen.findByRole('navigation', { name: 'Roles' })
    // El administrador general es de solo lectura
    expect(screen.getByText(/siempre tiene todos los permisos/)).toBeInTheDocument()

    await userEvent.click(within(roles).getByRole('button', { name: /Cajero/ }))
    expect(await screen.findByRole('heading', { name: 'Cajero' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /Ventas y POS/ }))
    await userEvent.click(await screen.findByRole('switch', { name: 'Anular ventas' }))
    const bar = await screen.findByRole('region', { name: 'Cambios sin guardar' })
    await userEvent.click(within(bar).getByRole('button', { name: /guardar rol/i }))
    await waitFor(() => expect(lastCall('/roles/r-caj').body).toMatchObject({ version: 0, permissions: ['sales.create', 'sales.void'], maxDiscountPct: '5' }))
    expect(await screen.findByText('Rol «Cajero» guardado')).toBeInTheDocument()
  })

  test('crear un rol copiando los permisos de otro', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/usuarios/roles')
    await userEvent.click(await screen.findByRole('button', { name: /nuevo rol/i }))
    const modal = await screen.findByRole('dialog', { name: 'Nuevo rol' })
    await userEvent.type(within(modal).getByLabelText(/Nombre/), 'Cajero nocturno')
    await userEvent.click(within(modal).getByRole('combobox', { name: /Copiar permisos de/ }))
    await userEvent.click(await screen.findByRole('option', { name: /Supervisor/ }))
    await userEvent.click(within(modal).getByRole('button', { name: /crear rol/i }))
    await waitFor(() => expect(lastCall('/roles').body).toEqual({ name: 'Cajero nocturno', description: null, permissions: ['sales.create', 'sales.void'], maxDiscountPct: '15', maxPriceOverridePct: '15' }))
    expect(await screen.findByRole('heading', { name: 'Cajero nocturno' })).toBeInTheDocument()
  })
})

describe('PIN y recuperación de contraseña', () => {
  test('crear PIN desde el menú de usuario: rechaza secuencias y confirma con la contraseña', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    await userEvent.click(screen.getByRole('button', { name: 'Menú de usuario' }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Crear PIN de autorización/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Crear PIN de autorización' })
    await userEvent.type(within(dialog).getByLabelText('Nuevo PIN'), '123456')
    await userEvent.type(within(dialog).getByLabelText('Repite el PIN'), '123456')
    await userEvent.type(within(dialog).getByLabelText('Tu contraseña'), USERS.admin.password)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear PIN' }))
    expect(await within(dialog).findByText(/Evita secuencias/)).toBeInTheDocument()

    await userEvent.clear(within(dialog).getByLabelText('Nuevo PIN'))
    await userEvent.type(within(dialog).getByLabelText('Nuevo PIN'), '482915')
    await userEvent.clear(within(dialog).getByLabelText('Repite el PIN'))
    await userEvent.type(within(dialog).getByLabelText('Repite el PIN'), '482915')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear PIN' }))
    expect(await screen.findByText('PIN creado')).toBeInTheDocument()
    expect(mockState.user.hasPin).toBe(true)
  })

  test('olvidé mi contraseña: desde el login, siempre el mismo mensaje', async () => {
    renderApp('/login')
    await userEvent.click(await screen.findByRole('link', { name: /olvidaste tu contraseña/i }))
    // Mismo rótulo que el login: se espera a que cargue la pantalla de recuperación antes de escribir
    await screen.findByRole('heading', { name: 'Recupera tu acceso' })
    await userEvent.type(await screen.findByLabelText('Usuario o correo'), 'ana@example.com')
    await userEvent.click(screen.getByRole('button', { name: /enviar enlace/i }))
    expect(await screen.findByText('Revisa tu correo')).toBeInTheDocument()
    expect(mockState.forgot).toEqual(['ana@example.com'])
  })

  test('enlace del correo: crea la nueva contraseña; un enlace vencido ofrece pedir otro', async () => {
    renderApp('/restablecer?token=token-valido')
    await userEvent.type(await screen.findByLabelText('Nueva contraseña'), 'NuevaClave2026')
    await userEvent.type(screen.getByLabelText('Confirmar contraseña'), 'NuevaClave2026')
    await userEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))
    expect(await screen.findByText('Contraseña actualizada')).toBeInTheDocument()
    expect(mockState.resets.at(-1)).toEqual({ token: 'token-valido', newPassword: 'NuevaClave2026' })
  })

  test('enlace vencido o usado', async () => {
    renderApp('/restablecer?token=vencido')
    await userEvent.type(await screen.findByLabelText('Nueva contraseña'), 'NuevaClave2026')
    await userEvent.type(screen.getByLabelText('Confirmar contraseña'), 'NuevaClave2026')
    await userEvent.click(screen.getByRole('button', { name: /guardar contraseña/i }))
    expect(await screen.findByText('El enlace ya no sirve')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /solicitar un enlace nuevo/i })).toHaveAttribute('href', '/recuperar')
  })
})

describe('Autorización de supervisor', () => {
  const renderDialog = (onAuthorized) =>
    render(
      <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>
        <SupervisorAuthorizationDialog open onOpenChange={() => {}} action="sales.discount" pct={12} onAuthorized={onAuthorized} />
      </QueryClientProvider>,
    )

  test('PIN incorrecto muestra el error y limpia el PIN; el correcto devuelve quién autorizó', async () => {
    const onAuthorized = vi.fn()
    renderDialog(onAuthorized)
    expect(screen.getByText('Descuento sobre tu límite')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Usuario de quien autoriza'), 'Sofia.Sup')
    await userEvent.type(screen.getByLabelText('PIN'), '000001')
    await userEvent.click(screen.getByRole('button', { name: 'Autorizar' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('La autorización no fue aprobada')
    expect(screen.getByLabelText('PIN')).toHaveValue('')

    await userEvent.type(screen.getByLabelText('PIN'), '482915')
    await userEvent.click(screen.getByRole('button', { name: 'Autorizar' }))
    await waitFor(() => expect(onAuthorized).toHaveBeenCalledWith(expect.objectContaining({ token: 'tok', authorizer: expect.objectContaining({ fullName: 'Sofía Martínez' }) })))
    expect(accessState().calls.at(-1).body).toEqual({ action: 'sales.discount', username: 'sofia.sup', pin: '482915', pct: '12' })
  })
})

describe('Sesión de soporte Nexoon', () => {
  test('entrar con motivo muestra el aviso permanente; terminarla vuelve a la consola', async () => {
    configState().companies.push({ uuid: COMPANY_A.uuid, legalName: 'Cacharrería Demo S.A.S.', tradeName: COMPANY_A.name, idType: 'NIT', idNumber: '900000001', checkDigit: '7', status: 'active', version: 0, subscription: null })
    renderApp('/login')
    await loginAs(USERS.soporte)
    await userEvent.click(within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByText('Empresas'))
    await screen.findByRole('table', { name: 'Empresas' })
    await userEvent.click(await screen.findByRole('button', { name: `Acciones de ${'Cacharrería Demo S.A.S.'}` }))
    await userEvent.click(await screen.findByRole('menuitem', { name: /Entrar como soporte/ }))
    await userEvent.type(await screen.findByLabelText(/Motivo del soporte/), 'Corto')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar como soporte' }))
    expect(await screen.findByText(/al menos 10 caracteres/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Motivo del soporte/), ': revisar usuarios del cliente')
    await userEvent.click(screen.getByRole('button', { name: 'Entrar como soporte' }))

    expect(await screen.findByText(`Sesión de soporte en ${COMPANY_A.name}`)).toBeInTheDocument()
    expect(screen.getByText(/Motivo: Corto: revisar usuarios del cliente/)).toBeInTheDocument()
    // Durante el soporte se ven los módulos de la empresa
    expect(within(screen.getByRole('navigation', { name: 'Navegación principal' })).getByText('Usuarios y permisos')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /terminar soporte/i }))
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /terminar soporte/i }))
    await waitFor(() => expect(window.location.pathname).toBe('/plataforma/empresas'))
    await waitFor(() => expect(screen.queryByText(/Sesión de soporte en/)).not.toBeInTheDocument())
  })
})
