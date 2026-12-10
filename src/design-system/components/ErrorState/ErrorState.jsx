import { RefreshCw, TriangleAlert } from 'lucide-react'
import { Button } from '../Button/Button'
import { cn } from '../../../lib/cn'
import styles from './ErrorState.module.css'

/** Estado de error con reintento. Muestra el requestId para soporte. */
export function ErrorState({ title = 'No pudimos cargar esta información', message, requestId, onRetry, compact = false, className }) {
  return (
    <div className={cn(styles.error, compact && styles['error--compact'], className)} role="alert">
      <div className={styles.error__icon}>
        <TriangleAlert size={22} />
      </div>
      <h3 className={styles.error__title}>{title}</h3>
      {message && <p className={styles.error__msg}>{message}</p>}
      {requestId && <p className={styles.error__ref}>Referencia: {requestId}</p>}
      {onRetry && (
        <Button variant="secondary" size="sm" iconLeft={<RefreshCw />} onClick={onRetry} className={styles.error__action}>
          Reintentar
        </Button>
      )}
    </div>
  )
}
