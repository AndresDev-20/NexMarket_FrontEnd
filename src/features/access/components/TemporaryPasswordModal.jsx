import { useState } from 'react'
import { Check, Copy, KeyRound } from 'lucide-react'
import { Button, Modal, toast } from '../../../design-system'
import styles from '../pages/access.module.css'

/**
 * Muestra una contraseña temporal UNA sola vez (alta de usuario o restablecimiento), con botón para copiar.
 * @param {{ title:string, username:string, password:string }|null} result
 */
export function TemporaryPasswordModal({ result, onClose }) {
  const [copied, setCopied] = useState(false)
  if (!result) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.password)
      setCopied(true)
    } catch {
      toast.error('No se pudo copiar. Selecciónala y cópiala manualmente.')
    }
  }
  const close = () => {
    setCopied(false)
    onClose()
  }
  return (
    <Modal
      open
      onOpenChange={(o) => !o && close()}
      title={result.title}
      description="Entrega estos datos a la persona. La contraseña no se volverá a mostrar."
      icon={<KeyRound size={20} />}
      footer={<Button onClick={close}>Entendido</Button>}
      dismissible={false}
    >
      <div className={styles.secret}>
        <div>
          <span>Usuario</span>
          <strong>{result.username}</strong>
        </div>
        <div>
          <span>Contraseña temporal</span>
          <strong className={styles.secret__value} data-testid="temporary-password">
            {result.password}
          </strong>
        </div>
        <Button variant={copied ? 'subtle' : 'secondary'} size="sm" iconLeft={copied ? <Check /> : <Copy />} onClick={copy}>
          {copied ? 'Copiada' : 'Copiar contraseña'}
        </Button>
        <p>Deberá cambiarla en su primer ingreso.</p>
      </div>
    </Modal>
  )
}
