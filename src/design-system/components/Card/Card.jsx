import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import { fadeUp } from '../../motion'
import styles from './Card.module.css'

/** Superficie base. `animated` la hace entrar con fade-up (usar dentro de un contenedor escalonado). */
export function Card({ title, description, actions, padded = true, animated = false, interactive = false, className, children, as = 'section' }) {
  const Comp = animated ? motion[as] : as
  const motionProps = animated ? { variants: fadeUp } : {}
  return (
    <Comp className={cn(styles.card, interactive && styles['card--interactive'], className)} {...motionProps}>
      {(title || actions) && (
        <header className={styles.card__header}>
          <div className={styles.card__titles}>
            {title && <h3 className={styles.card__title}>{title}</h3>}
            {description && <p className={styles.card__desc}>{description}</p>}
          </div>
          {actions && <div className={styles.card__actions}>{actions}</div>}
        </header>
      )}
      <div className={cn(padded && styles.card__body)}>{children}</div>
    </Comp>
  )
}
