import { Command } from 'cmdk'
import { useNavigate } from 'react-router-dom'
import { Building2, CornerDownLeft, KeyRound, LogOut, Search } from 'lucide-react'
import { toApiError } from '../../lib/http'
import { toast } from '../../design-system'
import { useAuth } from '../../features/auth/AuthContext'
import { visibleNavigation } from '../navigation'
import styles from './CommandPalette.module.css'

/** Paleta de comandos (Ctrl/Cmd + K): navegación y acciones rápidas por teclado. */
export function CommandPalette({ open, onOpenChange }) {
  const navigate = useNavigate()
  const { can, company, companies, switchCompany, logout } = useAuth()
  const groups = visibleNavigation(can)

  const run = (fn) => () => {
    onOpenChange(false)
    fn()
  }

  return (
    <Command.Dialog
      open={open}
      onOpenChange={onOpenChange}
      label="Paleta de comandos"
      overlayClassName={styles.overlay}
      contentClassName={styles.content}
      loop
    >
      <div className={styles.search}>
        <Search size={18} aria-hidden="true" />
        <Command.Input className={styles.search__input} placeholder="¿Qué quieres hacer? Busca una pantalla o acción…" />
        <kbd>Esc</kbd>
      </div>
      <Command.List className={styles.list}>
        <Command.Empty className={styles.empty}>No encontramos nada con ese texto.</Command.Empty>

        {groups.map((g) => {
          const items = g.items.filter((i) => i.to)
          if (!items.length) return null
          return (
            <Command.Group key={g.group} heading={g.group} className={styles.group}>
              {items.map((item) => {
                const Icon = item.icon
                return (
                  <Command.Item key={item.to} value={`${item.label} ${g.group}`} className={styles.item} onSelect={run(() => navigate(item.to))}>
                    <span className={styles.item__icon}>
                      <Icon size={16} />
                    </span>
                    {item.label}
                    <CornerDownLeft size={14} className={styles.item__enter} />
                  </Command.Item>
                )
              })}
            </Command.Group>
          )
        })}

        {companies.length > 1 && (
          <Command.Group heading="Cambiar de empresa" className={styles.group}>
            {companies
              .filter((c) => c.uuid !== company?.uuid)
              .map((c) => (
                <Command.Item
                  key={c.uuid}
                  value={`empresa ${c.name}`}
                  className={styles.item}
                  onSelect={run(async () => {
                    try {
                      await switchCompany(c.uuid)
                      toast.success(`Ahora trabajas en ${c.name}`)
                      navigate('/')
                    } catch (err) {
                      toast.error('No se pudo cambiar de empresa', { description: toApiError(err).message })
                    }
                  })}
                >
                  <span className={styles.item__icon}>
                    <Building2 size={16} />
                  </span>
                  {c.name}
                </Command.Item>
              ))}
          </Command.Group>
        )}

        <Command.Group heading="Cuenta" className={styles.group}>
          <Command.Item value="cambiar contraseña clave" className={styles.item} onSelect={run(() => navigate('/cambiar-clave'))}>
            <span className={styles.item__icon}>
              <KeyRound size={16} />
            </span>
            Cambiar contraseña
          </Command.Item>
          <Command.Item
            value="cerrar sesión salir"
            className={styles.item}
            onSelect={run(async () => {
              await logout()
              navigate('/login', { replace: true })
            })}
          >
            <span className={styles.item__icon}>
              <LogOut size={16} />
            </span>
            Cerrar sesión
          </Command.Item>
        </Command.Group>
      </Command.List>
      <div className={styles.footer}>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> navegar
        </span>
        <span>
          <kbd>Enter</kbd> abrir
        </span>
      </div>
    </Command.Dialog>
  )
}
