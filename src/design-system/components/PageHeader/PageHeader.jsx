import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { EASE } from '../../motion'
import styles from './PageHeader.module.css'

/**
 * Encabezado de página con migas de pan, título, descripción y acciones.
 * @param {{label:string,to?:string}[]} breadcrumbs
 */
export function PageHeader({ title, description, eyebrow, breadcrumbs, actions, children }) {
  return (
    <header className={styles.header}>
      {breadcrumbs?.length > 0 && (
        <nav aria-label="Migas de pan" className={styles.header__crumbs}>
          {breadcrumbs.map((b, i) => (
            <Fragment key={b.label}>
              {i > 0 && <ChevronRight size={13} aria-hidden="true" />}
              {b.to ? <Link to={b.to}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
            </Fragment>
          ))}
        </nav>
      )}
      <div className={styles.header__row}>
        <motion.div
          className={styles.header__titles}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.32, ease: EASE }}
        >
          {eyebrow && <div className={styles.header__eyebrow}>{eyebrow}</div>}
          <h1 className={styles.header__title}>{title}</h1>
          {description && <p className={styles.header__desc}>{description}</p>}
        </motion.div>
        {actions && (
          <motion.div
            className={styles.header__actions}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, delay: 0.06, ease: EASE }}
          >
            {actions}
          </motion.div>
        )}
      </div>
      {children}
    </header>
  )
}
