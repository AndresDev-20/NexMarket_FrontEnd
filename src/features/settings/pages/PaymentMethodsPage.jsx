import { useId, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { Banknote, CreditCard, HandCoins, Landmark, Lock, Pencil, Plus, Wallet } from 'lucide-react'
import { Badge, Button, DataTable, Input, Modal, Select, Switch, Tooltip } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { useAccounts, usePaymentMethods, useSavePaymentMethod } from '../api/settings.api'
import { PAYMENT_KINDS } from '../labels'
import { SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const KIND_ICON = { cash: Banknote, transfer: Landmark, card: CreditCard, credit: Wallet, customer_credit: Wallet, financing: HandCoins, other: Wallet }
// Cuentas a las que puede ir un medio propio (el backend valida lo mismo)
const MONEY_ACCOUNTS = ['CASH_VAULT', 'BANK', 'CARD_CLEARING']

const schema = z.object({
  code: z.string().trim().min(1, 'El código es obligatorio.').max(20).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, guion o guion bajo.'),
  name: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
  kind: z.string(),
  accountId: z.string().min(1, 'Selecciona la cuenta.'),
  requiresReference: z.boolean(),
  isActive: z.boolean(),
})

function MethodModal({ method, open, onOpenChange, accounts }) {
  const formId = useId()
  const { create, update } = useSavePaymentMethod()
  const editing = Boolean(method)
  const system = Boolean(method?.isSystem)
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: {
      code: method?.code ?? '',
      name: method?.name ?? '',
      kind: method?.kind ?? 'transfer',
      accountId: method?.account?.uuid ?? accounts.find((a) => a.systemKey === 'BANK')?.uuid ?? '',
      requiresReference: method?.requiresReference ?? true,
      isActive: method?.isActive ?? true,
    },
  })
  const pending = create.isPending || update.isPending
  const accountOptions = accounts
    .filter((a) => MONEY_ACCOUNTS.includes(a.systemKey) || a.uuid === method?.account?.uuid)
    .map((a) => ({ value: a.uuid, label: a.name, description: `Cuenta ${a.code}` }))

  const onSubmit = async (v) => {
    try {
      if (editing) {
        await update.mutateAsync({
          uuid: method.uuid,
          version: method.version,
          name: v.name,
          requiresReference: v.requiresReference,
          isActive: v.isActive,
          ...(!system && { code: v.code, accountId: v.accountId }),
        })
      } else {
        await create.mutateAsync({ code: v.code, name: v.name, kind: v.kind, accountId: v.accountId, requiresReference: v.requiresReference })
      }
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Editar ${method.name}` : 'Nuevo medio de pago'}
      description="Ej. Nequi, Daviplata, un datáfono adicional. El dinero entra a la cuenta que elijas."
      icon={<CreditCard size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {editing ? 'Guardar' : 'Crear medio'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className={styles.grid2}>
          <Input label="Código" required disabled={system} placeholder="NEQUI" error={errors.code?.message} {...register('code')} />
          <Input label="Nombre" required placeholder="Nequi" error={errors.name?.message} {...register('name')} />
          <Controller
            name="kind"
            control={control}
            render={({ field }) => (
              <Select
                label="Tipo"
                options={
                  editing
                    ? [{ value: method.kind, label: PAYMENT_KINDS[method.kind] }]
                    : [
                        { value: 'transfer', label: 'Transferencia' },
                        { value: 'card', label: 'Tarjeta' },
                        { value: 'other', label: 'Otro' },
                      ]
                }
                value={field.value}
                onValueChange={field.onChange}
                disabled={editing}
              />
            )}
          />
          <Controller
            name="accountId"
            control={control}
            render={({ field }) => (
              <Select label="Entra a la cuenta" options={accountOptions} value={field.value} onValueChange={field.onChange} disabled={system} error={errors.accountId?.message} />
            )}
          />
        </div>
        <Controller
          name="requiresReference"
          control={control}
          render={({ field }) => (
            <Switch label="Pedir número de referencia" description="Número de aprobación del datáfono o de la transferencia, para conciliar." checked={field.value} onCheckedChange={field.onChange} />
          )}
        />
        {editing && method.kind !== 'cash' && (
          <Controller name="isActive" control={control} render={({ field }) => <Switch label="Activo" checked={field.value} onCheckedChange={field.onChange} />} />
        )}
      </form>
    </Modal>
  )
}

export function PaymentMethodsPage() {
  const query = usePaymentMethods()
  const accounts = useAccounts()
  const { can } = useAuth()
  const canManage = can({ permission: 'settings.manage' })
  const [modal, setModal] = useState({ open: false, method: null })

  const columns = useMemo(
    () => [
      {
        accessorKey: 'name',
        header: 'Medio de pago',
        cell: ({ row }) => {
          const Icon = KIND_ICON[row.original.kind]
          return (
            <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span className={styles.note} style={{ width: 32, height: 32, borderRadius: 9 }}>
                <Icon size={16} />
              </span>
              <span className={styles.cellMain}>
                <strong>{row.original.name}</strong>
                <small>{PAYMENT_KINDS[row.original.kind]}</small>
              </span>
            </span>
          )
        },
      },
      { id: 'account', accessorFn: (m) => m.account?.name ?? '', header: 'Entra a' },
      { accessorKey: 'requiresReference', header: 'Referencia', cell: ({ getValue }) => (getValue() ? 'Sí' : 'No') },
      {
        accessorKey: 'isActive',
        header: 'Estado',
        cell: ({ row }) => (
          <span style={{ display: 'flex', gap: 6 }}>
            {row.original.isActive ? <Badge tone="success" dot size="sm">Activo</Badge> : <Badge size="sm">Inactivo</Badge>}
            {row.original.isSystem && (
              <Tooltip content="Lo usa el sistema: no cambia de tipo ni de cuenta">
                <span>
                  <Badge size="sm" icon={<Lock />}>Sistema</Badge>
                </span>
              </Tooltip>
            )}
          </span>
        ),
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
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${row.original.name}`} onClick={() => setModal({ open: true, method: row.original })}>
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
      title="Medios de pago"
      description="Cómo te pagan tus clientes y a qué cuenta interna entra cada peso."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setModal({ open: true, method: null })} disabled={!accounts.data}>
            Nuevo medio
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data && <DataTable columns={columns} data={query.data} getRowId={(r) => r.uuid} searchable={false} aria-label="Medios de pago" />}
      {accounts.data && <MethodModal {...modal} accounts={accounts.data} onOpenChange={(open) => setModal((m) => ({ ...m, open }))} />}
    </SettingsSection>
  )
}
