// F3 · Pantallas de configuración y consola de empresas.
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderApp } from './renderApp'
import { USERS } from './mocks/server'
import { configState } from './mocks/configHandlers'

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

describe('Configuración de la empresa', () => {
  test('el menú lleva a Configuración y abre la sección Empresa con el uso del plan', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    await userEvent.click(within(nav).getByText('Configuración'))
    expect(await screen.findByRole('heading', { name: 'Datos de la empresa' })).toBeInTheDocument()
    expect(window.location.pathname).toBe('/configuracion/empresa')
    expect(screen.getByDisplayValue('NIT 900.000.001-7')).toBeInTheDocument()
    // El plan aparece en la portada del módulo y en la sección Empresa
    expect(screen.getAllByText('Estándar')).toHaveLength(2)
    const sections = screen.getByRole('navigation', { name: 'Secciones de configuración' })
    // 10 secciones: F17 agregó «Documentos» (logo, tirilla y PDF)
    expect(within(sections).getAllByRole('link')).toHaveLength(10)
  })

  test('editar la empresa envía la versión; un conflicto avisa y recarga', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/configuracion/empresa')
    const tradeName = await screen.findByLabelText('Nombre comercial')
    await userEvent.clear(tradeName)
    await userEvent.type(tradeName, 'La Económica')
    await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }))
    expect(await screen.findByText('Datos de la empresa guardados')).toBeInTheDocument()
    expect(configState().calls.at(-1)).toMatchObject({ path: '/company', body: { version: 0, tradeName: 'La Económica', email: null } })

    // Otro usuario cambia la empresa mientras tanto
    configState().company.version = 5
    await userEvent.type(screen.getByLabelText('Teléfono'), '6045551234')
    await userEvent.click(screen.getByRole('button', { name: /guardar cambios/i }))
    expect(await screen.findByText('Otro usuario modificó este registro')).toBeInTheDocument()
  })

  test('políticas: activar responsable de IVA cambia el tratamiento del IVA de compras', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/configuracion/politicas')
    expect(await screen.findByText(/se sumará al costo de la mercancía/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('switch', { name: /responsable de IVA/i }))
    expect(screen.getByText(/se registrará como descontable/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /guardar políticas/i }))
    expect(await screen.findByText('Políticas guardadas')).toBeInTheDocument()
    expect(configState().calls.at(-1).body).toMatchObject({ vatResponsible: true, version: 0, cashRoundingUnit: '0' })
  })

  test('sucursales: un código repetido se muestra en el campo; luego se crea', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/configuracion/sucursales')
    expect(await screen.findByText('Usas 1 de 2 sucursales activas de tu plan.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /nueva sucursal/i }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Código/), 'prin')
    await userEvent.type(within(dialog).getByLabelText(/Nombre/), 'Norte')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear sucursal' }))
    expect(await within(dialog).findByText('Ya existe una sucursal con ese código.')).toBeInTheDocument()

    const code = within(dialog).getByLabelText(/Código/)
    await userEvent.clear(code)
    await userEvent.type(code, 'NOR')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear sucursal' }))
    expect(await screen.findByText('«Norte» se creó')).toBeInTheDocument()
    expect(await screen.findByRole('cell', { name: 'Norte' })).toBeInTheDocument()
  })

  test('impuestos: gravado exige tarifa; exento y excluido no la piden', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/configuracion/impuestos')
    expect(await screen.findByText('IVA 19 %')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: /nuevo impuesto/i }))
    const dialog = await screen.findByRole('dialog')
    await userEvent.type(within(dialog).getByLabelText(/Código/), 'ICO8')
    await userEvent.type(within(dialog).getByLabelText(/Nombre/), 'Impuesto al consumo')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear impuesto' }))
    expect(await within(dialog).findByText('Tarifa entre 0 y 100 (ej. 19).')).toBeInTheDocument()

    await userEvent.type(within(dialog).getByLabelText('Tarifa (%)'), '8')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Crear impuesto' }))
    await waitFor(() => expect(configState().calls.at(-1)).toMatchObject({ path: '/taxes', body: { code: 'ICO8', kind: 'taxed', rate: '8' } }))
  })

  test('numeración: el consecutivo no puede retroceder (validación en pantalla)', async () => {
    renderApp('/login')
    await loginAs(USERS.admin)
    go('/configuracion/numeracion')
    // Con las 7 suites en paralelo, la pantalla diferida puede tardar más de 10 s en cargarse la primera vez
    await userEvent.click(await screen.findByRole('button', { name: 'Editar numeración de Comprobante de venta' }, { timeout: 25000 }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByText('V-000120')).toBeInTheDocument()
    const next = within(dialog).getByLabelText('Siguiente número')
    await userEvent.clear(next)
    await userEvent.type(next, '50')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Guardar' }))
    expect(await within(dialog).findByText(/No puede ser menor a 120/)).toBeInTheDocument()

    await userEvent.clear(next)
    await userEvent.type(next, '2000')
    expect(within(dialog).getByText('V-002000')).toBeInTheDocument() // vista previa en vivo
  })
})

