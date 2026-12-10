import { useId, useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, Hand, Monitor, Pencil, Plus, Zap } from 'lucide-react'
import { Badge, Button, DataTable, EmptyState, Input, Modal, MoneyInput, Select, Switch, Tooltip } from '../../../design-system'
import { applyServerErrors } from '../../../lib/mutations'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { hour12 } from '../../cash/labels'
import { useAuth } from '../../auth/AuthContext'
import { useBranches, useCompany, useRegisters, useSaveRegister } from '../api/settings.api'
import { SettingsSection } from '../components/SettingsSection'
import { LoadState } from '../components/LoadState'
import styles from './settings.module.css'

const schema = z.object({
  branchId: z.string().min(1, 'Selecciona la sucursal.'),
  code: z.string().trim().min(1, 'El código es obligatorio.').max(10).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, guion o guion bajo.'),
  name: z.string().trim().min(1, 'El nombre es obligatorio.').max(80),
  isActive: z.boolean(),
  defaultFloat: z.string().refine((v) => v !== '' && !Number.isNaN(Number(v)), 'Escribe la base con la que arranca la caja.'),
  openMode: z.enum(['manual', 'auto']),
  opensAt: z.string(),
  closesAt: z.string(),
  allowReopen: z.boolean(),
}).superRefine((v, ctx) => {
  if (v.openMode !== 'auto') return
  if (!v.opensAt) ctx.addIssue({ code: 'custom', path: ['opensAt'], message: 'Escribe la hora de apertura.' })
  if (!v.closesAt) ctx.addIssue({ code: 'custom', path: ['closesAt'], message: 'Escribe la hora de cierre.' })
  if (v.opensAt && v.closesAt && v.opensAt >= v.closesAt) ctx.addIssue({ code: 'custom', path: ['closesAt'], message: 'El cierre debe ser después de la apertura.' })
})

const MODES = [
  { value: 'manual', icon: Hand, title: 'Manual', text: 'El cajero abre el turno contando la base y lo cierra con arqueo cuando termina.' },
  { value: 'auto', icon: Zap, title: 'Automática', text: 'Abre sola con la base fija al entrar al punto de venta, en el horario que definas.' },
]


