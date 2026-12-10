import { useEffect, useRef, useState } from 'react'
import { NavLink } from 'react-router-dom'
import { motion } from 'motion/react'
import { cn } from '../../../lib/cn'
import styles from './PillTabs.module.css'

/**
 * Pestañas de navegación tipo píldora flotante (secciones de un módulo). Se quedan fijas bajo la barra
 * superior al hacer scroll; la píldora activa se desliza entre secciones. Si no caben, se desplazan
 * horizontalmente y un desvanecido indica hacia qué lado hay más pestañas.
 *
 * @param {{ to:string, label:string, icon?:any, badge?:number|string }[]} items
 * @param {string} activeTo  ruta de la sección activa
 * @param {string} layoutId  único por módulo (para la animación de la píldora)
 */
export function PillTabs({ items, activeTo, layoutId, 'aria-label': ariaLabel }) {
  const listRef = useRef(null)
  const [edges, setEdges] = useState({ start: false, end: false })

  // Qué bordes tienen contenido oculto (para el desvanecido)
  useEffect(() => {
    const el = listRef.current
    if (!el) return undefined
    const update = () => setEdges({ start: el.scrollLeft > 4, end: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 })
    update()
    el.addEventListener('scroll', update, { passive: true })
    const ro = new ResizeObserver(update)
    ro.observe(el)
    return () => {
      el.removeEventListener('scroll', update)
      ro.disconnect()
    }
  }, [])

  // La pestaña activa siempre queda a la vista
  useEffect(() => {
    const list = listRef.current
    const el = list?.querySelector('[aria-current="page"]')
    if (el && list.scrollWidth > list.clientWidth) {
      list.scrollTo({ left: el.offsetLeft - list.clientWidth / 2 + el.clientWidth / 2, behavior: 'smooth' })
    }
  }, [activeTo])

  return (
    <div className={styles.wrap}>
      <nav className={cn(styles.bar, edges.start && styles['bar--start'], edges.end && styles['bar--end'])} aria-label={ariaLabel}>
        <div className={styles.list} ref={listRef}>
          {items.map((it) => {
            const active = it.to === activeTo
            const Icon = it.icon
            return (
              <NavLink key={it.to} to={it.to} end className={cn(styles.tab, active && styles['tab--active'])} aria-current={active ? 'page' : undefined}>
                {active && <motion.span layoutId={layoutId} className={styles.pill} transition={{ type: 'spring', stiffness: 460, damping: 36 }} />}
                {Icon && (
                  <span className={styles.tab__icon}>
                    <Icon size={16} />
                  </span>
                )}
                <span className={styles.tab__label}>{it.label}</span>
                {it.badge !== undefined && it.badge !== null && <span className={styles.tab__badge}>{it.badge}</span>}
              </NavLink>
            )
          })}
        </div>
      </nav>
    </div>
  )
}
