import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Minus } from 'lucide-react'
import { AnimatedNumber } from '../../../design-system'
import { fadeUp } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { Sparkline } from './Sparkline'
import styles from './Dash.module.css'

const TONE = { primary: 'var(--nx-blue-600)', success: 'var(--nx-success)', warning: 'var(--nx-warning)', danger: 'var(--nx-danger)', info: 'var(--nx-info)', night: 'var(--nx-night-800)' }

/** Cambio frente al periodo anterior: verde si es bueno para el negocio, rojo si no. */
function Delta({ pct, positiveIsGood = true, label }) {
  if (pct === null || pct === undefined) return null
  const v = Number(pct)
  const good = v === 0 ? null : v > 0 === positiveIsGood
  const Icon = v > 0 ? ArrowUpRight : v < 0 ? ArrowDownRight : Minus
  return (
    <span className={cn(styles.delta, good === true && styles['delta--good'], good === false && styles['delta--bad'])} title={label}>
      <Icon size={14} />
      {Math.abs(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %
    </span>
  )
}

/** Tarjeta grande de indicador: ícono, variación, cifra que cuenta y minigráfica que se dibuja. */
export function StatCard({ icon, label, value, format, hint, tone = 'primary', delta, spark, index = 0 }) {
  return (
    <motion.article className={styles.stat} variants={fadeUp} style={{ '--tone': TONE[tone] }} whileHover={{ y: -3 }} transition={{ type: 'spring', stiffness: 400, damping: 30 }}>
      <span className={styles.stat__glow} aria-hidden="true" />
      <header className={styles.stat__top}>
        <span className={styles.stat__icon}>{icon}</span>
        {delta && <Delta {...delta} />}
      </header>
      <p className={styles.stat__label}>{label}</p>
      <AnimatedNumber value={value} format={format} className={styles.stat__value} />
      {hint && <p className={styles.stat__hint}>{hint}</p>}
      {spark && spark.length > 0 && (
        <div className={styles.stat__spark}>
          <Sparkline values={spark} color={TONE[tone]} delay={0.25 + index * 0.06} />
        </div>
      )}
    </motion.article>
  )
}

/** Tarjeta pequeña de operación pendiente; lleva con un clic al módulo. */
export function OpsCard({ icon, label, value, hint, to, alert }) {
  const body = (
    <>
      <span className={styles.ops__icon}>{icon}</span>
      <span className={styles.ops__body}>
        <span className={styles.ops__label}>{label}</span>
        <strong className={cn('nx-num', styles.ops__value)}>{value}</strong>
        {hint && <span className={styles.ops__hint}>{hint}</span>}
      </span>
      {to && <ArrowRight className={styles.ops__go} size={16} />}
    </>
  )
  return (
    <motion.div variants={fadeUp} className={styles.opsWrap}>
      {to ? (
        <Link to={to} className={cn(styles.ops, alert && styles['ops--alert'])}>
          {body}
        </Link>
      ) : (
        <div className={cn(styles.ops, alert && styles['ops--alert'])}>{body}</div>
      )}
    </motion.div>
  )
}
