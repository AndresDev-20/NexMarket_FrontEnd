import { useState } from 'react'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Badge, Button, Checkbox, ConfirmDialog, DataTable, EmptyState, Input, KpiCard, MoneyInput, Tabs } from '../design-system'

describe('Button', () => {
  test('en carga queda deshabilitado y anuncia aria-busy', async () => {
    const onClick = vi.fn()
    render(
      <Button loading onClick={onClick}>
        Guardar
      </Button>,
    )
    const btn = screen.getByRole('button', { name: /guardar/i })
    expect(btn).toBeDisabled()
    expect(btn).toHaveAttribute('aria-busy', 'true')
    await userEvent.click(btn)
    expect(onClick).not.toHaveBeenCalled()
  })
})

describe('Input', () => {
  test('liga etiqueta, error y aria-invalid', () => {
    render(<Input label="Código de barras" error="Ya existe" />)
    const input = screen.getByLabelText('Código de barras')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription('Ya existe')
    expect(screen.getByRole('alert')).toHaveTextContent('Ya existe')
  })
  test('mostrar/ocultar contraseña', async () => {
    render(<Input label="Contraseña" type="password" />)
    const input = screen.getByLabelText('Contraseña')
    expect(input).toHaveAttribute('type', 'password')
    await userEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(input).toHaveAttribute('type', 'text')
  })
})

describe('MoneyInput', () => {
  function Harness() {
    const [value, setValue] = useState('')
    return (
      <>
        <MoneyInput label="Precio" value={value} onValueChange={setValue} />
        <output data-testid="raw">{value}</output>
      </>
    )
  }
  test('muestra $ 1.250.000 y entrega "1250000" como string', async () => {
    render(<Harness />)
    await userEvent.type(screen.getByLabelText('Precio'), '1250000')
    expect(screen.getByLabelText('Precio')).toHaveValue('1.250.000')
    expect(screen.getByTestId('raw')).toHaveTextContent(/^1250000$/)
  })
})

describe('Checkbox y Tabs', () => {
  test('checkbox se marca con clic', async () => {
    const onChange = vi.fn()
    render(<Checkbox label="Incluye IVA" onCheckedChange={onChange} />)
    await userEvent.click(screen.getByRole('checkbox', { name: 'Incluye IVA' }))
    expect(onChange).toHaveBeenCalledWith(true)
    expect(screen.getByRole('checkbox')).toHaveAttribute('data-state', 'checked')
  })
  test('tabs cambian el contenido', async () => {
    render(
      <Tabs
        aria-label="Producto"
        items={[
          { value: 'a', label: 'General', content: <p>Contenido general</p> },
          { value: 'b', label: 'Precios', content: <p>Listas de precios</p> },
        ]}
      />,
    )
    expect(screen.getByText('Contenido general')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('tab', { name: 'Precios' }))
    expect(screen.getByText('Listas de precios')).toBeInTheDocument()
  })
})

describe('ConfirmDialog (operaciones críticas)', () => {
  test('exige motivo antes de confirmar y lo entrega recortado', async () => {
    const onConfirm = vi.fn()
    render(<ConfirmDialog open onOpenChange={() => {}} title="¿Anular la venta?" confirmLabel="Anular" requireReason onConfirm={onConfirm} />)
    const dialog = screen.getByRole('dialog')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Anular' }))
    expect(onConfirm).not.toHaveBeenCalled()
    expect(within(dialog).getByRole('alert')).toHaveTextContent(/al menos 5 caracteres/)

    await userEvent.type(within(dialog).getByLabelText(/Motivo/), '  Error del cajero  ')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Anular' }))
    expect(onConfirm).toHaveBeenCalledWith('Error del cajero')
  })
})

describe('KpiCard', () => {
  test('sin dato muestra estado pendiente honesto, nunca una cifra', () => {
    render(<KpiCard label="Ventas de hoy" value={null} hint="Se activa con el POS" pendingBadge="Pronto · F11" />)
    expect(screen.getByText('—')).toBeInTheDocument()
    expect(screen.getByText('Pronto · F11')).toBeInTheDocument()
  })
  test('con dato expone el valor final formateado', () => {
    render(<KpiCard label="Ventas" value={4580000} format={(n) => `$ ${Math.round(n)}`} />)
    expect(screen.getByLabelText('$ 4580000')).toBeInTheDocument()
  })
})

describe('DataTable (TanStack Table v9)', () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({ sku: `SKU-${String(i + 1).padStart(2, '0')}`, name: `Producto ${String.fromCharCode(76 - i)}`, stock: i * 3 }))
  const columns = [
    { accessorKey: 'sku', header: 'SKU' },
    { accessorKey: 'name', header: 'Producto' },
    { accessorKey: 'stock', header: 'Stock', meta: { align: 'right', numeric: true } },
  ]
  const bodyRows = () => screen.getAllByRole('row').slice(1)

  test('pagina, ordena y busca', async () => {
    render(<DataTable columns={columns} data={rows} pageSize={5} getRowId={(r) => r.sku} aria-label="Productos" />)
    expect(bodyRows()).toHaveLength(5)
    expect(screen.getByText('1–5 de 12')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Página siguiente' }))
    expect(screen.getByText('6–10 de 12')).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: /Producto/ }))
    expect(screen.getByRole('columnheader', { name: /Producto/ })).toHaveAttribute('aria-sort', 'ascending')
    expect(within(bodyRows()[0]).getByText('Producto A')).toBeInTheDocument()

    await userEvent.type(screen.getByRole('searchbox'), 'SKU-07')
    await screen.findByText('1–1 de 1')
    expect(bodyRows()).toHaveLength(1)
  })

  test('selección de filas y estado vacío', async () => {
    const onSel = vi.fn()
    const { rerender } = render(<DataTable columns={columns} data={rows.slice(0, 3)} selectable getRowId={(r) => r.sku} onSelectionChange={onSel} />)
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'Seleccionar fila' })[1])
    expect(onSel).toHaveBeenLastCalledWith(['SKU-02'])
    expect(screen.getByText('1 seleccionada(s)')).toBeInTheDocument()

    rerender(<DataTable columns={columns} data={[]} emptyTitle="Aún no hay productos" />)
    expect(screen.getByText('Aún no hay productos')).toBeInTheDocument()
  })
})

describe('EmptyState y Badge', () => {
  test('renderizan su contenido', () => {
    render(
      <>
        <EmptyState title="Sin proveedores" description="Crea el primero" />
        <Badge tone="success">Recibida</Badge>
      </>,
    )
    expect(screen.getByRole('heading', { name: 'Sin proveedores' })).toBeInTheDocument()
    expect(screen.getByText('Recibida')).toBeInTheDocument()
  })
})
