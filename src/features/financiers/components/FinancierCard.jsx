import { motion, useMotionValue, useReducedMotion, useSpring, useTransform } from 'motion/react'
import { Percent, Wallet } from 'lucide-react'
import { AnimatedNumber } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney, initials } from '../../../lib/format'
import { pctText } from '../labels'
import s from '../financiers.module.css'

/**
 * Tarjeta de una financiera con su color: se inclina siguiendo el puntero (solo transform) y un brillo la recorre.
 * La usan la página de Financieras, la vista previa del formulario y el selector del POS (`compact`).
 */
export function FinancierCard({ financier: f, balance, compact = false, selected = false, onClick, className, children, as = 'div', layoutId }) {
  const reduce = useReducedMotion()
  const px = useMotionValue(0.5)
  const py = useMotionValue(0.5)
  const rx = useSpring(useTransform(py, [0, 1], [7, -7]), { stiffness: 260, damping: 22 })
  const ry = useSpring(useTransform(px, [0, 1], [-9, 9]), { stiffness: 260, damping: 22 })
  const shine = useSpring(useTransform(px, [0, 1], ['-60%', '60%']), { stiffness: 200, damping: 26 })
  const move = (e) => {
    if (reduce) return
    const r = e.currentTarget.getBoundingClientRect()
    px.set((e.clientX - r.left) / r.width)
    py.set((e.clientY - r.top) / r.height)
  }
  const leave = () => {
    px.set(0.5)
    py.set(0.5)
  }
  const Tag = as === 'button' ? motion.button : motion.div
  const inactive = f.status === 'inactive'

  return (
    <Tag
      type={as === 'button' ? 'button' : undefined}
      layoutId={layoutId}
      className={cn(s.card, compact && s['card--compact'], selected && s['card--on'], inactive && s['card--off'], onClick && s['card--click'], className)}
      style={{ '--fin': f.color || '#1E6BFF', rotateX: reduce ? 0 : rx, rotateY: reduce ? 0 : ry }}
      onPointerMove={move}
      onPointerLeave={leave}
      onClick={onClick}
      whileTap={onClick ? { scale: 0.98 } : undefined}
      aria-pressed={as === 'button' ? selected : undefined}
    >
      <span className={s.card__bg} aria-hidden="true" />
      <span className={s.card__circuit} aria-hidden="true" />
      <motion.span className={s.card__shine} style={{ x: shine }} aria-hidden="true" />
      <span className={s.card__top}>
        <span className={s.card__logo}>{initials(f.name || '?')}</span>
        <span className={s.card__name}>
          <strong>{f.name || 'Nueva financiera'}</strong>
          {!compact && <small>{f.nit ? `NIT ${f.nit}` : 'Financiera aliada'}</small>}
        </span>
        {inactive ? <span className={s.card__state}>Inactiva</span> : <span className={s.card__chip} aria-hidden="true" />}
      </span>

      {balance !== undefined && (
        <span className={s.card__balance}>
          <small>
            <Wallet size={13} /> {Number(balance) < 0 ? 'Le debes' : 'Te debe'}
          </small>
          <strong className={cn('nx-num', Number(balance) < 0 && s['card__balance--owe'])}>
            <AnimatedNumber value={Math.abs(Number(balance) || 0)} format={(n) => formatMoney(Math.round(n))} />
          </strong>
        </span>
      )}

      <span className={s.card__terms}>
        <span>
          <Percent size={13} /> {pctText(f.surchargePct)} de recargo al cliente
        </span>
      </span>
      {children}
      {selected && <motion.span layoutId="nx-fin-ring" className={s.card__ring} transition={{ type: 'spring', stiffness: 420, damping: 34 }} aria-hidden="true" />}
    </Tag>
  )
}
