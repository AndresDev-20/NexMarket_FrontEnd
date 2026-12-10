/* global process */
// Venta completa en el POS (flujo clave, CLAUDE.md §12): escanear → cantidad → cobrar en efectivo → cambio → nueva venta.
import { expect, test } from '@playwright/test'

const USER = process.env.E2E_USER
const PASSWORD = process.env.E2E_PASSWORD
const BARCODE = process.env.E2E_BARCODE
const SHOTS = process.env.E2E_SHOTS // carpeta opcional para capturas de revisión visual

test.skip(!USER || !PASSWORD || !BARCODE, 'Faltan E2E_USER, E2E_PASSWORD y E2E_BARCODE')

async function login(page) {
  await page.goto('/login')
  await page.getByLabel('Usuario o correo').fill(USER)
  await page.getByLabel('Contraseña', { exact: true }).fill(PASSWORD)
  await page.getByRole('button', { name: 'Ingresar' }).click()
  await page.waitForURL((u) => !u.pathname.startsWith('/login'))
  // Sin impresión automática durante la prueba
  await page.evaluate(() => localStorage.setItem('nx.pos.autoPrint', 'false'))
}

test('venta de contado con lector de códigos, cantidad con teclado y cambio', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 })
  await login(page)
  await page.goto('/pos')
  const search = page.getByLabel('Buscar producto')
  await expect(search).toBeFocused()
  // El lector «escribe» el código y termina con Enter
  await search.pressSequentially(BARCODE, { delay: 5 })
  await search.press('Enter')
  const line = page.getByRole('list', { name: 'Carrito' }).getByRole('listitem').first()
  await expect(line).toBeVisible()
  // Existencias de la sucursal del turno en la línea (ajuste 07/12/2026)
  await expect(line.getByText(/(Hay|Pides|Agotado) /)).toBeVisible()
  await expect(search).toBeFocused()
  await search.press('+')
  await expect(line.getByLabel(/Cantidad de/)).toHaveValue('2')
  const pay = page.getByRole('button', { name: /^Cobrar/ })
  await expect(pay).toBeEnabled()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pos-1440.png` })
  // Cobro en línea (rediseño 07/12/2026): F8 lleva al «Recibido» del efectivo; un billete rápido y «Cobrar» terminan
  await page.keyboard.press('F8')
  const checkout = page.getByLabel('Cobro')
  await expect(checkout.getByLabel('Recibido')).toBeFocused()
  const bills = checkout.getByLabel('Billetes rápidos')
  // El primer billete después de «Exacto» siempre deja cambio, sea cual sea el precio del producto de prueba
  await bills.getByRole('button').nth(1).click()
  await expect(checkout.getByText('Cambio')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pos-cobro-1440.png` })
  await pay.click()
  await expect(page.getByRole('heading', { name: /^Venta V-/ })).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/pos-listo-1440.png` })
  const number = (await page.getByRole('heading', { name: /^Venta V-/ }).textContent()).replace('Venta ', '').trim()
  await page.keyboard.press('Enter')
  await expect(page.getByText('Escanea el primer producto')).toBeVisible()
  await expect(search).toBeFocused()

  // Historial: la venta aparece, se abre su comprobante y se anula con motivo
  await page.goto('/ventas')
  await page.getByRole('button', { name: new RegExp(number) }).first().click()
  const sale = page.getByRole('dialog')
  await expect(sale.getByText('Completada')).toBeVisible()
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ventas-ficha-1440.png` })
  await sale.getByRole('button', { name: 'Anular' }).click()
  await page.getByLabel('Motivo').fill('Prueba de anulación E2E')
  await page.getByRole('button', { name: 'Anular venta' }).click()
  await expect(page.getByRole('dialog').getByText('Anulada').first()).toBeVisible()
  await page.keyboard.press('Escape')
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/ventas-1440.png` })
})

test('el POS se ve completo en tableta y teléfono', async ({ page }) => {
  test.skip(!SHOTS, 'Solo para revisión visual')
  await login(page)
  for (const [w, h] of [[768, 1024], [375, 812]]) {
    await page.setViewportSize({ width: w, height: h })
    await page.goto('/pos')
    const search = page.getByLabel('Buscar producto')
    await search.pressSequentially(BARCODE, { delay: 5 })
    await search.press('Enter')
    await expect(page.getByRole('list', { name: 'Carrito' }).getByRole('listitem').first()).toBeVisible()
    await page.screenshot({ path: `${SHOTS}/pos-${w}.png` })
    await page.getByRole('button', { name: /^Cancelar/ }).click()
    await page.getByRole('button', { name: 'Vaciar carrito' }).click()
  }
})
