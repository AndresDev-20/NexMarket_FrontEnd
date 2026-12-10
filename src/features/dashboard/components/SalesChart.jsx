import { useId } from 'react'
import { Area, ComposedChart, CartesianGrid, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { compact } from '../../reports/labels'
import { formatMoney } from '../../../lib/format'
import styles from './Dash.module.css'

function Tip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return (
    <div className={styles.tip}>
      <div className={styles.tip__label}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className={styles.tip__row}>
          <span className={styles.tip__dot} style={{ background: p.color }} />
          <span>{p.name}</span>
          <strong className="nx-num">{formatMoney(p.value)}</strong>
        </div>
      ))}
    </div>
  )
}

/** Gráfica principal: ventas (área azul), utilidad bruta (área noche) y periodo anterior (línea punteada). Carga diferida. */
export default function SalesChart({ data, showProfit }) {
  const id = useId().replace(/:/g, '')
  return (
    <ResponsiveContainer width="100%" height="100%">
      <ComposedChart data={data} margin={{ top: 10, right: 6, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`${id}-s`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nx-blue-600)" stopOpacity={0.34} />
            <stop offset="100%" stopColor="var(--nx-blue-600)" stopOpacity={0} />
          </linearGradient>
          <linearGradient id={`${id}-p`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--nx-night-800)" stopOpacity={0.26} />
            <stop offset="100%" stopColor="var(--nx-night-800)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="var(--nx-border)" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fill: 'var(--nx-text-subtle)', fontSize: 12 }} dy={6} minTickGap={18} />
        <YAxis tickLine={false} axisLine={false} width={70} tick={{ fill: 'var(--nx-text-subtle)', fontSize: 12 }} tickFormatter={compact} />
        <Tooltip content={<Tip />} cursor={{ stroke: 'var(--nx-blue-300)', strokeDasharray: '4 4' }} />
        <Line type="monotone" dataKey="previous" name="Periodo anterior" stroke="var(--nx-silver-500)" strokeWidth={1.6} strokeDasharray="5 5" dot={false} animationDuration={900} />
        <Area type="monotone" dataKey="sales" name="Ventas" stroke="var(--nx-blue-600)" strokeWidth={2.6} fill={`url(#${id}-s)`} animationDuration={1100} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />
        {showProfit && <Area type="monotone" dataKey="grossProfit" name="Utilidad bruta" stroke="var(--nx-night-800)" strokeWidth={2.2} fill={`url(#${id}-p)`} animationDuration={1300} activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }} />}
      </ComposedChart>
    </ResponsiveContainer>
  )
}
