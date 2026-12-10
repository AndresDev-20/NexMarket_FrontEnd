import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { LifeBuoy, LogOut } from 'lucide-react'
import { Button, ConfirmDialog, toast } from '../../design-system'
import { EASE } from '../../design-system/motion'
import { formatDateTime } from '../../lib/format'
import { toApiError } from '../../lib/http'
import { useAuth } from '../../features/auth/AuthContext'
import styles from './SupportBanner.module.css'

/**
 * Franja visible mientras el soporte Nexoon opera dentro de una empresa (BR-SUP-001/002):
 * deja claro en qué empresa se está, por qué y hasta cuándo, y permite terminar la sesión.
 */
export function SupportBanner() {
  const { support, endSupport } = useAuth()
  const navigate = useNavigate()
  const [confirming, setConfirming] = useState(false)
  const [pending, setPending] = useState(false)
  if (!support) return null

  const end = async () => {
    setPending(true)
    try {
      await endSupport()
      toast.success('Sesión de soporte terminada', { description: 'Todo lo que hiciste quedó registrado en la auditoría.' })
      navigate('/plataforma/empresas')
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setPending(false)
      setConfirming(false)
    }
  }

  return (
    <motion.div className={styles.banner} role="status" initial={{ y: -12, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.3, ease: EASE }}>
      <span className={styles.banner__icon}>
        <LifeBuoy size={16} />
      </span>
      <p className={styles.banner__text}>
        <strong>Sesión de soporte en {support.companyName}</strong>
        <span>
          Vence {formatDateTime(support.expiresAt)} · Motivo: {support.reason}
        </span>
      </p>
      <Button size="sm" variant="secondary" iconLeft={<LogOut />} onClick={() => setConfirming(true)}>
        Terminar soporte
      </Button>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone="warning"
        title="¿Terminar la sesión de soporte?"
        description={`Saldrás de ${support.companyName} y volverás a la consola de Nexoon.`}
        confirmLabel="Terminar soporte"
        loading={pending}
        onConfirm={end}
      />
    </motion.div>
  )
}
