import { lazy, Suspense, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Building2, Check, ChevronDown, KeyRound, LifeBuoy, LogOut, Menu as MenuIcon, Search, ShieldCheck, Store } from 'lucide-react'
import { initials } from '../../lib/format'
import { toApiError } from '../../lib/http'
import { toast } from '../../design-system'
import { useAuth } from '../../features/auth/AuthContext'
import { pageTitle } from '../navigation'
import styles from './Topbar.module.css'
import { Garland } from '../../features/seasons/Garland'
import { SeasonToggle } from '../../features/seasons/SeasonToggle'

// El diálogo del PIN trae formularios y validación: se descarga solo cuando se abre.
const PinDialog = lazy(() => import('../../features/auth/components/PinDialog').then((m) => ({ default: m.PinDialog })))

function Picker({ icon, label, value, items, onSelect, ariaLabel, disabled }) {
  return (
    <Menu.Root>
      <Menu.Trigger className={styles.picker} aria-label={ariaLabel} disabled={disabled}>
        <span className={styles.picker__icon}>{icon}</span>
        <span className={styles.picker__text}>
          <span className={styles.picker__label}>{label}</span>
          <span className={styles.picker__value}>{value}</span>
        </span>
        {!disabled && <ChevronDown size={15} className={styles.picker__chevron} />}
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className={styles.menu} sideOffset={8} align="end">
          <Menu.Label className={styles.menu__label}>{ariaLabel}</Menu.Label>
          {items.map((it) => (
            <Menu.Item key={it.value} className={styles.menu__item} onSelect={() => onSelect(it.value)}>
              <span>{it.label}</span>
              {it.active && <Check size={15} className={styles.menu__check} />}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}

export function Topbar({ onOpenMenu, onOpenPalette }) {
  const { user, company, companies, branches, branch, setBranch, switchCompany, logout, session, support } = useAuth()
  const [pinOpen, setPinOpen] = useState(false)
  const { pathname } = useLocation()
  const navigate = useNavigate()
  const [switching, setSwitching] = useState(false)

  const changeCompany = async (uuid) => {
    if (uuid === company?.uuid) return
    setSwitching(true)
    try {
      await switchCompany(uuid)
      const name = companies.find((c) => c.uuid === uuid)?.name
      toast.success(`Ahora trabajas en ${name}`)
      navigate('/')
    } catch (err) {
      toast.error('No se pudo cambiar de empresa', { description: toApiError(err).message })
    } finally {
      setSwitching(false)
    }
  }

  const onLogout = async () => {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className={styles.topbar}>
      <Garland />
      <div className={styles.topbar__left}>
        <button type="button" className={styles.topbar__menu} onClick={onOpenMenu} aria-label="Abrir menú">
          <MenuIcon size={20} />
        </button>
        <h2 className={styles.topbar__title}>{pageTitle(pathname)}</h2>
      </div>

      <div className={styles.topbar__right}>
        <button type="button" className={styles.topbar__search} onClick={onOpenPalette} aria-label="Buscar o ejecutar un comando">
          <Search size={17} />
          <span>Buscar</span>
          <kbd>Ctrl K</kbd>
        </button>

        {branches.length > 0 && (
          <Picker
            icon={<Store size={16} />}
            label="Sucursal"
            value={branch?.name ?? 'Selecciona'}
            ariaLabel="Cambiar de sucursal"
            disabled={branches.length < 2}
            items={branches.map((b) => ({ value: b.uuid, label: b.name, active: b.uuid === branch?.uuid }))}
            onSelect={(uuid) => {
              setBranch(uuid)
              toast.success(`Sucursal: ${branches.find((b) => b.uuid === uuid)?.name}`)
            }}
          />
        )}

        {support && (
          <span className={styles.supportPill}>
            <LifeBuoy size={15} /> Soporte
          </span>
        )}

        {company && !support && (
          <Picker
            icon={<Building2 size={16} />}
            label="Empresa"
            value={switching ? 'Cambiando…' : company.name}
            ariaLabel="Cambiar de empresa"
            disabled={companies.length < 2 || switching}
            items={companies.map((c) => ({ value: c.uuid, label: c.name, active: c.uuid === company.uuid }))}
            onSelect={changeCompany}
          />
        )}

        <SeasonToggle menuClass={styles.menu} itemClass={styles.menu__item} labelClass={styles.menu__label} sepClass={styles.menu__sep} />

        <Menu.Root>
          <Menu.Trigger className={styles.user} aria-label="Menú de usuario">
            <span className={styles.user__avatar}>{initials(user?.fullName)}</span>
          </Menu.Trigger>
          <Menu.Portal>
            <Menu.Content className={styles.menu} sideOffset={8} align="end">
              <div className={styles.menu__profile}>
                <span className={styles.user__avatar}>{initials(user?.fullName)}</span>
                <span>
                  <strong>{user?.fullName}</strong>
                  <span className={styles.menu__muted}>@{user?.username}</span>
                </span>
              </div>
              <Menu.Separator className={styles.menu__sep} />
              <Menu.Item className={styles.menu__item} onSelect={() => navigate('/cambiar-clave')}>
                <KeyRound size={15} /> Cambiar contraseña
              </Menu.Item>
              {company && !support && (
                <Menu.Item className={styles.menu__item} onSelect={() => setPinOpen(true)}>
                  <ShieldCheck size={15} /> {session?.hasPin ? 'Cambiar PIN de autorización' : 'Crear PIN de autorización'}
                </Menu.Item>
              )}
              <Menu.Item className={`${styles.menu__item} ${styles['menu__item--danger']}`} onSelect={onLogout}>
                <LogOut size={15} /> Cerrar sesión
              </Menu.Item>
            </Menu.Content>
          </Menu.Portal>
        </Menu.Root>
      </div>
      {pinOpen && (
        <Suspense fallback={null}>
          <PinDialog open onOpenChange={setPinOpen} />
        </Suspense>
      )}
    </header>
  )
}
