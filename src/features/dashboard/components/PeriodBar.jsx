import { motion } from 'motion/react'
import { CalendarDays, CalendarRange } from 'lucide-react'
import { cn } from '../../../lib/cn'
import styles from './Dash.module.css'

const QUICK_PERIODS = [
  { value: 'today', label: 'Hoy' },
  { value: 'yesterday', label: 'Ayer' },
  { value: '7d', label: '7 días' },
  { value: '30d', label: '30 días' },
  { value: 'month', label: 'Este mes' },
  { value: '12m', label: '12 meses' },
]

/** Selector de periodo: píldora que se desliza entre opciones + día y mes específicos. */
export function PeriodBar({ value, onChange, today }) {
  const currentMonth = today.slice(0, 7)
  const quickActive = (p) => p === value.period && (p !== 'month' || !value.month || value.month === currentMonth)
  return (
    <div className={styles.period}>
      <div className={styles.period__pills} role="radiogroup" aria-label="Periodo del tablero">
        {QUICK_PERIODS.map((p) => {
          const active = quickActive(p.value)
          return (
            <button key={p.value} type="button" role="radio" aria-checked={active} className={cn(styles.period__pill, active && styles['period__pill--active'])} onClick={() => onChange({ period: p.value })}>
              {active && <motion.span layoutId="dash-period" className={styles.period__bg} transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
              <span className={styles.period__label}>{p.label}</span>
            </button>
          )
        })}
      </div>
      <label className={cn(styles.period__field, value.period === 'day' && styles['period__field--active'])}>
        <CalendarDays size={15} />
        <span>Día</span>
        <input type="date" max={today} value={value.period === 'day' ? value.date : ''} onChange={(e) => e.target.value && onChange({ period: 'day', date: e.target.value })} />
      </label>
      <label className={cn(styles.period__field, value.period === 'month' && value.month && value.month !== currentMonth && styles['period__field--active'])}>
        <CalendarRange size={15} />
        <span>Mes</span>
        <input type="month" max={currentMonth} value={value.period === 'month' && value.month ? value.month : ''} onChange={(e) => e.target.value && onChange({ period: 'month', month: e.target.value })} />
      </label>
    </div>
  )
}
