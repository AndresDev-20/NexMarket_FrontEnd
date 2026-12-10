import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { SPRING, DURATION, EASE } from '../../motion'
import { focusFirstField } from '../../focusFirstField'
import styles from './Modal.module.css'

/**
 * Ventana modal accesible (foco atrapado, Esc, aria) con entrada en resorte.
 * @param {'sm'|'md'|'lg'} size
 */
export function Modal({ open, onOpenChange, title, description, icon, tone = 'default', size = 'md', footer, children, dismissible = true }) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div
                className={styles.overlay}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: DURATION.base, ease: EASE }}
              />
            </Dialog.Overlay>
            <div className={styles.viewport}>
              <Dialog.Content
                asChild
                forceMount
                onInteractOutside={(e) => !dismissible && e.preventDefault()}
                onOpenAutoFocus={focusFirstField}
                onEscapeKeyDown={(e) => !dismissible && e.preventDefault()}
              >
                <motion.div
                  className={cn(styles.modal, styles[`modal--${size}`])}
                  initial={{ opacity: 0, scale: 0.95, y: 12 }}
                  animate={{ opacity: 1, scale: 1, y: 0, transition: SPRING }}
                  exit={{ opacity: 0, scale: 0.97, y: 6, transition: { duration: DURATION.fast, ease: EASE } }}
                >
                  <header className={styles.modal__header}>
                    {icon && (
                      <motion.div className={cn(styles.modal__icon, styles[`modal__icon--${tone}`])} initial={{ scale: 0.6, rotate: -14, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 460, damping: 20, delay: 0.06 }}>
                        {icon}
                      </motion.div>
                    )}
                    <div className={styles.modal__titles}>
                      <Dialog.Title className={styles.modal__title}>{title}</Dialog.Title>
                      {description ? (
                        <Dialog.Description className={styles.modal__desc}>{description}</Dialog.Description>
                      ) : (
                        <Dialog.Description className="nx-sr-only">{title}</Dialog.Description>
                      )}
                    </div>
                    {dismissible && (
                      <Dialog.Close className={styles.modal__close} aria-label="Cerrar">
                        <X size={18} />
                      </Dialog.Close>
                    )}
                  </header>
                  {children && <div className={styles.modal__body}>{children}</div>}
                  {footer && <footer className={styles.modal__footer}>{footer}</footer>}
                </motion.div>
              </Dialog.Content>
            </div>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
