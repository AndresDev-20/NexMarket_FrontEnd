import { motion, useReducedMotion } from 'motion/react'
import { AnimatedNumber } from '../../../design-system'
import { compact, num } from '../../reports/labels'
import { formatMoney } from '../../../lib/format'
import styles from './Dash.module.css'

const COLORS = ['var(--nx-blue-600)', 'var(--nx-night-800)', 'var(--nx-blue-300)', 'var(--nx-silver-500)', 'var(--nx-blue-700)', '#8FB8FF']
const R = 44
const C = 2 * Math.PI * R

/** Dona de participación de ventas por sucursal; gira al aparecer y muestra el total al centro. */
export function BranchDonut({ branches }) {
  const reduce = useReducedMotion()
  const total = branches.reduce((a, b) => a + num(b.total), 0)
  const gap = branches.filter((b) => num(b.total) > 0).length > 1 ? 1.6 : 0
  const lens = branches.map((b) => (total ? (num(b.total) / total) * C : 0))
  const arcs = branches.map((b, i) => ({
    ...b,
    color: COLORS[i % COLORS.length],
    len: Math.max(0, lens[i] - gap),
    offset: lens.slice(0, i).reduce((a, x) => a + x, 0),
    share: total ? (num(b.total) / total) * 100 : 0,
  }))
  return (
    <div className={styles.donut}>
      <div className={styles.donut__chart}>
        <motion.svg viewBox="0 0 120 120" initial={reduce ? false : { rotate: -120, scale: 0.85, opacity: 0 }} animate={{ rotate: 0, scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 120, damping: 18, delay: 0.2 }}>
          <circle cx="60" cy="60" r={R} fill="none" stroke="var(--nx-surface-sunken)" strokeWidth="14" />
          <g transform="rotate(-90 60 60)">
            {arcs.map((a, i) =>
              a.len > 0 ? (
                <motion.circle
                  key={a.uuid}
                  cx="60"
                  cy="60"
                  r={R}
                  fill="none"
                  stroke={a.color}
                  strokeWidth="14"
                  strokeLinecap="butt"
                  strokeDashoffset={-a.offset}
                  initial={reduce ? false : { strokeDasharray: `0 ${C}` }}
                  animate={{ strokeDasharray: `${a.len} ${C}` }}
                  transition={{ duration: 0.9, delay: 0.35 + i * 0.12, ease: [0.2, 0.8, 0.2, 1] }}
                />
              ) : null
            )}
          </g>
        </motion.svg>
        <div className={styles.donut__center}>
          <span>Total ventas</span>
          <AnimatedNumber value={total} format={compact} className={styles.donut__total} />
        </div>
      </div>
      <ul className={styles.donut__legend}>
        {arcs.map((a, i) => (
          <motion.li key={a.uuid} initial={reduce ? false : { opacity: 0, x: 8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.07 }}>
            <span className={styles.donut__dot} style={{ background: a.color }} />
            <span className={styles.donut__name} title={a.name}>
              {a.name}
            </span>
            <span className={styles.donut__share}>{a.share.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %</span>
            <strong className="nx-num">{formatMoney(a.total)}</strong>
          </motion.li>
        ))}
      </ul>
    </div>
  )
}
