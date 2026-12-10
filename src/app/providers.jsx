import { QueryClientProvider } from '@tanstack/react-query'
import { MotionConfig } from 'motion/react'
import { Toaster, TooltipProvider } from '../design-system'
import { AuthProvider } from '../features/auth/AuthProvider'
import { SeasonProvider } from '../features/seasons/SeasonProvider'

/** Proveedores globales. MotionConfig respeta prefers-reduced-motion en toda la app (CLAUDE.md §11.4). */
export function AppProviders({ queryClient, children }) {
  return (
    <QueryClientProvider client={queryClient}>
      <MotionConfig reducedMotion="user">
        <TooltipProvider>
          <AuthProvider>
            <SeasonProvider>{children}</SeasonProvider>
          </AuthProvider>
          <Toaster />
        </TooltipProvider>
      </MotionConfig>
    </QueryClientProvider>
  )
}