describe('permisos en configuración', () => {
  test('un usuario de consulta ve solo sus secciones y sin botones de administración', async () => {
    renderApp('/login')
    await loginAs(USERS.consulta)
    go('/configuracion')
    const sections = await screen.findByRole('navigation', { name: 'Secciones de configuración' })
    expect(within(sections).getAllByRole('link').map((l) => l.textContent)).toEqual([expect.stringMatching(/^Empresa/), expect.stringMatching(/^Sucursales/)])
    expect(await screen.findByLabelText(/Razón social/)).toBeDisabled()
    expect(screen.queryByRole('button', { name: /guardar cambios/i })).not.toBeInTheDocument()

    go('/configuracion/sucursales')
    expect(await screen.findByRole('cell', { name: 'Principal' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /nueva sucursal/i })).not.toBeInTheDocument()

    go('/configuracion/impuestos')
    expect(await screen.findByText('No tienes acceso a esta sección')).toBeInTheDocument()
  })
})

describe('consola de empresas (Nexoon)', () => {
  test('crear empresa exige definir el IVA y muestra la contraseña temporal una sola vez', async () => {
    renderApp('/login')
    await loginAs(USERS.soporte)
    const nav = screen.getByRole('navigation', { name: 'Navegación principal' })
    await userEvent.click(within(nav).getByText('Empresas'))
    expect(await screen.findByText('Aún no hay empresas')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /nueva empresa/i }))
    const drawer = await screen.findByRole('dialog')
    await userEvent.type(within(drawer).getByLabelText(/Razón social/), 'Papelería El Estudiante S.A.S.')
    await userEvent.type(within(drawer).getByLabelText(/Número/), '901234567')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Siguiente' }))
    // Paso 2: el IVA es obligatorio para avanzar
    await userEvent.click(await within(drawer).findByRole('button', { name: 'Siguiente' }))
    expect(await within(drawer).findByText(/Indica si es responsable de IVA/)).toBeInTheDocument()
    await userEvent.click(within(drawer).getByRole('combobox', { name: /responsable de IVA/i }))
    await userEvent.click(await screen.findByRole('option', { name: /No responsable/ }))
    await userEvent.click(within(drawer).getByRole('button', { name: 'Siguiente' }))
    // Paso 3: sucursal y administrador
    await userEvent.type(await within(drawer).findByLabelText(/^Usuario/), 'gerente.estudiante')
    await userEvent.click(within(drawer).getByRole('button', { name: 'Crear empresa' }))

    const done = await screen.findByRole('dialog', { name: /está lista/ })
    expect(within(done).getByText('Nxabc123def9')).toBeInTheDocument()
    expect(configState().calls.at(-1).body).toMatchObject({ vatResponsible: false, idNumber: '901234567', branch: { code: 'PRIN', name: 'Principal' }, admin: { username: 'gerente.estudiante' } })

    await userEvent.click(within(done).getByRole('button', { name: 'Entendido' }))
    await waitFor(() => expect(screen.queryByText('Nxabc123def9')).not.toBeInTheDocument())
    expect(await screen.findByText('Papelería El Estudiante S.A.S.')).toBeInTheDocument()
  })
})
