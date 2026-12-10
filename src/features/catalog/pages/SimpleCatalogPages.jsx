import { useId, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'motion/react'
import { Award, Check, Pencil, Plus, Ruler, Star, Tags } from 'lucide-react'
import { Badge, Button, DataTable, EmptyState, Input, Modal, Switch, Tooltip } from '../../../design-system'
import { EASE, fadeUp, staggerContainer } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { LoadState } from '../../settings/components/LoadState'
import { keys, useBrands, usePriceLists, useSaveSimple, useUnits } from '../api/catalog.api'
import styles from './catalog.module.css'

const code = z.string().trim().min(1, 'Obligatorio.').max(20).regex(/^[A-Za-z0-9_-]+$/, 'Solo letras, números, guion o guion bajo.')

/** Formulario genérico en modal para estos catálogos sencillos. */
function ItemModal({ state, onClose, title, icon, schema, defaults, fields, save }) {
  const formId = useId()
  const editing = state?.item
  const { register, control, handleSubmit, setError, formState: { errors } } = useForm({ resolver: zodResolver(schema), values: state ? defaults(editing) : undefined })
  const pending = save.create.isPending || save.update.isPending
  const onSubmit = async (v) => {
    try {
      if (editing) await save.update.mutateAsync({ uuid: editing.uuid, version: editing.version, ...fields.toBody(v, true) })
      else await save.create.mutateAsync(fields.toBody(v, false))
      onClose()
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }
  return (
    <Modal
      open={Boolean(state)}
      onOpenChange={(o) => !o && onClose()}
      title={editing ? `Editar «${editing.name}»` : title}
      icon={icon}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={pending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={pending} iconLeft={editing ? <Check /> : <Plus />}>
            {editing ? 'Guardar' : 'Crear'}
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        {fields.render({ register, control, errors, editing })}
      </form>
    </Modal>
  )
}

const activeSwitch = (control, label, description) => (
  <Controller name="isActive" control={control} render={({ field }) => <Switch label={label} description={description} checked={field.value} onCheckedChange={field.onChange} />} />
)

// ── Marcas ────────────────────────────────────────────────────────────────

export function BrandsPage() {
  const query = useBrands()
  const save = useSaveSimple('/brands', keys.brands, 'Marca')
  const { can } = useAuth()
  const canManage = can({ permission: 'products.manage' })
  const [modal, setModal] = useState(null)
  const list = query.data ?? []
  return (
    <SettingsSection
      title="Marcas"
      description="Fabricantes o marcas de tus productos. Ayudan a buscar y a analizar ventas."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setModal({})}>
            Nueva marca
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data &&
        (list.length === 0 ? (
          <EmptyState icon={<Award />} title="Aún no hay marcas" description="Agrega las marcas que vendes: Faber-Castell, Norma, Philips…" />
        ) : (
          <motion.div className={styles.brandGrid} variants={staggerContainer(0.03)} initial="initial" animate="animate">
            {list.map((b) => (
              <motion.div key={b.uuid} variants={fadeUp} className={cn(styles.brand, !b.isActive && styles['brand--off'])} whileHover={{ y: -3 }}>
                <span className={styles.brand__mono}>{b.name.slice(0, 2).toUpperCase()}</span>
                <span className={styles.brand__text}>
                  <strong>{b.name}</strong>
                  <small>
                    {b.products} {b.products === 1 ? 'producto' : 'productos'}
                    {!b.isActive && ' · inactiva'}
                  </small>
                </span>
                {canManage && (
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${b.name}`} onClick={() => setModal({ item: b })}>
                    <Pencil />
                  </Button>
                )}
              </motion.div>
            ))}
          </motion.div>
        ))}
      <ItemModal
        state={modal}
        onClose={() => setModal(null)}
        title="Nueva marca"
        icon={<Award size={20} />}
        schema={z.object({ name: z.string().trim().min(1, 'Escribe el nombre.').max(80), isActive: z.boolean() })}
        defaults={(b) => ({ name: b?.name ?? '', isActive: b?.isActive ?? true })}
        save={save}
        fields={{
          toBody: (v, editing) => (editing ? { name: v.name, isActive: v.isActive } : { name: v.name }),
          render: ({ register, control, errors, editing }) => (
            <>
              <Input label="Nombre" required placeholder="Faber-Castell" error={errors.name?.message} {...register('name')} />
              {editing && activeSwitch(control, 'Marca activa', 'Una marca inactiva no aparece al crear productos.')}
            </>
          ),
        }}
      />
    </SettingsSection>
  )
}

// ── Unidades ──────────────────────────────────────────────────────────────

export function UnitsPage() {
  const query = useUnits()
  const save = useSaveSimple('/units', keys.units, 'Unidad')
  const { can } = useAuth()
  const canManage = can({ permission: 'products.manage' })
  const [modal, setModal] = useState(null)
  const columns = useMemo(
    () => [
      { accessorKey: 'code', header: 'Código', cell: ({ getValue }) => <span className={styles.code}>{getValue()}</span> },
      { accessorKey: 'name', header: 'Unidad', cell: ({ getValue }) => <strong>{getValue()}</strong> },
      {
        accessorKey: 'allowsDecimals',
        header: 'Fracciones',
        cell: ({ getValue }) => (getValue() ? <Badge size="sm" tone="info">Sí (ej. 1,5)</Badge> : <span className={styles.muted}>Enteras</span>),
      },
      { accessorKey: 'products', header: 'Productos', meta: { align: 'right', numeric: true } },
      { accessorKey: 'isActive', header: 'Estado', cell: ({ getValue }) => (getValue() ? <Badge tone="success" dot size="sm">Activa</Badge> : <Badge size="sm">Inactiva</Badge>) },
      ...(canManage
        ? [
            {
              id: 'actions',
              header: '',
              enableSorting: false,
              meta: { align: 'right' },
              cell: ({ row }) => (
                <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${row.original.name}`} onClick={() => setModal({ item: row.original })}>
                  <Pencil />
                </Button>
              ),
            },
          ]
        : []),
    ],
    [canManage],
  )
  return (
    <SettingsSection
      title="Unidades de medida"
      description="Cómo se venden tus productos. Las presentaciones (caja × 12) se arman con estas unidades."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setModal({})}>
            Nueva unidad
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data && <DataTable columns={columns} data={query.data} getRowId={(u) => u.uuid} searchPlaceholder="Buscar unidad…" aria-label="Unidades" />}
      <ItemModal
        state={modal}
        onClose={() => setModal(null)}
        title="Nueva unidad"
        icon={<Ruler size={20} />}
        schema={z.object({ code, name: z.string().trim().min(1, 'Escribe el nombre.').max(40), allowsDecimals: z.boolean(), isActive: z.boolean() })}
        defaults={(u) => ({ code: u?.code ?? '', name: u?.name ?? '', allowsDecimals: u?.allowsDecimals ?? false, isActive: u?.isActive ?? true })}
        save={save}
        fields={{
          toBody: (v, editing) => (editing ? { name: v.name, allowsDecimals: v.allowsDecimals, isActive: v.isActive } : { code: v.code, name: v.name, allowsDecimals: v.allowsDecimals }),
          render: ({ register, control, errors, editing }) => (
            <>
              <div className={styles.grid2}>
                <Input label="Código" required disabled={Boolean(editing)} placeholder="BLT" error={errors.code?.message} {...register('code')} />
                <Input label="Nombre" required placeholder="Bulto" error={errors.name?.message} {...register('name')} />
              </div>
              <Controller
                name="allowsDecimals"
                control={control}
                render={({ field }) => <Switch label="Se vende fraccionada" description="Por ejemplo 1,5 metros o 0,25 kilos." checked={field.value} onCheckedChange={field.onChange} />}
              />
              {editing && activeSwitch(control, 'Unidad activa', 'Una unidad inactiva no aparece al crear productos.')}
            </>
          ),
        }}
      />
    </SettingsSection>
  )
}

// ── Listas de precios ─────────────────────────────────────────────────────

export function PriceListsPage() {
  const query = usePriceLists()
  const save = useSaveSimple('/price-lists', keys.priceLists, 'Lista')
  const { can } = useAuth()
  const canEdit = can({ permission: 'products.price_edit' })
  const [modal, setModal] = useState(null)
  const list = query.data ?? []
  return (
    <SettingsSection
      title="Listas de precios"
      description="Un mismo producto puede tener precio General, Mayorista u otros. La lista principal es la que usa el punto de venta."
      action={
        canEdit && (
          <Button iconLeft={<Plus />} onClick={() => setModal({})}>
            Nueva lista
          </Button>
        )
      }
    >
      <LoadState query={query} />
      {query.data && (
        <motion.div className={styles.listGrid} variants={staggerContainer(0.05)} initial="initial" animate="animate">
          {list.map((l) => (
            <motion.div key={l.uuid} variants={fadeUp} className={cn(styles.plist, l.isDefault && styles['plist--default'], !l.isActive && styles['plist--off'])} whileHover={{ y: -3 }} transition={{ ease: EASE }}>
              <span className={styles.plist__icon}>{l.isDefault ? <Star size={18} /> : <Tags size={18} />}</span>
              <span className={styles.plist__text}>
                <strong>{l.name}</strong>
                <small>
                  <span className={styles.code}>{l.code}</span> · {l.prices} {l.prices === 1 ? 'precio' : 'precios'}
                </small>
              </span>
              <span className={styles.plist__meta}>
                {l.isDefault && <Badge tone="primary">Principal</Badge>}
                {!l.isActive && <Badge>Inactiva</Badge>}
                {canEdit && (
                  <Tooltip content="Editar">
                    <Button variant="ghost" size="sm" iconOnly aria-label={`Editar ${l.name}`} onClick={() => setModal({ item: l })}>
                      <Pencil />
                    </Button>
                  </Tooltip>
                )}
              </span>
            </motion.div>
          ))}
        </motion.div>
      )}
      <ItemModal
        state={modal}
        onClose={() => setModal(null)}
        title="Nueva lista de precios"
        icon={<Tags size={20} />}
        schema={z.object({ code, name: z.string().trim().min(1, 'Escribe el nombre.').max(60), isDefault: z.boolean(), isActive: z.boolean() })}
        defaults={(l) => ({ code: l?.code ?? '', name: l?.name ?? '', isDefault: l?.isDefault ?? false, isActive: l?.isActive ?? true })}
        save={save}
        fields={{
          toBody: (v, editing) => (editing ? { name: v.name, isDefault: v.isDefault, isActive: v.isActive } : { code: v.code, name: v.name, isDefault: v.isDefault }),
          render: ({ register, control, errors, editing }) => (
            <>
              <div className={styles.grid2}>
                <Input label="Código" required disabled={Boolean(editing)} placeholder="MAYOR" error={errors.code?.message} {...register('code')} />
                <Input label="Nombre" required placeholder="Mayorista" error={errors.name?.message} {...register('name')} />
              </div>
              <Controller
                name="isDefault"
                control={control}
                render={({ field }) => (
                  <Switch label="Lista principal" description="La usa el punto de venta. Solo puede haber una; al marcar esta, la anterior deja de serlo." checked={field.value} onCheckedChange={field.onChange} disabled={editing?.isDefault} />
                )}
              />
              {editing && !editing.isDefault && activeSwitch(control, 'Lista activa', 'Una lista inactiva no se ofrece al vender.')}
            </>
          ),
        }}
      />
    </SettingsSection>
  )
}
