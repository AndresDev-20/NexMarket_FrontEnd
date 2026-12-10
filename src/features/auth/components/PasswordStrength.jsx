import { motion } from 'motion/react'
import { Check, Circle } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { PASSWORD_RULES } from '../passwordRules'
import styles from './PasswordStrength.module.css'

const EXTRA = [(v) => v.length >= 12, (v) => /[^A-Za-z0-9]/.test(v), (v) => /[a-z]/.test(v) && /[A-Z]/.test(v)]

const LEVELS = [
  { label: 'Muy débil', tone: 'danger' },
  { label: 'Débil', tone: 'danger' },
  { label: 'Aceptable', tone: 'warning' },
  { label: 'Buena', tone: 'success' },
  { label: 'Excelente', tone: 'success' },
]

export function PasswordStrength({ value = '' }) {
  const base = PASSWORD_RULES.filter((r) => r.test(value)).length
  const bonus = base === 3 ? EXTRA.filter((t) => t(value)).length : 0
  const score = Math.min(4, Math.max(0, base - 1 + Math.ceil(bonus / 1.5)))
  const level = value ? LEVELS[score] : null

  return (
    <div className={styles.strength} aria-live="polite">
      <div className={styles.strength__bars} aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className={styles.strength__bar}>
            <motion.span
              className={cn(styles.strength__fill, level && styles[`strength__fill--${level.tone}`])}
              initial={false}
              animate={{ scaleX: value && i < Math.max(1, score) ? 1 : 0 }}
              transition={{ duration: 0.25, delay: i * 0.04 }}
            />
          </span>
        ))}
      </div>
      <div className={styles.strength__meta}>
        <span>Seguridad</span>
        <strong className={level ? styles[`strength__label--${level.tone}`] : undefined}>{level?.label ?? '—'}</strong>
      </div>
      <ul className={styles.strength__rules}>
        {PASSWORD_RULES.map((r) => {
          const ok = r.test(value)
          return (
            <li key={r.id} className={cn(ok && styles['strength__rule--ok'])}>
              {ok ? <Check size={14} /> : <Circle size={14} />}
              {r.label}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
