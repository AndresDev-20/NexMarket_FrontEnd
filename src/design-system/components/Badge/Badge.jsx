import { cn } from '../../../lib/cn'
import styles from './Badge.module.css'

/**
 * Etiqueta de estado.
 * @param {'neutral'|'primary'|'success'|'warning'|'danger'|'info'|'dark'} tone
 */
export function Badge({ tone = 'neutral', dot = false, pulse = false, icon, size = 'md', className, children }) {
  return (
    <span className={cn(styles.badge, styles[`badge--${tone}`], styles[`badge--${size}`], className)}>
      {dot && <span className={cn(styles.badge__dot, pulse && styles['badge__dot--pulse'])} aria-hidden="true" />}
      {icon && <span className={styles.badge__icon}>{icon}</span>}
      {children}
    </span>
  )
}
