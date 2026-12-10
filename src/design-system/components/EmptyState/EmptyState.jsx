import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import { fadeUp } from '../../motion'
import styles from './EmptyState.module.css'

/** Ilustración de circuito con el ícono al centro (identidad Nexoon). */
function CircuitArt({ icon }) {
  return (
    <div className={styles.art} aria-hidden="true">
      <svg viewBox="0 0 160 120" className={styles.art__svg}>
        <g className={styles.art__lines}>
          <path d="M10 60h40l10-10h20" />
          <path d="M150 60h-40l-10 10H80" />
          <path d="M80 10v25" />
          <path d="M80 110V85" />
          <path d="M30 25h20l10 10" />
          <path d="M130 95h-20l-10-10" />
        </g>
        <g className={styles.art__pulses}>
          <path d="M10 60h40l10-10h20" />
          <path d="M150 60h-40l-10 10H80" />
        </g>
        <g className={styles.art__nodes}>
          <circle cx="10" cy="60" r="3" />
          <circle cx="150" cy="60" r="3" />
          <circle cx="80" cy="10" r="3" />
          <circle cx="80" cy="110" r="3" />
          <circle cx="30" cy="25" r="2.5" />
          <circle cx="130" cy="95" r="2.5" />
        </g>
      </svg>
      <div className={styles.art__icon}>{icon}</div>
    </div>
  )
}

export function EmptyState({ icon, title, description, action, compact = false, className }) {
  return (
    <motion.div className={cn(styles.empty, compact && styles['empty--compact'], className)} initial="initial" animate="animate" variants={fadeUp}>
      <CircuitArt icon={icon} />
      <h3 className={styles.empty__title}>{title}</h3>
      {description && <p className={styles.empty__desc}>{description}</p>}
      {action && <div className={styles.empty__action}>{action}</div>}
    </motion.div>
  )
}
