import { useId, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Pencil, Plus, Store } from 'lucide-react'
import { Badge, Button, DataTable, Input, Modal, Switch, Tooltip } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { useBranches, useCompany, useSaveBranch } from '../api/settings.api'
import { SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const schema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio.').max(10, 'Máximo 10 caracteres.').regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, guion o guion bajo.'),
  name: z.string().trim().min(1, 'El nombre es obligatorio.').max(100),
  address: z.string().trim().max(200).optional(),
  phone: z.string().trim().max(30).optional(),
  isActive: z.boolean(),
})

function BranchModal({ branch, open, onOpenChange }) {
  const formId = useId()
  const { create, update } = useSaveBranch()
  const editing = Boolean(branch)
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: {
      code: branch?.code ?? '',
      name: branch?.name ?? '',
      address: branch?.address ?? '',
      phone: branch?.phone ?? '',
      isActive: branch?.isActive ?? true,
    },
  })
  const pending = create.isPending || update.isPending

  const onSubmit = async (v) => {
    const body = { code: v.code, name: v.name, address: v.address || null, phone: v.phone || null }
    try {
      if (editing) await update.mutateAsync({ uuid: branch.uuid, version: branch.version, ...body, isActive: v.isActive })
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
      title={editing ? `Editar ${branch.name}` : 'Nueva sucursal'}
      description={editing ? 'Los cambios quedan registrados en la auditoría.' : 'Se crea con su propia numeración de documentos.'}
      icon={<Store size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {editing ? 'Guardar' : 'Crear sucursal'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.grid2}>
          <Input label="Código" required placeholder="NOR" hint="Corto: aparece en reportes." error={errors.code?.message} {...register('code')} />
          <Input label="Nombre" required placeholder="Sucursal Norte" error={errors.name?.message} {...register('name')} />
        </div>
        <Input label="Dirección" error={errors.address?.message} {...register('address')} />
        <Input label="Teléfono" error={errors.phone?.message} {...register('phone')} />
        {editing && (
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => (
              <Switch label="Sucursal activa" description="Una sucursal inactiva no vende ni aparece en el selector; su historial se conserva." checked={field.value} onCheckedChange={field.onChange} />
            )}
          />
        )}
      </form>
    </Modal>
  )
}

export function BranchesPage() {
  const query = useBranches()
  const company = useCompany()
  const { can } = useAuth()
  const canManage = can({ permission: 'branches.manage' })
  const [modal, setModal] = useState({ open: false, branch: null })
  const limits = company.data?.subscription
  const atLimit = limits?.limits && limits.usage.branches >= limits.limits.branches

  const columns = useMemo(
    () => [
      { accessorKey: 'code', header: 'Código', cell: ({ getValue }) => <span className={styles.code}>{getValue()}</span> },
      {
        accessorKey: 'name',
        header: 'Sucursal',
        cell: ({ row }) => (
          <span className={styles.cellMain}>
            <strong>{row.original.name}</strong>
            {row.original.address && <small>{row.original.address}</small>}
          </span>
        ),
      },
      { accessorKey: 'phone', header: 'Teléfono', cell: ({ getValue }) => getValue() || '—' },
      { accessorKey: 'activeRegisters', header: 'Cajas', meta: { align: 'right', numeric: true } },
      {
        accessorKey: 'isActive',
        header: 'Estado',
        cell: ({ getValue }) => (getValue() ? <Badge tone="success" dot size="sm">Activa</Badge> : <Badge size="sm">Inactiva</Badge>),
      },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              meta: { align: 'right' },
              cell: ({ row }) => (
                <div className={styles.rowActions}>
                  <Tooltip content="Editar">
                    <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${row.original.name}`} onClick={() => setModal({ open: true, branch: row.original })}>
                      <Pencil />
                    </Button>
                  </Tooltip>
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
      title="Sucursales"
      description={
        limits?.limits ? `Usas ${limits.usage.branches} de ${limits.limits.branches} sucursales activas de tu plan.` : 'Puntos de venta físicos de tu empresa.'
      }
      action={
        canManage && (
          <Tooltip content={atLimit ? 'Alcanzaste el límite de sucursales de tu plan' : null}>
            <span>
              <Button iconLeft={<Plus />} onClick={() => setModal({ open: true, branch: null })} disabled={atLimit}>
                Nueva sucursal
              </Button>
            </span>
          </Tooltip>
        )
      }
    >
      <LoadState query={query} />
      {query.data && (
        <DataTable columns={columns} data={query.data} getRowId={(r) => r.uuid} searchPlaceholder="Buscar sucursal…" aria-label="Sucursales" emptyTitle="Aún no hay sucursales" />
      )}
      <BranchModal {...modal} onOpenChange={(open) => setModal((m) => ({ ...m, open }))} />
    </SettingsSection>
  )
}
