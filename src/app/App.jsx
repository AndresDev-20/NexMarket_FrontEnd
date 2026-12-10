import { useState } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { AppProviders } from './providers'
import { createQueryClient } from './queryClient'
import { AppRoutes } from './AppRoutes'

export default function App() {
  const [queryClient] = useState(createQueryClient)
  return (
    <BrowserRouter>
      <AppProviders queryClient={queryClient}>
        <AppRoutes />
      </AppProviders>
    </BrowserRouter>
  )
}
