import { cn } from '../../../lib/cn'
import { initials } from '../../../lib/format'
import { avatarStyle, roleVisual } from '../visuals'
import styles from './Identity.module.css'

/** Avatar con color propio por persona; anillo de estado opcional. */
export function Avatar({ name, seed, size = 40, off = false, ring, className }) {
  return (
    <span
      className={cn(styles.avatar, off && styles['avatar--off'], ring && styles[`avatar--${ring}`], className)}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36), ...(off ? null : avatarStyle(seed ?? name)) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  )
}

/** Etiqueta de rol con su ícono y color. */
export function RolePill({ role, size = 'md' }) {
  const { icon: Icon, tone } = roleVisual(role.code)
  return (
    <span className={cn(styles.pill, styles[`pill--${tone}`], styles[`pill--${size}`])}>
      <Icon size={size === 'sm' ? 12 : 14} />
      {role.name}
    </span>
  )
}

/** Cuadro de ícono del rol (listas y encabezados). */
export function RoleIcon({ code, size = 40 }) {
  const { icon: Icon, tone } = roleVisual(code)
  return (
    <span className={cn(styles.roleIcon, styles[`roleIcon--${tone}`])} style={{ width: size, height: size }}>
      <Icon size={Math.round(size * 0.45)} />
    </span>
  )
}
