// Catálogo · ventana de categoría (usada desde Categorías y desde la ficha del producto).
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { http, HttpResponse } from 'msw'
import { useState } from 'react'
import { server } from './mocks/server'
import { CategoryModal } from '../features/catalog/pages/CategoriesPage'

function Harness({ onCreated }) {
  const [state, setState] = useState(null)
  return (
    <>
      <button type="button" onClick={() => setState({ parentId: null })}>
        Abrir
      </button>
      <CategoryModal state={state} categories={[]} onClose={() => setState(null)} onCreated={onCreated} />
    </>
  )
}

function setup(props = {}) {
  const posts = []
  server.use(
    http.post('*/categories', async ({ request }) => {
      const body = await request.json()
      posts.push(body)
      return HttpResponse.json({ data: { uuid: `c-${posts.length}`, name: body.name, fullName: body.name } }, { status: 201 })
    }),
    http.get('*/categories', () => HttpResponse.json({ data: [] })),
    http.get('*/products', () => HttpResponse.json({ data: [], meta: { page: 1, pageSize: 24, total: 0 } })),
  )
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={qc}>
      <Harness {...props} />
    </QueryClientProvider>,
  )
  return posts
}

describe('Nueva categoría', () => {
  // Error reportado por el usuario (29/11/2026): desde la pantalla Categorías (sin onCreated) «Crear» cerraba sin guardar.
  test('desde Categorías (sin onCreated) sí guarda, y al reabrir el formulario está vacío', async () => {
    const posts = setup()
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    await userEvent.type(await screen.findByLabelText(/^Nombre/), 'Hogar')
    await userEvent.click(screen.getByRole('button', { name: /^Crear$/ }))
    await waitFor(() => expect(posts).toHaveLength(1))
    expect(posts[0]).toMatchObject({ name: 'Hogar', parentId: null })
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    expect(await screen.findByLabelText(/^Nombre/)).toHaveValue('')
  })

  test('desde el producto avisa la categoría creada para seleccionarla', async () => {
    const onCreated = vi.fn()
    const posts = setup({ onCreated })
    await userEvent.click(screen.getByRole('button', { name: 'Abrir' }))
    await userEvent.type(await screen.findByLabelText(/^Nombre/), 'Bolígrafos')
    await userEvent.click(screen.getByRole('button', { name: /^Crear$/ }))
    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(expect.objectContaining({ uuid: 'c-1', name: 'Bolígrafos' })))
    expect(posts).toHaveLength(1)
  })
})
