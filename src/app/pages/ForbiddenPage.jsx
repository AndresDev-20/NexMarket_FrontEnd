import { Link } from 'react-router-dom'
import { Lock } from 'lucide-react'
import { Button, EmptyState } from '../../design-system'

export function ForbiddenPage() {
  return (
    <EmptyState
      icon={<Lock />}
      title="No tienes acceso a esta sección"
      description="Si crees que deberías verla, pide a un administrador de tu empresa que revise tus permisos."
      action={
        <Link to="/">
          <Button variant="secondary">Volver al inicio</Button>
        </Link>
      }
    />
  )
}
