import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Clock, Eye, Info, KeyRound, Lock, Pencil, ShieldCheck, Store, UserCheck, UserRound, UserX, Users } from 'lucide-react'
import { Badge, Button, Input, StudioDialog, StudioFacts, StudioPreview, StudioSpacer, StudioTiles, Switch } from '../../../design-system'
import { formatDateTime } from '../../../lib/format'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { useSaveUser } from '../api/access.api'
import { canGrantRole, roleSummary } from '../labels'
import { Avatar, RoleIcon, RolePill } from './Identity'
import styles from '../pages/access.module.css'

// Al editar, el usuario no cambia: no se vuelve a validar su formato.
const makeSchema = (editing) =>
  z
    .object({
      username: editing
        ? z.string()
        : z
            .string()
            .trim()
            .toLowerCase()
            .regex(/^[a-z0-9._-]{3,50}$/, 'De 3 a 50 caracteres: letras, números, punto, guion o guion bajo, sin espacios.'),
      fullName: z.string().trim().min(1, 'Escribe el nombre completo.').max(150, 'Máximo 150 caracteres.'),
      email: z.union([z.literal(''), z.string().trim().email('Correo inválido.').max(150)]),
      roleId: z.string().min(1, 'Selecciona un rol.'),
      allBranches: z.boolean(),
      branchIds: z.array(z.string()),
      active: z.boolean(),
    })
    .refine((v) => v.allBranches || v.branchIds.length > 0, { path: ['branchIds'], message: 'Asigna al menos una sucursal.' })

/** Rol elegido con tarjetas: ícono, nombre y resumen; los que exceden al actor aparecen bloqueados. */
function RolePicker({ roles, value, onChange, disabled, session, currentUuid, error }) {
  return (
    <div className={styles.pickerGroup}>
      <span className={styles.pickerLabel} id="role-picker-label">
        Rol <span aria-hidden="true">*</span>
      </span>
      <div className={styles.rolePicker} role="radiogroup" aria-labelledby="role-picker-label">
        {roles.map((r) => {
          const grantable = canGrantRole(session, r) || r.uuid === currentUuid
          const selected = value === r.uuid
          return (
            <motion.button
              key={r.uuid}
              type="button"
              role="radio"
              aria-checked={selected}
              aria-label={r.name}
              disabled={disabled || !grantable}
              className={cn(styles.roleOption, selected && styles['roleOption--on'], !grantable && styles['roleOption--locked'])}
              onClick={() => onChange(r.uuid)}
              whileHover={disabled || !grantable ? undefined : { y: -2 }}
              whileTap={disabled || !grantable ? undefined : { scale: 0.98 }}
            >
              <RoleIcon code={r.code} size={34} />
              <span className={styles.roleOption__text}>
                <strong>{r.name}</strong>
                <small>{grantable ? roleSummary(r) : 'Tiene permisos que tú no tienes'}</small>
              </span>
              <span className={styles.roleOption__check} aria-hidden="true">
                <AnimatePresence>
                  {selected && (
                    <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 24 }}>
                      {grantable ? <Check size={13} strokeWidth={3} /> : null}
                    </motion.span>
                  )}
                </AnimatePresence>
                {!grantable && <Lock size={12} />}
              </span>
            </motion.button>
          )
        })}
      </div>
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

/** Sucursales como chips que se encienden. */
function BranchPicker({ branches, value, onChange, disabled, error }) {
  return (
    <div className={styles.pickerGroup}>
      <div className={styles.branchChips} role="group" aria-label="Sucursales asignadas">
        {branches.map((b) => {
          const on = value.includes(b.uuid)
          return (
            <motion.button
              key={b.uuid}
              type="button"
              role="checkbox"
              aria-checked={on}
              aria-label={b.name}
              disabled={disabled}
              className={cn(styles.branchChip, on && styles['branchChip--on'])}
              onClick={() => onChange(on ? value.filter((x) => x !== b.uuid) : [...value, b.uuid])}
              whileTap={disabled ? undefined : { scale: 0.95 }}
            >
              <span className={styles.branchChip__box}>
                <AnimatePresence>
                  {on && (
                    <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 22 }}>
                      <Check size={12} strokeWidth={3} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
              <span>
                <strong>{b.name}</strong>
                <small>{b.code}</small>
              </span>
            </motion.button>
          )
        })}
      </div>
      {error && (
        <p className={styles.fieldError} role="alert">
          {error}
        </p>
      )}
    </div>
  )
}

