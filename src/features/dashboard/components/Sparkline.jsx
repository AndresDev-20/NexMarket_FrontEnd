import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import styles from './Dash.module.css'

/** Minigráfica SVG (sin Recharts): la línea se dibuja al entrar y el área aparece con un degradado. */
export function Sparkline({ values, color = 'var(--nx-blue-600)', delay = 0 }) {
  const reduce = useReducedMotion()
  const id = useId().replace(/:/g, '')
  const pts = values.length > 1 ? values : [0, ...values, 0]
  const max = Math.max(...pts)
  const min = Math.min(0, ...pts)
  const span = max - min || 1
  const xy = pts.map((v, i) => [(i / (pts.length - 1)) * 100, 30 - ((v - min) / span) * 26])
  // Curva suave (Catmull-Rom → Bézier) para que se vea fluida como en un SaaS premium
  let d = `M${xy[0][0]},${xy[0][1]}`
  for (let i = 0; i < xy.length - 1; i += 1) {
    const [x0, y0] = xy[i - 1] ?? xy[i]
    const [x1, y1] = xy[i]
    const [x2, y2] = xy[i + 1]
    const [x3, y3] = xy[i + 2] ?? xy[i + 1]
    d += ` C${x1 + (x2 - x0) / 6},${y1 + (y2 - y0) / 6} ${x2 - (x3 - x1) / 6},${y2 - (y3 - y1) / 6} ${x2},${y2}`
  }
  const flat = max === min
  return (
    <svg className={styles.spark} viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {!flat && (
        <motion.path d={`${d} L100,32 L0,32 Z`} fill={`url(#${id})`} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.35, duration: 0.6 }} />
      )}
      <motion.path
        d={d}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        vectorEffect="non-scaling-stroke"
        strokeOpacity={flat ? 0.35 : 1}
        initial={reduce ? false : { pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ delay, duration: 1.1, ease: [0.2, 0.8, 0.2, 1] }}
      />
    </svg>
  )
}
