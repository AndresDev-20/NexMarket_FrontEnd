// Cajas · cierre de turno (flujo clave, política de pruebas F5+): se cuenta por billetes, se envía con clave de
// idempotencia, se muestra la diferencia; si supera el umbral se exige la observación y se reintenta con la misma clave.
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { server } from './mocks/server'
import { CloseStudio } from '../features/cash/components/CloseStudio'

const session = { uuid: 's-1', number: 'CJ-000001', openingFloat: '100000.00', register: { code: 'C1', name: 'Caja 1' }, cashier: { name: 'Ana' } }

function setup({ firstError } = {}) {
  const posts = []
  server.use(
    http.get('*/cash/catalog', () =>
      HttpResponse.json({ data: { denominations: [{ uuid: 'd-50', kind: 'bill', value: '50000.00' }, { uuid: 'd-10', kind: 'bill', value: '10000.00' }], methods: [], differenceThreshold: '5000.00' } }),
    ),
    http.post('*/cash/sessions/s-1/close', async ({ request }) => {
      const body = await request.json()
      posts.push({ body, key: request.headers.get('Idempotency-Key') })
      if (firstError && posts.length === 1) {
        return HttpResponse.json({ error: { code: 'CASH_CLOSE_NOTES_REQUIRED', message: 'La diferencia supera $ 5.000: escribe qué pasó.' } }, { status: 422 })
      }
      return HttpResponse.json({ data: { ...session, status: 'closed', closedAt: new Date().toISOString(), expectedCash: '120000.00', countedCash: '100000.00', difference: '-20000.00', needsReview: true, closeReport: {} } })
    }),
  )
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const onClosed = vi.fn()
  render(
    <QueryClientProvider client={qc}>
      <CloseStudio session={session} onClose={() => {}} onClosed={onClosed} />
    </QueryClientProvider>,
  )
  return { posts, onClosed }
}

describe('Cerrar turno', () => {
  test('cuenta por billetes, envía con clave de idempotencia y muestra el faltante', async () => {
    const { posts, onClosed } = setup()
    const add50 = await screen.findByRole('button', { name: /Agregar un \$\s?50\.000/ })
    await userEvent.click(add50)
    await userEvent.click(add50)
    await userEvent.click(screen.getByRole('button', { name: /Siguiente/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Cerrar turno$/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0].body.lines).toEqual([{ denominationId: 'd-50', quantity: 2 }])
    expect(posts[0].key).toBeTruthy()
    expect((await screen.findAllByText('Faltante')).length).toBeGreaterThan(0)
    expect(screen.getByText(/marcado para revisión/)).toBeInTheDocument()
    expect(onClosed).toHaveBeenCalled()
  })

  test('si la diferencia supera el umbral pide la observación y reintenta con la misma clave', async () => {
    const { posts } = setup({ firstError: true })
    await userEvent.click(await screen.findByRole('button', { name: /Agregar un \$\s?50\.000/ }))
    await userEvent.click(screen.getByRole('button', { name: /Siguiente/ }))
    await userEvent.click(screen.getByRole('button', { name: /^Cerrar turno$/ }))
    const notes = await screen.findByLabelText(/Observación \(obligatoria\)/)
    await userEvent.type(notes, 'Se pagó un domicilio sin registrar')
    await userEvent.click(screen.getByRole('button', { name: /^Cerrar turno$/ }))
    await waitFor(() => expect(posts).toHaveLength(2))
    expect(posts[1].body.notes).toBe('Se pagó un domicilio sin registrar')
    expect(posts[1].key).toBe(posts[0].key)
  })
})
