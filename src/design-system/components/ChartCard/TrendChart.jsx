import { useId } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip as RTooltip, XAxis, YAxis } from 'recharts'
import styles from './ChartCard.module.css'

function ChartTooltip({ active, payload, label, formatValue }) {
  if (!active || !payload?.length) return null
  return (
    <div className={styles.tooltip}>
      <div className={styles.tooltip__label}>{label}</div>
      {payload.map((p) => (
        <div key={p.dataKey} className={styles.tooltip__row}>
          <span className={styles.tooltip__dot} style={{ background: p.color }} />
          <span>{p.name}</span>
          <strong className="nx-num">{formatValue(p.value)}</strong>
        </div>
      ))}
    </div>
  )
}

/**
 * Serie temporal de área con degradado de marca (Recharts). Archivo aparte para que Recharts
 * solo se descargue en las pantallas que dibujan gráficos.
 * @param {{ key:string, name:string, color?:string }[]} series
 */
export default function TrendChart({ data, xKey = 'label', series, formatValue = (v) => v, formatAxis = (v) => v }) {
  const gradId = useId().replace(/:/g, '')
  const palette = ['var(--nx-blue-600)', 'var(--nx-blue-300)', 'var(--nx-silver-500)']
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={s.key} id={`${gradId}-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color ?? palette[i]} stopOpacity={0.28} />
              <stop offset="100%" stopColor={s.color ?? palette[i]} stopOpacity={0} />
            </linearGradient>
          ))}
        </defs>
        <CartesianGrid stroke="var(--nx-border)" strokeDasharray="3 4" vertical={false} />
        <XAxis dataKey={xKey} tickLine={false} axisLine={false} tick={{ fill: 'var(--nx-text-subtle)', fontSize: 12 }} dy={6} />
        <YAxis tickLine={false} axisLine={false} width={64} tick={{ fill: 'var(--nx-text-subtle)', fontSize: 12 }} tickFormatter={formatAxis} />
        <RTooltip content={<ChartTooltip formatValue={formatValue} />} cursor={{ stroke: 'var(--nx-blue-300)', strokeDasharray: '4 4' }} />
        {series.map((s, i) => (
          <Area
            key={s.key}
            type="monotone"
            dataKey={s.key}
            name={s.name}
            stroke={s.color ?? palette[i]}
            strokeWidth={2.4}
            fill={`url(#${gradId}-${i})`}
            animationDuration={900}
            animationEasing="ease-out"
            activeDot={{ r: 5, strokeWidth: 2, stroke: '#fff' }}
          />
        ))}
      </AreaChart>
    </ResponsiveContainer>
  )
}
