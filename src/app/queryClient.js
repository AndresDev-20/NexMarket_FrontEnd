import { QueryClient } from '@tanstack/react-query'

export function createQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        refetchOnWindowFocus: false,
        // No reintentar errores de negocio (4xx): solo fallos de red o servidor.
        retry: (count, err) => {
          const status = err?.response?.status
          if (status && status < 500) return false
          return count < 2
        },
      },
      mutations: { retry: false },
    },
  })
}
