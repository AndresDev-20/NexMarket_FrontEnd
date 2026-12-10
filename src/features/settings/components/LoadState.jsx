import { ErrorState, Skeleton } from '../../../design-system'
import { toApiError } from '../../../lib/http'

/** Carga / error estándar para las secciones de configuración. Devuelve null cuando hay datos. */
export function LoadState({ query, rows = 3 }) {
  if (query.isLoading) {
    return (
      <div style={{ display: 'grid', gap: 12 }} aria-busy="true">
        {Array.from({ length: rows }, (_, i) => (
          <Skeleton key={i} height={i === 0 ? 120 : 56} radius={14} />
        ))}
      </div>
    )
  }
  if (query.isError) {
    const e = toApiError(query.error)
    return <ErrorState message={e.message} requestId={e.requestId} onRetry={() => query.refetch()} />
  }
  return null
}
