import { useId, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Info, Pencil, Percent, Plus, Star } from 'lucide-react'
import { Badge, Button, DataTable, Input, Modal, Select, Switch } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { formatPercent } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useSaveTax, useTaxes } from '../api/settings.api'
import { TAX_KINDS } from '../labels'
import { Notice, SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const schema = z
  .object({
    code: z.string().trim().min(1, 'El código es obligatorio.').max(20).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, guion o guion bajo.'),
    name: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
    kind: z.enum(['taxed', 'exempt', 'excluded']),
    rate: z.string().trim(),
    isDefault: z.boolean(),
    isActive: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.kind === 'taxed') {
      const n = Number(v.rate.replace(',', '.'))
      if (!v.rate || !Number.isFinite(n) || n <= 0 || n > 100) ctx.addIssue({ code: 'custom', path: ['rate'], message: 'Tarifa entre 0 y 100 (ej. 19).' })
    }
  })

function TaxModal({ tax, open, onOpenChange }) {
  const formId = useId()
  const { create, update } = useSaveTax()
  const editing = Boolean(tax)
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: {
      code: tax?.code ?? '',
      name: tax?.name ?? '',
      kind: tax?.kind ?? 'taxed',
      rate: tax ? String(Number(tax.rate)) : '',
      isDefault: tax?.isDefault ?? false,
      isActive: tax?.isActive ?? true,
    },
  })
  const kind = useWatch({ control, name: 'kind' })
  const pending = create.isPending || update.isPending

  const onSubmit = async (v) => {
    const body = { code: v.code, name: v.name, kind: v.kind, rate: v.kind === 'taxed' ? v.rate.replace(',', '.') : '0', isDefault: v.isDefault }
    try {
      if (editing) await update.mutateAsync({ uuid: tax.uuid, version: tax.version, ...body, isActive: v.isActive })
      else await create.mutateAsync(body)
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Editar ${tax.name}` : 'Nuevo impuesto'}
      description="Cada venta guarda la tarifa con que se hizo: editar aquí solo afecta lo que se venda después."
      icon={<Percent size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {editing ? 'Guardar' : 'Crear impuesto'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.grid2}>
          <Input label="Código" required placeholder="ICO8" error={errors.code?.message} {...register('code')} />
          <Input label="Nombre" required placeholder="Impuesto al consumo 8 %" error={errors.name?.message} {...register('name')} />
          <Controller
            name="kind"
            control={control}
            render={({ field }) => (
              <Select
                label="Tipo"
                options={[
                  { value: 'taxed', label: 'Gravado', description: 'Se cobra la tarifa indicada' },
                  { value: 'exempt', label: 'Exento', description: 'Tarifa 0 %, con derecho a descontar' },
                  { value: 'excluded', label: 'Excluido', description: 'No causa el impuesto' },
                ]}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          />
          <Input
            label="Tarifa (%)"
            inputMode="decimal"
            placeholder={kind === 'taxed' ? '19' : '0'}
            disabled={kind !== 'taxed'}
            hint={kind !== 'taxed' ? 'Exento y excluido siempre tienen tarifa 0.' : undefined}
            error={errors.rate?.message}
            {...register('rate')}
          />
        </div>
        <Controller
          name="isDefault"
          control={control}
          render={({ field }) => (
            <Switch label="Predeterminado" description="Se asigna a los productos nuevos. Solo puede haber uno." checked={field.value} onCheckedChange={field.onChange} disabled={tax?.isDefault} />
          )}
        />
        {editing && (
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => <Switch label="Activo" checked={field.value} onCheckedChange={field.onChange} disabled={tax?.isDefault} />}
          />
        )}
      </form>
    </Modal>
  )
}

export function TaxesPage() {
  const query = useTaxes()
  const { can } = useAuth()
  const canManage = can({ permission: 'settings.manage' })
  const [modal, setModal] = useState({ open: false, tax: null })

  const columns = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Impuesto',
        cell: ({ row }) => (
          <span className={styles.cellMain}>
            <strong>
              {row.original.name} {row.original.isDefault && <Star size={13} fill="var(--nx-warning)" color="var(--nx-warning)" aria-label="Predeterminado" />}
            </strong>
            <small>{row.original.code}</small>
          </span>
        ),
      },
      { accessorKey: 'kind', header: 'Tipo', cell: ({ getValue }) => <Badge size="sm" tone={TAX_KINDS[getValue()].tone}>{TAX_KINDS[getValue()].label}</Badge> },
      { id: 'rate', accessorFn: (t) => Number(t.rate), header: 'Tarifa', meta: { align: 'right', numeric: true }, cell: ({ getValue }) => formatPercent(getValue(), { decimals: getValue() % 1 ? 2 : 0 }) },
      { accessorKey: 'isActive', header: 'Estado', cell: ({ getValue }) => (getValue() ? <Badge tone="success" dot size="sm">Activo</Badge> : <Badge size="sm">Inactivo</Badge>) },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              meta: { align: 'right' },
              cell: ({ row }) => (
                <div className={styles.rowActions}>
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${row.original.name}`} onClick={() => setModal({ open: true, tax: row.original })}>
                    <Pencil />
                  </Button>
                </div>
              ),
            },
          ]
        : []),
    ],
    [canManage],
  )

  return (
    <SettingsSection
      title="Impuestos"
      description="Tarifas que se aplican a tus productos. Exento y excluido valen 0 %, pero son tipos distintos."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setModal({ open: true, tax: null })}>
            Nuevo impuesto
          </Button>
        )
      }
      aside={
        <Notice tone="info" icon={<Info size={16} />}>
          Las tarifas que apliques las define tu contador. NexMarket emite comprobantes internos, no factura electrónica.
        </Notice>
      }
    >
      <LoadState query={query} />
      {query.data && <DataTable columns={columns} data={query.data} getRowId={(r) => r.uuid} searchable={false} aria-label="Impuestos" />}
      <TaxModal {...modal} onOpenChange={(open) => setModal((m) => ({ ...m, open }))} />
    </SettingsSection>
  )
}
