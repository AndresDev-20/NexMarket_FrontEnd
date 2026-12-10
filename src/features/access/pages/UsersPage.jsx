import { useMemo, useState } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { AnimatePresence, motion } from 'motion/react'
import { Clock, KeyRound, LayoutGrid, List, MoreHorizontal, Pencil, Plus, Search, ShieldCheck, ShieldOff, Store, UserCheck, UserX, Users } from 'lucide-react'
import { Badge, Button, ConfirmDialog, DataTable, EmptyState, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDateTime } from '../../../lib/format'
import { prefs } from '../../../lib/session'
import { useElementWidth } from '../../../lib/useElementWidth'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { LoadState } from '../../settings/components/LoadState'
import { useRoles, useSaveUser, useUsers } from '../api/access.api'
import { Avatar, RolePill } from '../components/Identity'
import { TemporaryPasswordModal } from '../components/TemporaryPasswordModal'
import { UserStudio } from '../components/UserStudio'
import styles from './access.module.css'

const FILTERS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]
// Por debajo de este ancho la tabla no cabe bien: se muestran tarjetas.
const CARDS_BELOW = 760
// Por debajo de este ancho la tabla omite la columna de último ingreso (pasa bajo el nombre).
const COMPACT_TABLE_BELOW = 1060

function StatusBadge({ user }) {
  if (user.status !== 'active') return <Badge size="sm">Inactivo</Badge>
  if (user.locked) return <Badge size="sm" tone="danger" dot>Bloqueado</Badge>
  if (user.mustChangePassword) return <Badge size="sm" tone="warning" dot>Clave temporal</Badge>
  return <Badge size="sm" tone="success" dot pulse>Activo</Badge>
}

function Branches({ user }) {
  if (user.allBranches) {
    return (
      <span className={styles.allBranches}>
        <Store size={13} /> Todas las sucursales
      </span>
    )
  }
  return (
    <span className={styles.chips}>
      {user.branches.map((b) => (
        <span key={b.uuid} className={styles.chip} title={b.name}>
          {b.name}
        </span>
      ))}
    </span>
  )
}

function RowActions({ user, onEdit, onResetPassword, onResetPin, onToggle }) {
  const blockedReason = user.sharedProfile ? 'Trabaja en otra empresa: solo esa persona puede cambiar su contraseña o PIN' : null
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <Button variant="ghost" size="sm" iconOnly aria-label={`Acciones de ${user.fullName}`} onClick={(e) => e.stopPropagation()}>
          <MoreHorizontal />
        </Button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} align="end" sideOffset={6} onClick={(e) => e.stopPropagation()}>
          <Menu.Item className={styles.menu__item} onSelect={() => onEdit(user)}>
            <span className={styles.menu__icon}>
              <Pencil size={14} />
            </span>
            Editar
          </Menu.Item>
          {!user.isSelf && (
            <>
              <Menu.Separator className={styles.menu__sep} />
              <Menu.Item className={styles.menu__item} disabled={Boolean(blockedReason)} onSelect={() => onResetPassword(user)}>
                <span className={styles.menu__icon}>
                  <KeyRound size={14} />
                </span>
                Restablecer contraseña
              </Menu.Item>
              <Menu.Item className={styles.menu__item} disabled={Boolean(blockedReason) || !user.hasPin} onSelect={() => onResetPin(user)}>
                <span className={styles.menu__icon}>
                  <ShieldOff size={14} />
                </span>
                Restablecer PIN
              </Menu.Item>
              {blockedReason && <p className={styles.menu__hint}>{blockedReason}</p>}
              <Menu.Separator className={styles.menu__sep} />
              {user.status === 'active' ? (
                <Menu.Item className={cn(styles.menu__item, styles['menu__item--danger'])} onSelect={() => onToggle(user)}>
                  <span className={styles.menu__icon}>
                    <UserX size={14} />
                  </span>
                  Inactivar
                </Menu.Item>
              ) : (
                <Menu.Item className={styles.menu__item} onSelect={() => onToggle(user)}>
                  <span className={styles.menu__icon}>
                    <UserCheck size={14} />
                  </span>
                  Reactivar
                </Menu.Item>
              )}
            </>
          )}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

