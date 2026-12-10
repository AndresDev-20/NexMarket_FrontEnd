import { lazy, Suspense } from 'react'
import { Card } from '../Card/Card'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './ChartCard.module.css'

const LazyTrendChart = lazy(() => import('./TrendChart'))

/** Tarjeta para gráficos: título, acciones y alto fijo para evitar saltos de layout. */
export function ChartCard({ title, description, actions, height = 280, children, animated = true }) {
  return (
    <Card title={title} description={description} actions={actions} animated={animated}>
      <div className={styles.chart} style={{ height }}>
        {children}
      </div>
    </Card>
  )
}

/** Gráfico de tendencia con carga diferida de Recharts. */
export function TrendChart(props) {
  return (
    <Suspense fallback={<Skeleton height="100%" radius={12} />}>
      <LazyTrendChart {...props} />
    </Suspense>
  )
}
