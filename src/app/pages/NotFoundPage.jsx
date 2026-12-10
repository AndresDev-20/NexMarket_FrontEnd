import { Link } from 'react-router-dom'
import { Compass } from 'lucide-react'
import { Button, EmptyState } from '../../design-system'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={<Compass />}
      title="Esta página no existe"
      description="Puede que el enlace esté mal escrito o que la sección todavía no esté disponible."
      action={
        <Link to="/">
          <Button>Ir al inicio</Button>
        </Link>
      }
    />
  )
}
