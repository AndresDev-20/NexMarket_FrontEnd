import { motion } from 'motion/react'
import { fadeUp, staggerContainer } from '../../../design-system/motion'
import styles from './SettingsSection.module.css'

/** Encabezado de una sección de configuración (título, ayuda, acción) + contenido escalonado. */
export function SettingsSection({ title, description, action, aside, children }) {
  return (
    <motion.section className={styles.section} variants={staggerContainer(0.05)} initial="initial" animate="animate">
      <motion.header className={styles.section__head} variants={fadeUp}>
        <div>
          <h2 className={styles.section__title}>{title}</h2>
          {description && <p className={styles.section__desc}>{description}</p>}
        </div>
        {action}
      </motion.header>
      {aside && <motion.div variants={fadeUp}>{aside}</motion.div>}
      <motion.div className={styles.section__body} variants={fadeUp}>
        {children}
      </motion.div>
    </motion.section>
  )
}

/** Aviso informativo dentro de una sección. */
export function Notice({ icon, tone = 'info', children }) {
  return (
    <div className={`${styles.notice} ${styles[`notice--${tone}`]}`} role="note">
      {icon}
      <div>{children}</div>
    </div>
  )
}
