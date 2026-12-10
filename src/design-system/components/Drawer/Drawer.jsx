import * as Dialog from '@radix-ui/react-dialog'
import { AnimatePresence, motion } from 'motion/react'
import { X } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { DURATION, EASE } from '../../motion'
import styles from './Drawer.module.css'

/** Panel lateral (detalle, filtros, formularios rápidos). */
export function Drawer({ open, onOpenChange, title, description, side = 'right', width = 440, footer, children }) {
  const offset = side === 'right' ? '100%' : '-100%'
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <AnimatePresence>
        {open && (
          <Dialog.Portal forceMount>
            <Dialog.Overlay asChild forceMount>
              <motion.div className={styles.overlay} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: DURATION.base }} />
            </Dialog.Overlay>
            <Dialog.Content asChild forceMount>
              <motion.aside
                className={cn(styles.drawer, styles[`drawer--${side}`])}
                style={{ width: `min(${width}px, 100vw)` }}
                initial={{ x: offset }}
                animate={{ x: 0, transition: { type: 'spring', stiffness: 360, damping: 36 } }}
                exit={{ x: offset, transition: { duration: DURATION.base, ease: EASE } }}
              >
                <header className={styles.drawer__header}>
                  <div>
                    <Dialog.Title className={styles.drawer__title}>{title}</Dialog.Title>
                    <Dialog.Description className={description ? styles.drawer__desc : 'nx-sr-only'}>{description || title}</Dialog.Description>
                  </div>
                  <Dialog.Close className={styles.drawer__close} aria-label="Cerrar">
                    <X size={18} />
                  </Dialog.Close>
                </header>
                <div className={styles.drawer__body}>{children}</div>
                {footer && <footer className={styles.drawer__footer}>{footer}</footer>}
              </motion.aside>
            </Dialog.Content>
          </Dialog.Portal>
        )}
      </AnimatePresence>
    </Dialog.Root>
  )
}