const STEPS = [
  { key: 'persona', label: 'Persona', hint: 'Usuario y nombre', icon: Users, title: 'Datos de la persona', fields: ['username', 'fullName', 'email'] },
  { key: 'rol', label: 'Rol', hint: 'Qué puede hacer', icon: ShieldCheck, title: 'Rol', fields: ['roleId'] },
  { key: 'sucursales', label: 'Sucursales', hint: 'Dónde trabaja', icon: Store, title: 'Sucursales y estado', fields: ['allBranches', 'branchIds', 'active'] },
]

/** Alta y edición de un usuario de la empresa en ventana central (por pasos al crear). */
export function UserStudio({ open, onOpenChange, user, roles, onCreated, mode = 'edit', onToggleStatus }) {
  const { session, branches, can } = useAuth()
  const canManage = can({ permission: 'users.manage' })
  const { create, update } = useSaveUser()
  const editing = Boolean(user)
  const self = Boolean(user?.isSelf)
  const shared = Boolean(user?.sharedProfile) && !self
  const actorAllBranches = Boolean(session?.allBranches)
  const [step, setStep] = useState('persona')
  // Clic en la tarjeta: primero la ficha (modo ver); «Editar» pasa al formulario
  const [viewing, setViewing] = useState(Boolean(user) && mode === 'view')
  const [dir, setDir] = useState(1)

  const { register, handleSubmit, control, setError, trigger, formState: { errors } } = useForm({
    resolver: zodResolver(makeSchema(editing)),
    values: {
      username: user?.username ?? '',
      fullName: user?.fullName ?? '',
      email: user?.email ?? '',
      roleId: user?.role.uuid ?? '',
      allBranches: user?.allBranches ?? false,
      branchIds: user?.branches.map((b) => b.uuid) ?? (branches.length === 1 ? [branches[0].uuid] : []),
      active: (user?.status ?? 'active') === 'active',
    },
  })
  const [allBranches, fullName, username, roleId, branchIds] = useWatch({ control, name: ['allBranches', 'fullName', 'username', 'roleId', 'branchIds'] })
  const pending = create.isPending || update.isPending
  const previewRole = roles?.find((r) => r.uuid === roleId)
  const index = STEPS.findIndex((x) => x.key === step)
  const meta = STEPS[index]
  const last = index === STEPS.length - 1

  // Al cerrar, la próxima apertura empieza en el primer paso
  const close = (o) => {
    if (!o) {
      setStep('persona')
      setDir(1)
    }
    onOpenChange(o)
  }

  const stepOf = (field) => STEPS.find((x) => x.fields.includes(field))?.key
  const onSubmit = async (v) => {
    const access = v.allBranches ? { allBranches: true } : { allBranches: false, branchIds: v.branchIds }
    try {
      if (!editing) {
        const res = await create.mutateAsync({ username: v.username, fullName: v.fullName, email: v.email || null, roleId: v.roleId, ...access })
        close(false)
        onCreated(res)
        return
      }
      const body = { uuid: user.uuid, version: user.version }
      if (!shared) Object.assign(body, { fullName: v.fullName, email: v.email || null })
      if (!self) Object.assign(body, { roleId: v.roleId, status: v.active ? 'active' : 'inactive', ...access })
      await update.mutateAsync(body)
      close(false)
    } catch (err) {
      applyServerErrors(err, (field, msg) => {
        setError(field, msg)
        const k = stepOf(field)
        if (k) setStep(k)
      })
    }
  }
  const submit = handleSubmit(onSubmit, (errs) => {
    const k = STEPS.find((x) => x.fields.some((f) => errs[f]))?.key
    if (k) setStep(k)
  })
  const go = async (to) => {
    const target = STEPS.findIndex((x) => x.key === to)
    if (target < 0 || target === index) return
    if (!editing && target > index && !(await trigger(meta.fields))) return
    setDir(target > index ? 1 : -1)
    setStep(to)
  }

  const chosen = allBranches ? [] : branches.filter((b) => branchIds?.includes(b.uuid))
  const preview = (
    <StudioPreview
      media={<Avatar name={fullName || '?'} seed={username || fullName} size={72} />}
      title={fullName}
      placeholder="Nombre de la persona"
      subtitle={`@${username || 'usuario'}`}
      highlight={previewRole ? { label: 'Rol', value: previewRole.name, badge: previewRole.isSystem ? 'Acceso total' : `${previewRole.permissions?.length ?? 0} permisos`, tone: 'info' } : { label: 'Rol', value: 'Sin elegir' }}
      chips={allBranches ? [{ key: 'all', accent: true, icon: <Store size={12} />, label: 'Todas las sucursales' }] : chosen.map((b) => ({ key: b.uuid, icon: <Store size={12} />, label: b.name }))}
    />
  )

  const content = {
    persona: (
      <div className={styles.form}>
        {shared && <Notice icon={<Info size={16} />}>También trabaja en otra empresa: solo esa persona puede cambiar su nombre, correo, contraseña o PIN.</Notice>}
        <div className={styles.grid2}>
          <Input
            label="Usuario"
            required
            disabled={editing}
            autoComplete="off"
            autoFocus={!editing}
            placeholder="ana.caja"
            hint={editing ? 'El usuario no se puede cambiar.' : 'Con él ingresará. Sin espacios ni tildes.'}
            error={errors.username?.message}
            {...register('username')}
          />
          <Input label="Nombre completo" required disabled={shared} placeholder="Ana María Rojas" error={errors.fullName?.message} {...register('fullName')} />
        </div>
        <Input label="Correo" type="email" disabled={shared} placeholder="ana@correo.com" hint="Opcional. Le permite recuperar su contraseña por correo." error={errors.email?.message} {...register('email')} />
        {!editing && <Notice icon={<Info size={16} />}>Recibirá una contraseña temporal que deberá cambiar al ingresar.</Notice>}
      </div>
    ),
    rol: (
      <div className={styles.form}>
        {self && <Notice icon={<Lock size={16} />}>No puedes cambiar tu propio rol, sucursales ni estado. Pídeselo a otro administrador.</Notice>}
        <Controller
          name="roleId"
          control={control}
          render={({ field }) => <RolePicker roles={roles ?? []} value={field.value} onChange={field.onChange} disabled={self} session={session} currentUuid={user?.role.uuid} error={errors.roleId?.message} />}
        />
      </div>
    ),
    sucursales: (
      <div className={styles.form}>
        {self && <Notice icon={<Lock size={16} />}>No puedes cambiar tu propio rol, sucursales ni estado. Pídeselo a otro administrador.</Notice>}
        <Controller
          name="allBranches"
          control={control}
          render={({ field }) => (
            <Switch
              label="Todas las sucursales"
              description={actorAllBranches ? 'Incluye las sucursales que se creen en el futuro.' : 'Solo quien tiene acceso a todas las sucursales puede otorgarlo.'}
              checked={field.value}
              onCheckedChange={field.onChange}
              disabled={self || !actorAllBranches}
            />
          )}
        />
        <AnimatePresence initial={false}>
          {!allBranches && (
            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.22, ease: EASE }} style={{ overflow: 'hidden' }}>
              <Controller
                name="branchIds"
                control={control}
                render={({ field }) => <BranchPicker branches={branches} value={field.value} onChange={field.onChange} disabled={self} error={errors.branchIds?.message} />}
              />
            </motion.div>
          )}
        </AnimatePresence>
        {editing && !self && (
          <Controller
            name="active"
            control={control}
            render={({ field }) => <Switch label="Usuario activo" description="Al inactivarlo se cierran sus sesiones en esta empresa de inmediato. Su historial se conserva." checked={field.value} onCheckedChange={field.onChange} />}
          />
        )}
      </div>
    ),
  }
  const descriptions = {
    persona: editing ? 'Los cambios quedan en la auditoría.' : 'Con el usuario ingresará al sistema.',
    rol: 'El rol define qué puede ver y hacer. Los que superan tus permisos aparecen bloqueados.',
    sucursales: 'Si cambias el rol o las sucursales, su sesión se actualiza al instante.',
  }

  if (editing && viewing) {
    const off = user.status !== 'active'
    return (
      <StudioDialog
        open={open}
        onOpenChange={close}
        kicker="Ficha del usuario"
        kickerIcon={<Eye size={16} />}
        preview={preview}
        step="ver"
        direction={dir}
        eyebrow={`@${user.username}`}
        title={user.fullName}
        description={user.role.name}
        footer={
          <>
            {canManage && !self && (
              <Button variant="secondary" iconLeft={off ? <UserCheck /> : <UserX />} onClick={() => { close(false); onToggleStatus?.(user) }}>
                {off ? 'Activar' : 'Inhabilitar'}
              </Button>
            )}
            <StudioSpacer />
            {canManage ? (
              <Button iconLeft={<Pencil />} onClick={() => { setDir(1); setViewing(false) }}>
                Editar
              </Button>
            ) : (
              <Button variant="secondary" onClick={() => close(false)}>
                Cerrar
              </Button>
            )}
          </>
        }
      >
        <div className={styles.form}>
          <div className={styles.viewBadges}>
            <Badge tone={off ? 'neutral' : 'success'} dot>
              {off ? 'Inactivo' : 'Activo'}
            </Badge>
            {self && <Badge tone="primary">Tú</Badge>}
            {shared && <Badge tone="info">También trabaja en otra empresa</Badge>}
          </div>
          <StudioTiles
            items={[
              { key: 'role', icon: <ShieldCheck size={16} />, label: 'Rol', value: user.role.name },
              { key: 'branches', icon: <Store size={16} />, label: 'Sucursales', value: user.allBranches ? 'Todas' : String(user.branches.length), hint: user.allBranches ? 'Incluye las futuras' : user.branches.map((b) => b.name).join(', ') },
              { key: 'login', icon: <Clock size={16} />, label: 'Último ingreso', value: user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Nunca' },
              { key: 'pin', icon: <KeyRound size={16} />, label: 'PIN de autorización', value: user.hasPin ? 'Sí' : 'No', tone: user.hasPin ? 'good' : undefined },
            ]}
          />
          <StudioFacts
            items={[
              { label: 'Usuario', value: `@${user.username}` },
              { label: 'Correo', value: user.email ?? 'Sin correo' },
              { label: 'Sucursales asignadas', value: user.allBranches ? 'Todas las sucursales' : user.branches.map((b) => b.name).join(', ') || 'Ninguna', wide: true },
            ]}
          />
          <Notice icon={<Info size={16} />}>Los usuarios no se eliminan: su nombre queda en la auditoría de todo lo que hicieron. Si ya no trabaja aquí, inhabilítalo.</Notice>
        </div>
      </StudioDialog>
    )
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={close}
      kicker={editing ? 'Editar usuario' : 'Nuevo usuario'}
      kickerIcon={<UserRound size={16} />}
      preview={preview}
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard={!editing}
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      errors={new Set(STEPS.filter((x) => x.fields.some((f) => errors[f])).map((x) => x.key))}
      direction={dir}
      title={editing ? `Editar a ${user.fullName}` : meta.title}
      description={descriptions[step]}
      footer={
        editing ? (
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)} disabled={pending}>
              Cancelar
            </Button>
            <Button onClick={submit} loading={pending} iconLeft={<Check />}>
              Guardar cambios
            </Button>
          </>
        ) : (
          <>
            <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || pending}>
              Atrás
            </Button>
            <StudioSpacer />
            {last ? (
              <Button onClick={submit} loading={pending} iconLeft={<UserRound />}>
                Crear usuario
              </Button>
            ) : (
              <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
                Siguiente
              </Button>
            )}
          </>
        )
      }
    >
      {content[step]}
    </StudioDialog>
  )
}