/** Tarjeta de persona (vista de tarjetas y pantallas angostas). */
function UserCard({ user, actions, onOpen }) {
  const off = user.status !== 'active'
  return (
    <motion.article
      layout
      className={cn(styles.card, off && styles['card--off'])}
      initial={{ opacity: 0, y: 12, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.3, ease: EASE } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      whileHover={{ y: -3 }}
      aria-label={user.fullName}
      role="button"
      tabIndex={0}
      onClick={() => onOpen(user)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target === e.currentTarget) onOpen(user)
      }}
      style={{ cursor: 'pointer' }}
    >
      <span className={styles.card__glow} aria-hidden="true" />
      <header className={styles.card__head}>
        <Avatar name={user.fullName} seed={user.username} size={48} off={off} />
        <div className={styles.card__who}>
          <strong>
            {user.fullName}
            {user.isSelf && (
              <Badge size="sm" tone="primary">
                Tú
              </Badge>
            )}
          </strong>
          <small>@{user.username}</small>
        </div>
        {actions}
      </header>
      <div className={styles.card__body}>
        <RolePill role={user.role} />
        <Branches user={user} />
      </div>
      <footer className={styles.card__foot}>
        <StatusBadge user={user} />
        <span className={styles.card__meta}>
          {user.hasPin && (
            <Tooltip content="Tiene PIN para autorizar operaciones">
              <span className={styles.pinOn} aria-label="Con PIN">
                <ShieldCheck size={15} />
              </span>
            </Tooltip>
          )}
          <span className={styles.card__login}>
            <Clock size={13} />
            {user.lastLoginAt ? formatDateTime(user.lastLoginAt) : 'Nunca ingresa'}
          </span>
        </span>
      </footer>
    </motion.article>
  )
}

