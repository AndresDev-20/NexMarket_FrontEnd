import { Outlet, useLocation } from 'react-router-dom'
import { motion } from 'motion/react'
import { ModuleHero, PillTabs } from '../../design-system'
import { EASE } from '../../design-system/motion'

/**
 * Esqueleto común de los módulos con secciones (Configuración, Usuarios, Productos…):
 * portada de marca con cifras + pestañas píldora fijas + contenido a todo el ancho con transición.
 * @param {{ to:string, label:string, icon:any }[]} sections  ya filtradas por permiso
 */
export function ModuleLayout({ icon, title, description, breadcrumbs, stats, actions, sections, layoutId, navLabel }) {
  const { pathname } = useLocation()
  const current = pathname.replace(/\/$/, '')
  return (
    <>
      <ModuleHero icon={icon} title={title} description={description} breadcrumbs={breadcrumbs} stats={stats} actions={actions} />
      {sections.length > 1 && <PillTabs items={sections} activeTo={current} layoutId={layoutId} aria-label={navLabel} />}
      <motion.div key={current} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0, transition: { duration: 0.3, ease: EASE } }}>
        <Outlet />
      </motion.div>
    </>
  )
}
