import { Fragment } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'motion/react'
import { ChevronRight } from 'lucide-react'
import { cn } from '../../../lib/cn'
import { EASE } from '../../motion'
import { AnimatedNumber } from '../AnimatedNumber/AnimatedNumber'
import { Skeleton } from '../Skeleton/Skeleton'
import styles from './ModuleHero.module.css'

/**
 * Portada de un módulo: fondo de marca con luces en movimiento y trama de circuito, título y cifras
 * animadas en tarjetas de vidrio. Solo anima transform/opacity y respeta prefers-reduced-motion.
 *
 * @param {object} p
 * @param {{label:string,to?:string}[]} p.breadcrumbs
 * @param {{ key:string, label:string, value?:number|null, format?:(n:number)=>string, icon:any, tone?:'blue'|'green'|'amber'|'violet'|'cyan', hint?:string }[]} p.stats
 *        value undefined = cargando (skeleton); null = no disponible (se oculta)
 */
export function ModuleHero({ icon: Icon, title, description, breadcrumbs, stats = [], actions }) {
  const reduce = useReducedMotion()
  const visible = stats.filter((s) => s.value !== null)
  return (
    <motion.header className={styles.hero} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, ease: EASE }}>
      {/* Fondo: luces de aurora que derivan despacio + trama de circuito + barrido de brillo */}
      <span className={styles.hero__bg} aria-hidden="true">
        <motion.span
          className={cn(styles.orb, styles['orb--a'])}
          animate={reduce ? undefined : { x: [0, 60, -20, 0], y: [0, 20, -10, 0], scale: [1, 1.12, 0.95, 1] }}
          transition={{ duration: 18, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span
          className={cn(styles.orb, styles['orb--b'])}
          animate={reduce ? undefined : { x: [0, -50, 30, 0], y: [0, -25, 15, 0], scale: [1, 0.9, 1.1, 1] }}
          transition={{ duration: 22, repeat: Infinity, ease: 'easeInOut' }}
        />
        <motion.span
          className={cn(styles.orb, styles['orb--c'])}
          animate={reduce ? undefined : { x: [0, 40, -30, 0], y: [0, -15, 25, 0] }}
          transition={{ duration: 26, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span className={styles.grid} />
        {!reduce && <motion.span className={styles.sweep} initial={{ x: '-120%' }} animate={{ x: '220%' }} transition={{ duration: 1.6, ease: EASE, delay: 0.25 }} />}
      </span>

      <div className={styles.hero__main}>
        <div className={styles.hero__titles}>
          {breadcrumbs?.length > 0 && (
            <nav aria-label="Migas de pan" className={styles.crumbs}>
              {breadcrumbs.map((b, i) => (
                <Fragment key={b.label}>
                  {i > 0 && <ChevronRight size={12} aria-hidden="true" />}
                  {b.to ? <Link to={b.to}>{b.label}</Link> : <span aria-current="page">{b.label}</span>}
                </Fragment>
              ))}
            </nav>
          )}
          <div className={styles.titleRow}>
            {Icon && (
              <motion.span className={styles.titleIcon} initial={{ scale: 0.6, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1 }} transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.1 }}>
                <Icon size={26} />
              </motion.span>
            )}
            <motion.h1 className={styles.title} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.4, ease: EASE, delay: 0.12 }}>
              {title}
            </motion.h1>
          </div>
          {description && (
            <motion.p className={styles.desc} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4, delay: 0.2 }}>
              {description}
            </motion.p>
          )}
        </div>
        {actions && <div className={styles.actions}>{actions}</div>}
      </div>

      {visible.length > 0 && (
        <motion.ul className={styles.stats} initial="initial" animate="animate" variants={{ animate: { transition: { staggerChildren: 0.07, delayChildren: 0.2 } } }}>
          {visible.map((s) => (
            <motion.li
              key={s.key}
              className={cn(styles.stat, styles[`stat--${s.tone ?? 'blue'}`])}
              variants={{ initial: { opacity: 0, y: 14, scale: 0.96 }, animate: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.4, ease: EASE } } }}
              whileHover={{ y: -4 }}
              title={s.hint}
            >
              <span className={styles.stat__icon}>
                <s.icon size={17} />
              </span>
              <span className={styles.stat__text}>
                {s.value === undefined ? (
                  <Skeleton width={56} height={26} radius={8} className={styles.stat__skeleton} />
                ) : (
                  <strong>{typeof s.value === 'number' ? <AnimatedNumber value={s.value} format={s.format} /> : s.value}</strong>
                )}
                <small>{s.label}</small>
              </span>
            </motion.li>
          ))}
        </motion.ul>
      )}
    </motion.header>
  )
}
