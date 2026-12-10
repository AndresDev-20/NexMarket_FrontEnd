import { useId, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert, ShieldAlert, User } from 'lucide-react'
import { Button, Input, Modal, PinInput } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { toApiError } from '../../../lib/http'
import { useGrantAuthorization } from '../api/access.api'
import { AUTHORIZATION_LABELS } from '../labels'
import styles from './SupervisorAuthorizationDialog.module.css'

/**
 * Autorización de supervisor "en caliente" (CLAUDE.md §8.7). El supervisor digita su usuario y PIN
 * en el equipo del cajero; el resultado es un token de un solo uso (2 min) que la operación envía.
 * La usará el POS desde F11; se puede probar en Sistema de diseño.
 * @param {object} p { open, onOpenChange, action, pct?, amount?, summary?, onAuthorized(result) }
 */
export function SupervisorAuthorizationDialog({ open, onOpenChange, action, pct, amount, summary, onAuthorized }) {
  const formId = useId()
  const grant = useGrantAuthorization()
  const [username, setUsername] = useState('')
  const [pin, setPin] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const [shake, setShake] = useState(0)

  const close = (o) => {
    if (!o) {
      setUsername('')
      setPin('')
      setReason('')
      setError(null)
      grant.reset()
    }
    onOpenChange(o)
  }

  const submit = async (e) => {
    e?.preventDefault()
    if (!username.trim() || pin.length !== 6) {
      setError('Escribe el usuario de quien autoriza y su PIN de 6 dígitos.')
      setShake((s) => s + 1)
      return
    }
    setError(null)
    try {
      const result = await grant.mutateAsync({
        action,
        username: username.trim().toLowerCase(),
        pin,
        ...(pct !== undefined && { pct: String(pct) }),
        ...(amount !== undefined && { amount: String(amount) }),
        ...(reason.trim() && { reason: reason.trim() }),
      })
      onAuthorized?.(result)
      close(false)
    } catch (err) {
      const apiError = toApiError(err)
      setError(apiError.code === 'PIN_LOCKED' ? 'Ese PIN está bloqueado por intentos fallidos. Espera 15 minutos o pide a otro supervisor.' : apiError.message)
      setPin('')
      setShake((s) => s + 1)
    }
  }

  return (
    <Modal
      open={open}
      onOpenChange={close}
      tone="warning"
      icon={<ShieldAlert size={20} />}
      title="Se necesita autorización"
      description="Un supervisor debe aprobar esta operación con su usuario y PIN. Queda registrado quién autorizó."
      footer={
        <>
          <Button variant="secondary" onClick={() => close(false)} disabled={grant.isPending}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={grant.isPending}>
            Autorizar
          </Button>
        </>
      }
    >
      <form id={formId} className={styles.form} onSubmit={submit} noValidate>
        <div className={styles.op}>
          <span>{AUTHORIZATION_LABELS[action] ?? action}</span>
          {pct !== undefined && <strong className="nx-num">{Number(pct).toLocaleString('es-CO')} %</strong>}
          {summary && <small>{summary}</small>}
        </div>
        <AnimatePresence>
          {error && (
            <motion.div key={shake} className={styles.alert} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0, x: [0, -8, 8, -5, 5, 0] }} exit={{ opacity: 0 }} transition={{ duration: 0.4, ease: EASE }}>
              <CircleAlert size={17} />
              <span>{error}</span>
            </motion.div>
          )}
        </AnimatePresence>
        <Input label="Usuario de quien autoriza" autoComplete="off" autoFocus iconLeft={<User size={17} />} value={username} onChange={(e) => setUsername(e.target.value)} />
        <PinInput label="PIN" value={pin} onChange={setPin} />
        <Input label="Motivo (opcional)" placeholder="Cliente frecuente" value={reason} onChange={(e) => setReason(e.target.value)} />
      </form>
    </Modal>
  )
}
