import { NavLink, useLocation } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowUpRight, ChevronsLeft, ChevronsRight, Search, X } from 'lucide-react'
import { cn } from '../../lib/cn'
import { initials } from '../../lib/format'
import { Logo, Tooltip } from '../../design-system'
import { useAuth } from '../../features/auth/AuthContext'
import { visibleNavigation } from '../navigation'
import { usePendingOrdersCount } from '../../features/orders/api/orders.api'
import styles from './Sidebar.module.css'
import { SeasonScene } from '../../features/seasons/SeasonScene'

/** Contador en vivo de pedidos esperando en la caja (misma consulta que el aviso con sonido de AppLayout). */
function OrdersBadge({ collapsed }) {
  const count = usePendingOrdersCount(true).data?.count ?? 0
  return (
    <AnimatePresence>
      {count > 0 && (
        <motion.span
          key="badge"
          className={cn(styles.item__badge, collapsed && styles['item__badge--dot'])}
          initial={{ scale: 0.4, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.4, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 520, damping: 26 }}
          aria-label={`${count} ${count === 1 ? 'pedido esperando' : 'pedidos esperando'}`}
        >
          {collapsed ? null : count > 99 ? '99+' : count}
        </motion.span>
      )}
    </AnimatePresence>
  )
}

function NavItem({ item, collapsed, active, onNavigate }) {
  const Icon = item.icon
  const content = (
    <>
      {active && <motion.span layoutId="sidebar-active" className={styles.item__active} transition={{ type: 'spring', stiffness: 520, damping: 40 }} />}
      <Icon className={styles.item__icon} size={19} aria-hidden="true" />
      <span className={styles.item__label}>{item.label}</span>
      {!item.to && <span className={styles.item__soon}>Pronto</span>}
      {item.badge === 'orders' && <OrdersBadge collapsed={collapsed} />}
    </>
  )

  if (!item.to) {
    return (
      <Tooltip content={collapsed ? `${item.label} · próximamente (${item.phase})` : `Disponible en la fase ${item.phase}`} side="right">
        <span className={cn(styles.item, styles['item--disabled'])} aria-disabled="true" tabIndex={0}>
          {content}
        </span>
      </Tooltip>
    )
  }

  return (
    <Tooltip content={collapsed ? item.label : null} side="right">
      <NavLink to={item.to} end={item.end} className={cn(styles.item, active && styles['item--active'])} onClick={onNavigate}>
        {content}
      </NavLink>
    </Tooltip>
  )
}

export function Sidebar({ collapsed, onToggleCollapsed, mobileOpen, onCloseMobile, onOpenPalette }) {
  const { can, company, branch, user } = useAuth()
  const { pathname } = useLocation()
  const groups = visibleNavigation(can)
  const isActive = (item) => item.to && (item.end ? pathname === item.to : pathname.startsWith(item.to))

  return (
    <>
      <AnimatePresence>
        {mobileOpen && (
          <motion.div className={styles.backdrop} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onCloseMobile} aria-hidden="true" />
        )}
      </AnimatePresence>

      <aside className={cn(styles.sidebar, collapsed && styles['sidebar--collapsed'], mobileOpen && styles['sidebar--open'])} aria-label="Menú lateral">
        <div className={styles.sidebar__circuit} aria-hidden="true" />

        <div className={styles.sidebar__brand}>
          {/* Decisión del usuario (10/12/2026): el logotipo abre el sistema en otra pestaña (p. ej. consultar sin dejar el POS) */}
          <Tooltip content="Abrir NexMarket en otra pestaña" side="right">
            <a className={styles.sidebar__logo} href="/" target="_blank" rel="noopener" aria-label="Abrir NexMarket en otra pestaña">
              {collapsed ? <Logo variant="mark" height={34} alt="" /> : <Logo variant="horizontal-dark" height={30} alt="" />}
              {!collapsed && <ArrowUpRight className={styles.sidebar__logoArrow} size={14} aria-hidden="true" />}
            </a>
          </Tooltip>
          <button type="button" className={styles.sidebar__closeMobile} onClick={onCloseMobile} aria-label="Cerrar menú">
            <X size={18} />
          </button>
        </div>

        <Tooltip content={collapsed ? 'Buscar (Ctrl + K)' : null} side="right">
          <button type="button" className={styles.sidebar__search} onClick={onOpenPalette}>
            <Search size={16} aria-hidden="true" />
            <span className={styles.sidebar__searchLabel}>Buscar…</span>
            <kbd className={styles.sidebar__kbd}>Ctrl K</kbd>
          </button>
        </Tooltip>

        <nav className={styles.sidebar__nav} aria-label="Navegación principal">
          {groups.map((g) => (
            <div key={g.group} className={styles.group}>
              <div className={styles.group__label}>{g.group}</div>
              {g.items.map((item) => (
                <NavItem key={item.label} item={item} collapsed={collapsed} active={isActive(item)} onNavigate={onCloseMobile} />
              ))}
            </div>
          ))}
        </nav>

        {!collapsed && <SeasonScene />}

        <div className={styles.sidebar__footer}>
          <div className={styles.account}>
            <span className={styles.account__avatar}>{initials(company?.name ?? user?.fullName ?? 'NX')}</span>
            <span className={styles.account__text}>
              <span className={styles.account__name}>{company?.name ?? 'Plataforma Nexoon'}</span>
              <span className={styles.account__sub}>{branch ? branch.name : user?.platformRole ? 'Soporte Nexoon' : 'Sin sucursal'}</span>
            </span>
          </div>
          <Tooltip content={collapsed ? 'Expandir menú' : 'Contraer menú'} side="right">
            <button type="button" className={styles.sidebar__collapse} onClick={onToggleCollapsed} aria-label={collapsed ? 'Expandir menú' : 'Contraer menú'}>
              {collapsed ? <ChevronsRight size={17} /> : <ChevronsLeft size={17} />}
            </button>
          </Tooltip>
        </div>
      </aside>
    </>
  )
}
