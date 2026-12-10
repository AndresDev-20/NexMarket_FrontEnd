import { motion } from 'motion/react'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { fadeUp } from '../../motion'
import { AnimatedNumber } from '../AnimatedNumber/AnimatedNumber'
import styles from './KpiCard.module.css'

/**
 * Indicador clave. Sin `value` muestra un estado "pendiente" honesto (nunca cifras inventadas).
 * @param {number|string|null} value
 * @param {{ value:number, label?:string, positiveIsGood?:boolean }} [delta]  variación vs periodo equivalente
 */
export function KpiCard({ label, value, format, icon, tone = 'primary', delta, hint, pendingText = 'Sin datos aún', pendingBadge }) {
  const pending = value === null || value === undefined
  const up = delta && delta.value >= 0
  const good = delta && (delta.positiveIsGood === false ? !up : up)

  return (
    <motion.article className={cn(styles.kpi, pending && styles['kpi--pending'])} variants={fadeUp}>
      <div className={styles.kpi__top}>
        <span className={styles.kpi__label}>{label}</span>
        {icon && <span className={cn(styles.kpi__icon, styles[`kpi__icon--${tone}`])}>{icon}</span>}
      </div>

      <div className={styles.kpi__value}>
        {pending ? <span className={styles.kpi__dash}>—</span> : <AnimatedNumber value={value} format={format} />}
      </div>

      <div className={styles.kpi__foot}>
        {pending ? (
          <>
            <span className={styles.kpi__hint}>{hint ?? pendingText}</span>
            {pendingBadge && <span className={styles.kpi__soon}>{pendingBadge}</span>}
          </>
        ) : (
          <>
            {delta && (
              <span className={cn(styles.kpi__delta, good ? styles['kpi__delta--good'] : styles['kpi__delta--bad'])}>
                {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
                {Math.abs(delta.value).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %
              </span>
            )}
            {(delta?.label || hint) && <span className={styles.kpi__hint}>{delta?.label ?? hint}</span>}
          </>
        )}
      </div>
      <span className={styles.kpi__glow} aria-hidden="true" />
    </motion.article>
  )
}
