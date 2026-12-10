import { useCallback, useEffect, useState } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../../features/auth/AuthContext'
import { motion } from 'motion/react'
import { prefs } from '../../lib/session'
import { pageVariants } from '../../design-system/motion'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'
import { CommandPalette } from './CommandPalette'
import { SupportBanner } from './SupportBanner'
import { OrdersWatcher } from './OrdersWatcher'
import { Particles } from '../../features/seasons/Particles'
import { WelcomeIntro } from '../../features/seasons/WelcomeIntro'
import styles from './AppLayout.module.css'

export function AppLayout() {
  const { user } = useAuth()
  // Cambio de contraseña obligatorio: pantalla completa, sin menú (RequireAuth ya bloquea las demás rutas).
  if (user?.mustChangePassword) return <Outlet />
  return <Shell />
}

function Shell() {
  const location = useLocation()
  const { can } = useAuth()
  const [collapsed, setCollapsed] = useState(() => prefs.get('sidebar.collapsed', false))
  const [mobileOpen, setMobileOpen] = useState(false)
  const [paletteOpen, setPaletteOpen] = useState(false)

  const toggleCollapsed = useCallback(() => {
    setCollapsed((c) => {
      prefs.set('sidebar.collapsed', !c)
      return !c
    })
  }, [])

  // Ctrl/Cmd + K abre la paleta de comandos desde cualquier pantalla
  useEffect(() => {
    const onKey = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setPaletteOpen((o) => !o)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div className={styles.layout} data-collapsed={collapsed || undefined}>
      <a href="#contenido" className={styles.layout__skip}>
        Saltar al contenido
      </a>
      <Sidebar
        collapsed={collapsed}
        onToggleCollapsed={toggleCollapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onOpenPalette={() => setPaletteOpen(true)}
      />
      <div className={styles.layout__main}>
        <Topbar onOpenMenu={() => setMobileOpen(true)} onOpenPalette={() => setPaletteOpen(true)} />
        <main id="contenido" className={styles.layout__content} tabIndex={-1}>
          <SupportBanner />
          {/* Transición de entrada por sección de primer nivel: navegar dentro de Configuración
              no remonta el layout de la sección (su menú anima el indicador). */}
          <motion.div key={location.pathname.split('/')[1] || 'inicio'} variants={pageVariants} initial="initial" animate="animate">
            <Outlet />
          </motion.div>
        </main>
      </div>
      <Particles />
      <WelcomeIntro />
      {can({ permission: 'orders.charge' }) && <OrdersWatcher />}
      <CommandPalette open={paletteOpen} onOpenChange={setPaletteOpen} />
    </div>
  )
}