function RegisterModal({ register: reg, open, onOpenChange, branches }) {
  const formId = useId()
  const { create, update } = useSaveRegister()
  const editing = Boolean(reg)
  const { register, handleSubmit, control, setError, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    values: {
      branchId: reg?.branch?.uuid ?? branches[0]?.uuid ?? '',
      code: reg?.code ?? '',
      name: reg?.name ?? '',
      isActive: reg?.isActive ?? true,
      defaultFloat: reg ? String(Number(reg.defaultFloat ?? 0)) : '',
      openMode: reg?.openMode ?? 'manual',
      opensAt: reg?.opensAt ?? '07:00',
      closesAt: reg?.closesAt ?? '21:00',
      allowReopen: reg?.allowReopen ?? false,
    },
  })
  const mode = useWatch({ control, name: 'openMode' })
  const pending = create.isPending || update.isPending

  const onSubmit = async (v) => {
    try {
      const schedule = v.openMode === 'auto' ? { openMode: 'auto', opensAt: v.opensAt, closesAt: v.closesAt, allowReopen: v.allowReopen } : { openMode: 'manual' }
      if (editing) await update.mutateAsync({ uuid: reg.uuid, version: reg.version, code: v.code, name: v.name, isActive: v.isActive, defaultFloat: v.defaultFloat || '0', ...schedule })
      else await create.mutateAsync({ branchId: v.branchId, code: v.code, name: v.name, defaultFloat: v.defaultFloat || '0', ...schedule })
      onOpenChange(false)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={editing ? `Editar ${reg.name}` : 'Nueva caja'}
      description="Una caja física es el puesto donde se abre y cierra el turno de un cajero."
      icon={<Monitor size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending}>
            {editing ? 'Guardar' : 'Crear caja'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Controller
          name="branchId"
          control={control}
          render={({ field }) => (
            <Select
              label="Sucursal"
              required
              options={branches.map((b) => ({ value: b.uuid, label: b.name, description: b.code }))}
              value={field.value}
              onValueChange={field.onChange}
              disabled={editing}
              error={errors.branchId?.message}
              hint={editing ? 'Una caja no cambia de sucursal.' : undefined}
            />
          )}
        />
        <div className={styles.grid2}>
          <Input label="Código" required placeholder="C1" error={errors.code?.message} {...register('code')} />
          <Input label="Nombre" required placeholder="Caja principal" error={errors.name?.message} {...register('name')} />
          <Controller
            name="defaultFloat"
            control={control}
            render={({ field }) => (
              <MoneyInput
                label="Base de apertura"
                required
                placeholder="500.000"
                error={errors.defaultFloat?.message}
                hint={mode === 'auto' ? 'La caja arranca siempre con esta base.' : 'Se sugiere al abrir; el cajero la cuenta.'}
                value={field.value}
                onValueChange={field.onChange}
              />
            )}
          />
        </div>
        <Controller
          name="openMode"
          control={control}
          render={({ field }) => (
            <div className={styles.modes} role="radiogroup" aria-label="¿Cómo abre la caja?">
              <span className={styles.modes__label}>¿Cómo abre la caja?</span>
              <div className={styles.modes__grid}>
                {MODES.map((m) => {
                  const on = field.value === m.value
                  const Icon = m.icon
                  return (
                    <button key={m.value} type="button" role="radio" aria-checked={on} className={cn(styles.mode, on && styles['mode--on'])} onClick={() => field.onChange(m.value)}>
                      {on && <motion.span layoutId={`reg-mode-${formId}`} className={styles.mode__glow} transition={{ type: 'spring', stiffness: 380, damping: 32 }} />}
                      <span className={styles.mode__icon}>
                        <Icon size={18} />
                      </span>
                      <strong>{m.title}</strong>
                      <small>{m.text}</small>
                    </button>
                  )
                })}
              </div>
            </div>
          )}
        />
        <AnimatePresence initial={false}>
          {mode === 'auto' && (
            <motion.div
              key="schedule"
              className={styles.schedule}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.24, ease: [0.2, 0.8, 0.2, 1] }}
            >
              <div className={styles.schedule__inner}>
                <span className={styles.schedule__title}>
                  <Clock size={15} /> Horario de la caja
                </span>
                <div className={styles.grid2}>
                  <Input label="Abre a las" type="time" required error={errors.opensAt?.message} {...register('opensAt')} />
                  <Input label="Cierra a las" type="time" required error={errors.closesAt?.message} {...register('closesAt')} />
                </div>
                <p className={styles.schedule__note}>
                  A la hora de cierre la caja deja de vender y pide el arqueo: nunca se cierra sin contar la plata.
                </p>
                <Controller
                  name="allowReopen"
                  control={control}
                  render={({ field }) => (
                    <Switch label="Permitir reabrir después del cierre" description="Si llega un cliente tarde, el cajero reabre la caja con la base y sigue vendiendo." checked={field.value} onCheckedChange={field.onChange} />
                  )}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        {editing && (
          <Controller
            name="isActive"
            control={control}
            render={({ field }) => <Switch label="Caja activa" description="Una caja inactiva no se puede abrir." checked={field.value} onCheckedChange={field.onChange} />}
          />
        )}
      </form>
    </Modal>
  )
}

export function RegistersPage() {
  const query = useRegisters()
  const branches = useBranches()
  const company = useCompany()
  const { can } = useAuth()
  const canManage = can({ permission: 'registers.manage' })
  const [branchFilter, setBranchFilter] = useState('all')
  const [modal, setModal] = useState({ open: false, register: null })
  const activeBranches = (branches.data ?? []).filter((b) => b.isActive)
  const sub = company.data?.subscription
  const atLimit = sub?.limits && sub.usage.registers >= sub.limits.registers

  const data = useMemo(
    () => (query.data ?? []).filter((r) => branchFilter === 'all' || r.branch?.uuid === branchFilter),
    [query.data, branchFilter],
  )

  const columns = useMemo(
    () => [
      { accessorKey: 'code', header: 'Código', cell: ({ getValue }) => <span className={styles.code}>{getValue()}</span> },
      { accessorKey: 'name', header: 'Caja', cell: ({ getValue }) => <strong>{getValue()}</strong> },
      { id: 'branch', accessorFn: (r) => r.branch?.name ?? '', header: 'Sucursal' },
      { accessorKey: 'defaultFloat', header: 'Base', meta: { align: 'right' }, cell: ({ getValue }) => <span className="nx-num">{formatMoney(getValue())}</span> },
      {
        id: 'mode',
        accessorFn: (r) => r.openMode,
        header: 'Apertura',
        cell: ({ row: { original: r } }) =>
          r.openMode === 'auto' ? (
            <span className={styles.modeCell}>
              <Badge tone="info" size="sm">
                <Zap size={12} /> Automática
              </Badge>
              <small>
                {hour12(r.opensAt)} – {hour12(r.closesAt)}
                {r.allowReopen ? ' · reabre' : ''}
              </small>
            </span>
          ) : (
            <Badge size="sm">Manual</Badge>
          ),
      },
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
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${row.original.name}`} onClick={() => setModal({ open: true, register: row.original })}>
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
      title="Cajas"
      description={sub?.limits ? `Usas ${sub.usage.registers} de ${sub.limits.registers} cajas activas de tu plan.` : 'Cajas físicas por sucursal.'}
      action={
        canManage && (
          <Tooltip content={atLimit ? 'Alcanzaste el límite de cajas de tu plan' : !activeBranches.length ? 'Primero crea una sucursal activa' : null}>
            <span>
              <Button iconLeft={<Plus />} onClick={() => setModal({ open: true, register: null })} disabled={atLimit || !activeBranches.length}>
                Nueva caja
              </Button>
            </span>
          </Tooltip>
        )
      }
    >
      <LoadState query={query} />
      {query.data && (
        <>
          <div className={styles.toolbar}>
            <Select
              aria-label="Filtrar por sucursal"
              size="sm"
              options={[{ value: 'all', label: 'Todas las sucursales' }, ...(branches.data ?? []).map((b) => ({ value: b.uuid, label: b.name }))]}
              value={branchFilter}
              onValueChange={setBranchFilter}
            />
          </div>
          {query.data.length === 0 ? (
            <EmptyState
              icon={<Monitor />}
              title="Aún no hay cajas"
              description="Crea al menos una caja por sucursal para poder abrir turnos y vender."
              action={
                canManage && (
                  <Button iconLeft={<Plus />} onClick={() => setModal({ open: true, register: null })} disabled={!activeBranches.length}>
                    Crear la primera caja
                  </Button>
                )
              }
            />
          ) : (
            <DataTable columns={columns} data={data} getRowId={(r) => r.uuid} searchPlaceholder="Buscar caja…" aria-label="Cajas" />
          )}
        </>
      )}
      <RegisterModal {...modal} branches={activeBranches} onOpenChange={(open) => setModal((m) => ({ ...m, open }))} />
    </SettingsSection>
  )
}
