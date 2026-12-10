import { Toaster as SonnerToaster } from 'sonner'
import styles from './Toaster.module.css'

/** Notificaciones (sonner) con el estilo de NexMarket. Usar `toast` desde 'sonner'. */
export function Toaster() {
  return (
    <SonnerToaster
      position="bottom-right"
      closeButton
      richColors={false}
      duration={4500}
      gap={10}
      toastOptions={{
        classNames: {
          toast: styles.toast,
          title: styles.toast__title,
          description: styles.toast__desc,
          success: styles['toast--success'],
          error: styles['toast--error'],
          warning: styles['toast--warning'],
          info: styles['toast--info'],
          closeButton: styles.toast__close,
        },
      }}
    />
  )
}