export function UsersPage() {
  const query = useUsers()
  const roles = useRoles()
  const { can } = useAuth()
  const canManage = can({ permission: 'users.manage' })
  const { update, resetPassword, resetPin } = useSaveUser()
  const [filter, setFilter] = useState('active')
  const [search, setSearch] = useState('')
  const [view, setView] = useState(() => prefs.get('users.view', 'cards'))
  const [drawer, setDrawer] = useState({ open: false, user: null, mode: 'edit', n: 0 })
  const [secret, setSecret] = useState(null)
  const [confirm, setConfirm] = useState(null) // { kind: 'password'|'pin'|'toggle', user }
  const [boxRef, width] = useElementWidth()

  const users = query.data
  const narrow = width !== null && width < CARDS_BELOW
  const showCards = narrow || view === 'cards'
  const compact = width !== null && width < COMPACT_TABLE_BELOW
  const byStatus = useMemo(() => (users ?? []).filter((u) => filter === 'all' || u.status === filter), [users, filter])
  const cards = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return byStatus
    return byStatus.filter((u) => `${u.fullName} ${u.username} ${u.email ?? ''} ${u.role.name}`.toLowerCase().includes(q))
  }, [byStatus, search])

  const setViewPref = (v) => {
    setView(v)
    prefs.set('users.view', v)
  }
  const openEdit = (u) => setDrawer((d) => ({ open: true, user: u, mode: 'edit', n: d.n + 1 }))
  const openView = (u) => setDrawer((d) => ({ open: true, user: u, mode: 'view', n: d.n + 1 }))
  const actionsFor = (u) =>
    canManage ? (
      <RowActions
        user={u}
        onEdit={openEdit}
        onResetPassword={(x) => setConfirm({ kind: 'password', user: x })}
        onResetPin={(x) => setConfirm({ kind: 'pin', user: x })}
        onToggle={(x) => setConfirm({ kind: 'toggle', user: x })}
      />
    ) : null

  const columns = useMemo(
    () => [
      {
        id: 'user',
        accessorFn: (u) => `${u.fullName} ${u.username} ${u.email ?? ''}`,
        header: 'Usuario',
        cell: ({ row }) => (
          <span className={styles.person}>
            <Avatar name={row.original.fullName} seed={row.original.username} size={38} off={row.original.status !== 'active'} />
            <span className={styles.person__text}>
              <strong>
                {row.original.fullName}
                {row.original.isSelf && (
                  <Badge size="sm" tone="primary">
                    Tú
                  </Badge>
                )}
              </strong>
              <small>
                @{row.original.username}
                {compact && <> · {row.original.lastLoginAt ? formatDateTime(row.original.lastLoginAt) : 'nunca ingresa'}</>}
              </small>
            </span>
          </span>
        ),
      },
      {
        id: 'role',
        accessorFn: (u) => u.role.name,
        header: compact ? 'Rol y sucursales' : 'Rol',
        cell: ({ row }) =>
          compact ? (
            <span className={styles.roleCell}>
              <RolePill role={row.original.role} size="sm" />
              <Branches user={row.original} />
            </span>
          ) : (
            <RolePill role={row.original.role} size="sm" />
          ),
      },
      !compact && { id: 'branches', accessorFn: (u) => (u.allBranches ? 'Todas' : u.branches.map((b) => b.name).join(', ')), header: 'Sucursales', cell: ({ row }) => <Branches user={row.original} /> },
      !compact && {
        id: 'lastLogin',
        accessorFn: (u) => u.lastLoginAt ?? '',
        header: 'Último ingreso',
        enableGlobalFilter: false,
        cell: ({ row }) => (row.original.lastLoginAt ? <span className="nx-num">{formatDateTime(row.original.lastLoginAt)}</span> : <span className={styles.muted}>Nunca</span>),
      },
      {
        id: 'status',
        accessorFn: (u) => u.status,
        header: 'Estado',
        enableGlobalFilter: false,
        cell: ({ row }) => (
          <span className={styles.statusCell}>
            <StatusBadge user={row.original} />
            {row.original.hasPin && (
              <Tooltip content="Tiene PIN para autorizar operaciones">
                <span className={styles.pinOn} aria-label="Con PIN">
                  <ShieldCheck size={15} />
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
                <RowActions
                  user={row.original}
                  onEdit={openEdit}
                  onResetPassword={(x) => setConfirm({ kind: 'password', user: x })}
                  onResetPin={(x) => setConfirm({ kind: 'pin', user: x })}
                  onToggle={(x) => setConfirm({ kind: 'toggle', user: x })}
                />
              ),
            },
          ]
        : []),
    ].filter(Boolean),
    [canManage, compact],
  )

  const runConfirm = async () => {
    const { kind, user } = confirm
    if (kind === 'password') {
      const res = await resetPassword.mutateAsync({ uuid: user.uuid })
      setSecret({ title: `Nueva contraseña de ${user.fullName}`, username: user.username, password: res.temporaryPassword })
    } else if (kind === 'pin') {
      await resetPin.mutateAsync({ uuid: user.uuid })
    } else {
      await update.mutateAsync({ uuid: user.uuid, version: user.version, status: user.status === 'active' ? 'inactive' : 'active' })
    }
    setConfirm(null)
  }

  const confirmCopy = confirm && {
    password: {
      title: `¿Restablecer la contraseña de ${confirm.user.fullName}?`,
      description: 'Se cerrarán sus sesiones abiertas y recibirá una contraseña temporal que deberá cambiar al ingresar.',
      confirmLabel: 'Restablecer',
      tone: 'warning',
    },
    pin: {
      title: `¿Restablecer el PIN de ${confirm.user.fullName}?`,
      description: 'Su PIN actual dejará de funcionar. Deberá crear uno nuevo desde su perfil para volver a autorizar operaciones.',
      confirmLabel: 'Restablecer PIN',
      tone: 'warning',
    },
    toggle:
      confirm.user.status === 'active'
        ? {
            title: `¿Inactivar a ${confirm.user.fullName}?`,
            description: 'No podrá ingresar a esta empresa y sus sesiones abiertas se cerrarán de inmediato. Su historial se conserva.',
            confirmLabel: 'Inactivar',
            tone: 'danger',
          }
        : { title: `¿Reactivar a ${confirm.user.fullName}?`, description: 'Podrá volver a ingresar con su rol y sucursales actuales.', confirmLabel: 'Reactivar', tone: 'primary' },
  }[confirm.kind]

  const filterBar = (
    <div className={styles.segmented} role="radiogroup" aria-label="Filtrar por estado">
      {FILTERS.map((f) => (
        <button
          key={f.value}
          type="button"
          role="radio"
          aria-checked={filter === f.value}
          className={cn(styles.segmented__item, filter === f.value && styles['segmented__item--active'])}
          onClick={() => setFilter(f.value)}
        >
          {filter === f.value && <motion.span layoutId="users-filter" className={styles.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <span>{f.label}</span>
        </button>
      ))}
    </div>
  )

  const viewToggle = !narrow && (
    <div className={styles.segmented} role="radiogroup" aria-label="Vista">
      {[
        { value: 'cards', label: 'Tarjetas', icon: LayoutGrid },
        { value: 'table', label: 'Tabla', icon: List },
      ].map((v) => (
        <Tooltip key={v.value} content={v.label}>
          <button
            type="button"
            role="radio"
            aria-checked={view === v.value}
            aria-label={`Vista de ${v.label.toLowerCase()}`}
            className={cn(styles.segmented__item, styles['segmented__item--icon'], view === v.value && styles['segmented__item--active'])}
            onClick={() => setViewPref(v.value)}
          >
            {view === v.value && <motion.span layoutId="users-view" className={styles.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
            <v.icon size={15} />
          </button>
        </Tooltip>
      ))}
    </div>
  )

  return (
    <SettingsSection
      title="Usuarios"
      description="Cada persona tiene un rol y unas sucursales. Nadie puede dar más permisos de los que tiene."
      action={
        canManage && (
          <Button iconLeft={<Plus />} onClick={() => setDrawer((d) => ({ open: true, user: null, mode: 'edit', n: d.n + 1 }))}>
            Nuevo usuario
          </Button>
        )
      }
    >
      <div ref={boxRef}>
        <LoadState query={query} />
        {users && showCards && (
          <div className={styles.panel}>
            <div className={styles.toolbar}>
              <label className={styles.search}>
                <Search size={16} />
                <input type="search" placeholder="Buscar por nombre, usuario, correo o rol…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Buscar usuarios" />
              </label>
              <div className={styles.toolbar__right}>
                {filterBar}
                {viewToggle}
              </div>
            </div>
            {cards.length === 0 ? (
              <EmptyState compact icon={<Users />} title={search ? 'Nadie coincide con la búsqueda' : filter === 'inactive' ? 'No hay usuarios inactivos' : 'Aún no hay usuarios'} description="Crea usuarios para tus cajeros, supervisores y administradores." />
            ) : (
              <motion.div className={styles.cards} role="list" aria-label="Usuarios" layout>
                <AnimatePresence mode="popLayout">
                  {cards.map((u) => (
                    <div key={u.uuid} role="listitem" className={styles.cards__item}>
                      <UserCard user={u} actions={actionsFor(u)} onOpen={openView} />
                    </div>
                  ))}
                </AnimatePresence>
              </motion.div>
            )}
          </div>
        )}
        {users && !showCards && (
          <DataTable
            columns={columns}
            data={byStatus}
            getRowId={(u) => u.uuid}
            onRowClick={openView}
            searchPlaceholder="Buscar por nombre, usuario o correo…"
            aria-label="Usuarios"
            emptyTitle={filter === 'inactive' ? 'No hay usuarios inactivos' : 'Aún no hay usuarios'}
            emptyDescription="Crea usuarios para tus cajeros, supervisores y administradores."
            toolbar={
              <div className={styles.toolbar__right}>
                {filterBar}
                {viewToggle}
              </div>
            }
          />
        )}
      </div>
      <UserStudio
        key={drawer.n}
        open={drawer.open}
        user={drawer.user}
        mode={drawer.mode}
        onToggleStatus={(u) => setConfirm({ kind: 'toggle', user: u })}
        roles={roles.data}
        onOpenChange={(open) => setDrawer((d) => ({ ...d, open }))}
        onCreated={(res) => setSecret({ title: `${res.user.fullName} ya puede ingresar`, username: res.user.username, password: res.temporaryPassword })}
      />
      <TemporaryPasswordModal result={secret} onClose={() => setSecret(null)} />
      <ConfirmDialog
        open={Boolean(confirm)}
        onOpenChange={(o) => !o && setConfirm(null)}
        {...confirmCopy}
        loading={update.isPending || resetPassword.isPending || resetPin.isPending}
        onConfirm={runConfirm}
      />
    </SettingsSection>
  )
}
