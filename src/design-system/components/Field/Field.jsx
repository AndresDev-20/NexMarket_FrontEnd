import { useId } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CircleAlert } from 'lucide-react'
import { cn } from '../../../lib/cn'
import styles from './Field.module.css'

/**
 * Envoltorio accesible de un control: etiqueta, ayuda y error ligados por id.
 * `children` recibe { id, describedBy, invalid }.
 */
export function Field({ label, hint, error, required, className, children, action }) {
  const id = useId()
  const hintId = hint ? `${id}-hint` : undefined
  const errorId = error ? `${id}-error` : undefined
  const describedBy = [hintId, errorId].filter(Boolean).join(' ') || undefined

  return (
    <div className={cn(styles.field, className)}>
      {(label || action) && (
        <div className={styles.field__top}>
          {label && (
            <label htmlFor={id} className={styles.field__label}>
              {label}
              {required && <span className={styles.field__required} aria-hidden="true">*</span>}
            </label>
          )}
          {action}
        </div>
      )}
      {children({ id, describedBy, invalid: Boolean(error) })}
      <AnimatePresence initial={false} mode="wait">
        {error ? (
          <motion.p
            key="error"
            id={errorId}
            className={cn(styles.field__message, styles['field__message--error'])}
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16 }}
          >
            <CircleAlert size={14} aria-hidden="true" />
            {error}
          </motion.p>
        ) : hint ? (
          <motion.p key="hint" id={hintId} className={styles.field__message} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
            {hint}
          </motion.p>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
