import { cn } from '../../../lib/cn'
import styles from './Skeleton.module.css'

/** Bloque de carga con shimmer (se mueve con transform, no con background-position). */
export function Skeleton({ width = '100%', height = 14, radius, circle = false, className, style }) {
  return (
    <span
      className={cn(styles.skeleton, circle && styles['skeleton--circle'], className)}
      style={{ width, height: circle ? width : height, borderRadius: radius, ...style }}
      aria-hidden="true"
    />
  )
}

export function SkeletonText({ lines = 3, className }) {
  return (
    <div className={cn(styles.text, className)} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} width={i === lines - 1 ? '62%' : '100%'} />
      ))}
    </div>
  )
}
