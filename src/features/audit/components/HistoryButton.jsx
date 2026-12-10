import { useNavigate } from 'react-router-dom'
import { History } from 'lucide-react'
import { Button } from '../../../design-system'
import { useAuth } from '../../auth/AuthContext'
import { AUDIT_RULE } from '../labels'

/** «Ver historial»: abre la auditoría filtrada por este registro (solo con permiso de auditoría). */
export function HistoryButton({ entityType, entityId, label, onBeforeNavigate }) {
  const { can } = useAuth()
  const navigate = useNavigate()
  if (!entityId || !can(AUDIT_RULE)) return null
  const go = () => {
    onBeforeNavigate?.()
    const sp = new URLSearchParams({ p: 'all', et: entityType, eid: entityId, ...(label && { ref: label }) })
    navigate(`/auditoria?${sp}`)
  }
  return (
    <Button variant="ghost" iconLeft={<History />} onClick={go}>
      Ver historial
    </Button>
  )
}
