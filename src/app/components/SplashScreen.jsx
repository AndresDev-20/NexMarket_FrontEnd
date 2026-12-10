import { motion } from 'motion/react'
import { Logo } from '../../design-system'
import styles from './SplashScreen.module.css'

/** Pantalla de arranque mientras se recupera la sesión. */
export function SplashScreen() {
  return (
    <div className={styles.splash} role="status" aria-label="Cargando NexMarket">
      <motion.div className={styles.splash__mark} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.4 }}>
        <span className={styles.splash__halo} aria-hidden="true" />
        <Logo variant="mark" height={64} alt="" />
      </motion.div>
      <div className={styles.splash__bar} aria-hidden="true">
        <span />
      </div>
    </div>
  )
}
