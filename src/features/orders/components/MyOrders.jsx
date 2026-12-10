import { useEffect, useRef } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { CheckCircle2, Clock3, History, Hourglass, XCircle } from 'lucide-react'
import { Skeleton, toast } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { timeAgo } from '../orderUtils'
import p from '../../pos/pos.module.css'
import o from '../orders.module.css'

const STATUS = {
  pending: { label: 'En caja', icon: Hourglass, tone: 'pending' },
  charged: { label: 'Cobrado', icon: CheckCircle2, tone: 'charged' },
  rejected: { label: 'Rechazado', icon: XCircle, tone: 'rejected' },
  expired: { label: 'Vencido', icon: Clock3, tone: 'expired' },
}

/** «Mis pedidos de hoy»: estado en vivo; avisa cuando la caja cobra o rechaza uno. */
export function MyOrders({ query, className }) {
  const rows = query.data
  const seen = useRef(null)
  useEffect(() => {
    if (!rows) return
    const prev = seen.current
    seen.current = new Map(rows.map((r) => [r.uuid, r.status]))
    if (!prev) return
    for (const r of rows) {
      if (prev.get(r.uuid) !== 'pending' || r.status === 'pending') continue
      if (r.status === 'charged') toast.success(`${r.number} cobrado · ${formatMoney(r.sale?.total ?? r.totalHint)}`, { description: `Venta ${r.sale?.number ?? ''} registrada a tu nombre.` })
      if (r.status === 'rejected') toast.error(`${r.number} rechazado`, { description: r.rejectReason })
    }
  }, [rows])

  return (
    <motion.section className={cn(p.card, className)} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.32, delay: 0.12 }}>
      <header className={p.card__head}>
        <span className={p.card__icon}>
          <History size={18} />
        </span>
        <span className={p.card__titles}>
          <strong>Mis pedidos de hoy</strong>
          <small>Se actualiza solo cuando la caja cobra o rechaza</small>
        </span>
      </header>
      <div className={o.mineList} role="list" aria-label="Mis pedidos de hoy">
        {!rows ? (
          <Skeleton height={64} radius={14} />
        ) : rows.length === 0 ? (
          <p className={o.mineEmpty}>Aún no has enviado pedidos hoy.</p>
        ) : (
          <AnimatePresence initial={false}>
            {rows.map((r) => {
              const st = STATUS[r.status] ?? STATUS.pending
              const Icon = st.icon
              return (
                <motion.div key={r.uuid} layout="position" role="listitem" className={o.mineItem} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
                  <span className={cn(o.mineIcon, o[`tone--${st.tone}`])}>
                    <Icon size={17} />
                  </span>
                  <span className={o.mineMain}>
                    <strong>
                      {r.number} · {r.customer.name}
                    </strong>
                    <small>
                      {timeAgo(r.createdAt)} · {r.itemsCount} {r.itemsCount === 1 ? 'producto' : 'productos'}
                      {r.status === 'charged' && r.sale && ` · venta ${r.sale.number}`}
                      {r.status === 'rejected' && r.rejectReason && ` · «${r.rejectReason}»`}
                    </small>
                  </span>
                  <span className={o.mineEnd}>
                    <strong>{formatMoney(r.sale?.total ?? r.totalHint)}</strong>
                    <span className={cn(o.status, o[`status--${st.tone}`])}>{st.label}</span>
                  </span>
                </motion.div>
              )
            })}
          </AnimatePresence>
        )}
      </div>
    </motion.section>
  )
}
