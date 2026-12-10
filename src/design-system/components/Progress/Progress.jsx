import { motion, useReducedMotion } from 'motion/react'
import { cn } from '../../../lib/cn'
import styles from './Progress.module.css'

const clamp = (v) => Math.max(0, Math.min(100, Number(v) || 0))

/** Barra de progreso con relleno animado y brillo que la recorre. */
export function ProgressBar({ value, label, labelHidden = false, size = 'md', tone = 'brand', showValue = false, className }) {
  const reduce = useReducedMotion()
  const pct = clamp(value)
  return (
    <div className={cn(styles.bar, styles[`bar--${size}`], className)}>
      {((label && !labelHidden) || showValue) && (
        <div className={styles.bar__meta}>
          {label && !labelHidden && <span>{label}</span>}
          {showValue && <span className="nx-num">{pct.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %</span>}
        </div>
      )}
      <div className={styles.bar__track} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)} aria-label={label}>
        <motion.div
          className={cn(styles.bar__fill, styles[`bar__fill--${tone}`])}
          initial={{ scaleX: reduce ? pct / 100 : 0 }}
          animate={{ scaleX: pct / 100 }}
          transition={{ duration: reduce ? 0 : 1.1, ease: [0.2, 0.8, 0.2, 1], delay: 0.15 }}
        >
          <span className={styles.bar__shine} />
        </motion.div>
      </div>
    </div>
  )
}

/** Anillo de progreso (SVG). */
export function ProgressRing({ value, size = 120, stroke = 10, children, tone = 'brand', className }) {
  const reduce = useReducedMotion()
  const pct = clamp(value)
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  return (
    <div className={cn(styles.ring, className)} style={{ width: size, height: size }} role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(pct)}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <defs>
          <linearGradient id={`ring-grad-${tone}`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#5fa8ff" />
            <stop offset="100%" stopColor="#0b3fd9" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} className={cn(styles.ring__track, tone === 'dark' && styles['ring__track--dark'])} strokeWidth={stroke} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={`url(#ring-grad-${tone})`}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={c}
          initial={{ strokeDashoffset: reduce ? c * (1 - pct / 100) : c }}
          animate={{ strokeDashoffset: c * (1 - pct / 100) }}
          transition={{ duration: reduce ? 0 : 1.4, ease: [0.2, 0.8, 0.2, 1], delay: 0.2 }}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          className={styles.ring__value}
        />
      </svg>
      {children && <div className={styles.ring__center}>{children}</div>}
    </div>
  )
}
