import { useId, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { BadgePercent, Copy, KeyRound, Lock, Plus, Save, Tags, Trash2, Undo2, Users } from 'lucide-react'
import { Button, ConfirmDialog, Input, Modal, Select, Tooltip } from '../../../design-system'
import { DURATION, EASE, fadeUp, staggerContainer } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { Notice, SettingsSection } from '../../settings/components/SettingsSection'
import { LoadState } from '../../settings/components/LoadState'
import { usePermissionCatalog, useRoles, useSaveRole } from '../api/access.api'
import { pct, roleSummary } from '../labels'
import { roleVisual } from '../visuals'
import { RoleIcon } from '../components/Identity'
import { PermissionMatrix } from '../components/PermissionMatrix'
import styles from './access.module.css'

const pctField = z
  .string()
  .trim()
  .regex(/^\d{1,3}([.,]\d{1,4})?$/, 'Porcentaje entre 0 y 100.')
  .refine((v) => Number(v.replace(',', '.')) <= 100, 'Máximo 100 %.')
const toPct = (v) => String(Number(String(v).replace(',', '.')))
const sameSet = (a, b) => a.size === b.size && [...a].every((x) => b.has(x))

/** Tarjeta de rol en la franja superior: ícono, usuarios y cobertura de permisos. */
function RoleCard({ role, total, active, onSelect }) {
  const coverage = Math.round((role.permissions.length / total) * 100)
  return (
    <motion.button
      type="button"
      variants={fadeUp}
      className={cn(styles.roleCard, active && styles['roleCard--active'])}
      aria-pressed={active}
      onClick={onSelect}
      whileHover={{ y: -3 }}
      whileTap={{ scale: 0.98 }}
    >
      {active && <motion.span layoutId="role-card-active" className={styles.roleCard__ring} transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
      <span className={styles.roleCard__top}>
        <RoleIcon code={role.code} size={36} />
        <span className={styles.roleCard__members}>
          <Users size={12} />
          {role.members}
        </span>
      </span>
      <span className={styles.roleCard__name}>
        {role.isSystem && <Lock size={12} />}
        {role.name}
      </span>
      <span className={styles.roleCard__bar} aria-hidden="true">
        <motion.span className={styles.roleCard__fill} initial={{ width: 0 }} animate={{ width: `${coverage}%` }} transition={{ duration: 0.7, ease: EASE }} />
      </span>
      <span className={styles.roleCard__meta}>{role.isSystem ? 'Acceso total' : `${role.permissions.length} permisos · ${coverage} %`}</span>
    </motion.button>
  )
}

/** Editor del rol seleccionado: datos, límites y matriz. Se remonta al cambiar de rol (key). */
function RoleEditor({ role, catalog, total, readOnlyReason, grantable, maxLimits, onDeleted }) {
  const { update, remove } = useSaveRole()
  const readOnly = Boolean(readOnlyReason)
  const original = useMemo(() => new Set(role.permissions), [role.permissions])
  const initialForm = { name: role.name, description: role.description ?? '', disc: toPct(role.maxDiscountPct), price: toPct(role.maxPriceOverridePct) }
  const [perms, setPerms] = useState(original)
  const [form, setForm] = useState(initialForm)
  const [errors, setErrors] = useState({})
  const [deleting, setDeleting] = useState(false)
  const { tone } = roleVisual(role.code)

  const dirty =
    !sameSet(perms, original) ||
    form.name !== role.name ||
    form.description !== (role.description ?? '') ||
    Number(form.disc.replace(',', '.')) !== Number(role.maxDiscountPct) ||
    Number(form.price.replace(',', '.')) !== Number(role.maxPriceOverridePct)

  const discard = () => {
    setPerms(original)
    setForm(initialForm)
    setErrors({})
  }

  const save = async () => {
    const next = {}
    if (!form.name.trim()) next.name = 'Escribe un nombre.'
    for (const [k, limit] of [
      ['disc', 'maxDiscountPct'],
      ['price', 'maxPriceOverridePct'],
    ]) {
      const r = pctField.safeParse(form[k])
      if (!r.success) next[k] = r.error.issues[0].message
      else if (Number(form[k].replace(',', '.')) > Number(maxLimits[limit])) next[k] = `Tu límite es ${pct(maxLimits[limit])}.`
    }
    setErrors(next)
    if (Object.keys(next).length) return
    try {
      await update.mutateAsync({
        uuid: role.uuid,
        version: role.version,
        name: form.name.trim(),
        description: form.description.trim() || null,
        permissions: [...perms],
        maxDiscountPct: toPct(form.disc),
        maxPriceOverridePct: toPct(form.price),
      })
    } catch (err) {
      const map = { maxDiscountPct: 'disc', maxPriceOverridePct: 'price' }
      applyServerErrors(err, (field, e) => setErrors((x) => ({ ...x, [map[field] ?? field]: e.message })))
    }
  }

  const chips = [
    { icon: Users, label: role.members === 1 ? '1 usuario' : `${role.members} usuarios` },
    { icon: KeyRound, label: `${perms.size} de ${total} permisos` },
    { icon: BadgePercent, label: role.isSystem ? 'Sin límites' : `Descuento hasta ${pct(form.disc || 0)}` },
  ]

  return (
    <motion.div className={styles.editor} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}>
      <header className={cn(styles.hero, styles[`hero--${tone}`])}>
        <span className={styles.hero__pattern} aria-hidden="true" />
        <RoleIcon code={role.code} size={56} />
        <div className={styles.hero__text}>
          <h3>{role.name}</h3>
          <p>{role.description || roleSummary(role)}</p>
          <div className={styles.hero__chips}>
            {chips.map((c) => (
              <span key={c.label} className={styles.hero__chip}>
                <c.icon size={13} />
                {c.label}
              </span>
            ))}
          </div>
        </div>
        {!readOnly && !role.isSystem && (
          <Tooltip content={role.members > 0 ? 'Tiene usuarios asignados: cámbiales el rol antes de eliminarlo' : null}>
            <span className={styles.hero__action}>
              <Button variant="secondary" size="sm" iconLeft={<Trash2 />} disabled={role.members > 0} onClick={() => setDeleting(true)}>
                Eliminar
              </Button>
            </span>
          </Tooltip>
        )}
      </header>

      <div className={styles.editor__body}>
        {readOnlyReason && <Notice icon={<Lock size={16} />}>{readOnlyReason}</Notice>}

        {!role.isSystem && (
          <section className={styles.block}>
            <h4 className={styles.block__title}>
              <Tags size={16} /> Datos y límites
            </h4>
            <div className={styles.editor__fields}>
              <Input label="Nombre" value={form.name} disabled={readOnly} error={errors.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} />
              <Input label="Descripción" value={form.description} disabled={readOnly} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} />
              <Input
                label="Descuento máximo"
                inputMode="decimal"
                trailing={<span className={styles.suffix}>%</span>}
                value={form.disc}
                disabled={readOnly}
                error={errors.disc}
                hint="Por encima, el POS pedirá autorización de un supervisor."
                onChange={(e) => setForm((f) => ({ ...f, disc: e.target.value }))}
              />
              <Input
                label="Cambio de precio máximo"
                inputMode="decimal"
                trailing={<span className={styles.suffix}>%</span>}
                value={form.price}
                disabled={readOnly}
                error={errors.price}
                hint="Cuánto puede variar el precio de venta sin autorización."
                onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
              />
            </div>
          </section>
        )}

        <section className={styles.block}>
          <h4 className={styles.block__title}>
            <KeyRound size={16} /> Permisos
            <span className={cn(styles.block__count, 'nx-num')}>
              {perms.size}/{total}
            </span>
          </h4>
          <PermissionMatrix catalog={catalog} value={perms} onChange={setPerms} readOnly={readOnly} grantable={grantable} />
        </section>
      </div>

      <AnimatePresence>
        {dirty && !readOnly && (
          <motion.div
            className={styles.savebar}
            role="region"
            aria-label="Cambios sin guardar"
            initial={{ y: 40, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 420, damping: 32 } }}
            exit={{ y: 40, opacity: 0, transition: { duration: DURATION.fast } }}
          >
            <span className={styles.savebar__dot} aria-hidden="true" />
            <span className={styles.savebar__text}>
              <strong>Cambios sin guardar</strong>
              <small>Quienes tengan este rol los verán al instante.</small>
            </span>
            <div className={styles.savebar__actions}>
              <Button variant="ghost" size="sm" iconLeft={<Undo2 />} onClick={discard} disabled={update.isPending} className={styles.savebar__ghost}>
                Descartar
              </Button>
              <Button size="sm" iconLeft={<Save />} onClick={save} loading={update.isPending}>
                Guardar rol
              </Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={`¿Eliminar el rol «${role.name}»?`}
        description="Esta acción no se puede deshacer. Queda registrada en la auditoría."
        confirmLabel="Eliminar rol"
        loading={remove.isPending}
        onConfirm={async () => {
          await remove.mutateAsync({ uuid: role.uuid })
          setDeleting(false)
          onDeleted()
        }}
      />
    </motion.div>
  )
}

const newRoleSchema = z.object({
  name: z.string().trim().min(1, 'Escribe un nombre.').max(100, 'Máximo 100 caracteres.'),
  description: z.string().trim().max(255).optional(),
  copyFrom: z.string(),
})

function NewRoleModal({ open, onOpenChange, roles, grantable, maxLimits, onCreated }) {
  const formId = useId()
  const { create } = useSaveRole()
  const { register, handleSubmit, control, setError, reset, formState: { errors } } = useForm({
    resolver: zodResolver(newRoleSchema),
    defaultValues: { name: '', description: '', copyFrom: 'none' },
  })
  const options = [{ value: 'none', label: 'Empezar sin permisos' }, ...roles.map((r) => ({ value: r.uuid, label: r.name, description: roleSummary(r) }))]

  const onSubmit = async (v) => {
    const base = roles.find((r) => r.uuid === v.copyFrom)
    // Al copiar se toma solo lo que el actor puede otorgar, y límites que no superen los suyos.
    const cap = (val, max) => String(Math.min(Number(val), Number(max)))
    try {
      const role = await create.mutateAsync({
        name: v.name,
        description: v.description || null,
        permissions: base ? base.permissions.filter(grantable) : [],
        maxDiscountPct: base ? cap(base.maxDiscountPct, maxLimits.maxDiscountPct) : '0',
        maxPriceOverridePct: base ? cap(base.maxPriceOverridePct, maxLimits.maxPriceOverridePct) : '0',
      })
      reset()
      onOpenChange(false)
      onCreated(role)
    } catch (err) {
      applyServerErrors(err, setError)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title="Nuevo rol"
      description="Crea un rol a la medida de tu negocio. Puedes partir de uno existente."
      icon={<Copy size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={create.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={create.isPending} iconLeft={<Plus />}>
            Crear rol
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        <Input label="Nombre" required placeholder="Bodeguero" error={errors.name?.message} {...register('name')} />
        <Input label="Descripción" placeholder="Recibe mercancía y hace conteos" error={errors.description?.message} {...register('description')} />
        <Controller name="copyFrom" control={control} render={({ field }) => <Select label="Copiar permisos de" options={options} value={field.value} onValueChange={field.onChange} />} />
      </form>
    </Modal>
  )
}

export function RolesPage() {
  const roles = useRoles()
  const catalog = usePermissionCatalog()
  const { can, session, company, limits } = useAuth()
  const canManage = can({ permission: 'roles.manage' })
  const [selectedUuid, setSelectedUuid] = useState(null)
  const [creating, setCreating] = useState(false)

  const own = useMemo(() => new Set(session?.permissions ?? []), [session])
  const grantable = (code) => own.has(code)
  const maxLimits = limits ?? { maxDiscountPct: '0', maxPriceOverridePct: '0' }
  const list = roles.data ?? []
  const selected = list.find((r) => r.uuid === selectedUuid) ?? list[0]
  const total = catalog.data?.reduce((n, g) => n + g.permissions.length, 0) ?? 1

  const readOnlyReason = (role) => {
    if (role.isSystem) return 'El Administrador general siempre tiene todos los permisos y no tiene límites. No se puede modificar.'
    if (!canManage) return 'Puedes ver los roles, pero no modificarlos.'
    if (company?.role === role.code) return 'Es tu propio rol: pídele a otro administrador que lo modifique.'
    const exceeds =
      role.permissions.some((p) => !own.has(p)) ||
      Number(role.maxDiscountPct) > Number(maxLimits.maxDiscountPct) ||
      Number(role.maxPriceOverridePct) > Number(maxLimits.maxPriceOverridePct)
    if (exceeds) return 'Este rol tiene permisos o límites mayores a los tuyos: no puedes modificarlo.'
    return null
  }

  return (
    <SettingsSection
      title="Roles y permisos"
      description="Un rol agrupa lo que una persona puede hacer. Los cambios se aplican de inmediato a quienes lo tienen."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setCreating(true)} disabled={!roles.data}>
            Nuevo rol
          </Button>
        )
      }
    >
      <LoadState query={roles.isLoading || roles.isError ? roles : catalog} rows={4} />
      {roles.data && catalog.data && selected && (
        <>
          <motion.nav className={styles.roleStrip} aria-label="Roles" variants={staggerContainer(0.04)} initial="initial" animate="animate">
            {list.map((r) => (
              <RoleCard key={r.uuid} role={r} total={total} active={r.uuid === selected.uuid} onSelect={() => setSelectedUuid(r.uuid)} />
            ))}
          </motion.nav>
          <RoleEditor
            key={`${selected.uuid}-${selected.version}`}
            role={selected}
            catalog={catalog.data}
            total={total}
            readOnlyReason={readOnlyReason(selected)}
            grantable={grantable}
            maxLimits={maxLimits}
            onDeleted={() => setSelectedUuid(null)}
          />
        </>
      )}
      {roles.data && (
        <NewRoleModal open={creating} onOpenChange={setCreating} roles={list} grantable={grantable} maxLimits={maxLimits} onCreated={(r) => setSelectedUuid(r.uuid)} />
      )}
    </SettingsSection>
  )
}
