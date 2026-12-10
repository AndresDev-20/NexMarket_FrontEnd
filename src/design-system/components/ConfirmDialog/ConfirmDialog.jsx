import { useId, useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import { Modal } from '../Modal/Modal'
import { Button } from '../Button/Button'
import { Field } from '../Field/Field'
import styles from './ConfirmDialog.module.css'

/**
 * Confirmación de operaciones críticas (anular, ajustar, cerrar caja).
 * Con `requireReason` exige escribir un motivo que se envía a auditoría (CLAUDE.md §11.3).
 */
export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = 'Confirmar',
  cancelLabel = 'Cancelar',
  tone = 'danger',
  requireReason = false,
  reasonLabel = 'Motivo',
  minReasonLength = 5,
  loading = false,
  onConfirm,
}) {
  const [reason, setReason] = useState('')
  const [touched, setTouched] = useState(false)
  const [wasOpen, setWasOpen] = useState(open)
  const formId = useId()

  // Cada vez que se abre, el motivo empieza vacío (ajuste de estado durante el render, sin efecto).
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setReason('')
      setTouched(false)
    }
  }

  const reasonOk = !requireReason || reason.trim().length >= minReasonLength
  const error = requireReason && touched && !reasonOk ? `Escribe un motivo de al menos ${minReasonLength} caracteres.` : undefined

  const submit = (e) => {
    e.preventDefault()
    setTouched(true)
    if (!reasonOk) return
    onConfirm?.(requireReason ? reason.trim() : undefined)
  }

  return (
    <Modal
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      description={description}
      tone={tone}
      size="sm"
      icon={<AlertTriangle size={20} />}
      dismissible={!loading}
      footer={
        <>
          <Button variant="secondary" onClick={() => onOpenChange?.(false)} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button type="submit" form={formId} variant={tone === 'danger' ? 'danger' : 'primary'} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={submit} noValidate>
        {requireReason && (
          <Field label={reasonLabel} required error={error}>
            {({ id, describedBy, invalid }) => (
              <textarea
                id={id}
                className={styles.reason}
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                onBlur={() => setTouched(true)}
                aria-invalid={invalid || undefined}
                aria-describedby={describedBy}
                placeholder="Explica por qué se realiza esta operación"
                maxLength={500}
              />
            )}
          </Field>
        )}
      </form>
    </Modal>
  )
}
