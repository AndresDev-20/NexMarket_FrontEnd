import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { useQueryClient } from '@tanstack/react-query'
import { BellRing, Check, ConciergeBell, LockOpen, StickyNote, X } from 'lucide-react'
import { Button, ConfirmDialog, Skeleton, toast } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { usePosCatalog } from '../../pos/api/pos.api'
import { DoneOverlay, SaleTicket } from '../../pos/components/PosParts'
import { num, qtyText } from '../../pos/posUtils'
import { paperFor, useDocTemplate } from '../../documents/api/documents.api'
import { rejectOrder, usePendingOrders } from '../api/orders.api'
import { ChargeOrderDialog } from '../components/ChargeOrderDialog'
import { timeAgo } from '../orderUtils'
import p from '../../pos/pos.module.css'
import o from '../orders.module.css'

const autoPrintPref = () => {
  try {
    const v = localStorage.getItem('nx.pos.autoPrint')
    return v === null ? true : JSON.parse(v)
  } catch {
    return true
  }
}

function OrderCard({ order, fresh, canCharge, onCharge, onReject }) {
  const short = order.lines.some((l) => l.stock !== null && l.stock !== undefined && num(l.quantity) * num(l.factor) > num(l.stock))
  const shown = order.lines.slice(0, 4)
  return (
    <motion.article
      layout
      className={cn(o.order, fresh && o['order--new'])}
      initial={{ opacity: 0, y: 24, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.18 } }}
      transition={{ type: 'spring', stiffness: 380, damping: 30 }}
      aria-label={`Pedido ${order.number}`}
    >
      {fresh && <span className={o.order__badge}>Nuevo</span>}
      <header className={o.order__head}>
        <span className={o.order__number}>{order.number}</span>
        <span className={o.order__time}>{timeAgo(order.createdAt)}</span>
      </header>
      <div className={o.sellerTag}>
        <span className={o.avatar}>{order.seller.name?.slice(0, 1).toUpperCase()}</span>
        <span>
          <small>Vendedor</small>
          <strong>{order.seller.name}</strong>
        </span>
      </div>
      <p className={o.order__customer}>
        Cliente: <strong>{order.customer.name}</strong>
      </p>
      <ul className={o.order__lines}>
        {shown.map((l, i) => {
          const out = l.stock !== null && l.stock !== undefined && num(l.quantity) * num(l.factor) > num(l.stock)
          return (
            <li key={i} className={cn(out && o['order__line--short'])}>
              <span className={o.order__qty}>{qtyText(num(l.quantity))}</span>
              <span className={o.order__name}>
                {l.product.name}
                {num(l.factor) > 1 && <small> · {l.unit.name}</small>}
              </span>
              {out && <small className={o.order__warn}>No alcanza</small>}
            </li>
          )
        })}
        {order.lines.length > shown.length && <li className={o.order__more}>y {order.lines.length - shown.length} más…</li>}
      </ul>
      {order.notes && (
        <p className={o.note}>
          <StickyNote size={14} /> {order.notes}
        </p>
      )}
      {short && <p className={o.order__alert}>Algún producto no alcanza en esta sucursal: ajústalo al cobrar.</p>}
      <footer className={o.order__foot}>
        <span className={o.order__total}>
          <small>{num(order.globalDiscountPct) > 0 ? `Total · desc. ${num(order.globalDiscountPct)} %` : 'Total'}</small>
          <strong>{formatMoney(order.totalHint)}</strong>
        </span>
        <span className={o.order__actions}>
          <Button variant="secondary" size="sm" iconLeft={<X />} onClick={onReject} className={o.rejectBtn}>
            Rechazar
          </Button>
          <Button size="sm" iconLeft={<Check />} onClick={onCharge} disabled={!canCharge} className={o.collectBtn}>
            Cobrar
          </Button>
        </span>
      </footer>
    </motion.article>
  )
}

/**
 * Cobrar pedidos (ajuste 07/12/2026): la cola de la caja. Los pedidos de los vendedores llegan solos (con sonido y aviso
 * en el menú), cada uno con Rechazar o Cobrar; Cobrar abre la ventana de cobro con el mismo panel del POS.
 */
export function ChargeOrdersPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const catalog = usePosCatalog()
  const cat = catalog.data
  const pending = usePendingOrders()
  const orders = pending.data ?? []
  const template = useDocTemplate().data
  const [charging, setCharging] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [busyReject, setBusyReject] = useState(false)
  const [done, setDone] = useState(null)
  const [printing, setPrinting] = useState(null)
  const [fresh, setFresh] = useState(() => new Set())
  const seen = useRef(null)

  // Los que llegan mientras la pantalla está abierta se marcan «Nuevo» unos segundos
  useEffect(() => {
    if (!pending.data) return undefined
    const ids = pending.data.map((x) => x.uuid)
    if (seen.current) {
      const added = ids.filter((id) => !seen.current.has(id))
      if (added.length) {
        setFresh((f) => new Set([...f, ...added]))
        const t = setTimeout(() => setFresh((f) => new Set([...f].filter((id) => !added.includes(id)))), 6000)
        seen.current = new Set(ids)
        return () => clearTimeout(t)
      }
    }
    seen.current = new Set(ids)
    return undefined
  }, [pending.data])

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['orders', 'pending'] })
  }
  const session = cat?.session
  const canCharge = Boolean(session) && !session.stale
  const totalWaiting = orders.reduce((a, x) => a + num(x.totalHint), 0)

  const confirmReject = async (reason) => {
    setBusyReject(true)
    try {
      await rejectOrder({ uuid: rejecting.uuid, reason, idempotencyKey: crypto.randomUUID() })
      toast.success(`${rejecting.number} rechazado`, { description: 'El vendedor ya lo ve con el motivo.' })
      setRejecting(null)
      refresh()
    } catch (err) {
      toast.error(toApiError(err).message)
      refresh()
    } finally {
      setBusyReject(false)
    }
  }
  const charged = (sale) => {
    setCharging(null)
    setDone(sale)
    if (autoPrintPref()) setPrinting(sale)
    refresh()
    qc.invalidateQueries({ queryKey: ['sales'] })
  }

  return (
    <div className={p.pos}>
      <motion.header className={p.hero} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3, ease: [0.2, 0.8, 0.2, 1] }}>
        <span className={p.hero__trace} aria-hidden="true" />
        <div className={p.hero__title}>
          <span className={cn(p.hero__icon, orders.length > 0 && o.bellOn)}>
            <ConciergeBell size={22} />
          </span>
          <div>
            <h1>Cobrar pedidos</h1>
            <p>Los pedidos de los vendedores llegan aquí al instante.</p>
          </div>
        </div>
        <dl className={p.hero__info}>
          <div>
            <dt>Caja</dt>
            <dd>
              {session && <span className={p.hero__live} aria-hidden="true" />}
              {session ? `${session.register?.code} · ${session.register?.name}` : 'Sin turno abierto'}
            </dd>
            <small>{session ? `Turno ${session.number} · ${session.branch?.name}` : 'Puedes rechazar, no cobrar'}</small>
          </div>
          <div>
            <dt>Esperando</dt>
            <dd>
              {orders.length} {orders.length === 1 ? 'pedido' : 'pedidos'}
            </dd>
            <small>{formatMoney(totalWaiting)} por cobrar</small>
          </div>
        </dl>
      </motion.header>

      {cat && !canCharge && (
        <motion.div className={o.banner} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
          <LockOpen size={20} />
          <span>{session?.stale ? 'Tu turno es de otro día: ciérralo y abre uno nuevo para cobrar.' : 'Abre tu turno de caja para cobrar los pedidos.'}</span>
          <Button size="sm" onClick={() => navigate('/cajas')}>
            Ir a Cajas
          </Button>
        </motion.div>
      )}

      {!pending.data ? (
        <div className={o.grid}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} height={260} radius={20} />
          ))}
        </div>
      ) : orders.length === 0 ? (
        <motion.div className={o.waiting} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <span className={o.waiting__icon} aria-hidden="true">
            <BellRing size={34} />
            <span className={o.waiting__wave} />
            <span className={cn(o.waiting__wave, o['waiting__wave--2'])} />
          </span>
          <strong>No hay pedidos esperando</strong>
          <p>Cuando un vendedor envíe uno, suena una campanita y aparece aquí.</p>
        </motion.div>
      ) : (
        <motion.div className={o.grid} layout>
          <AnimatePresence initial={false}>
            {orders.map((x) => (
              <OrderCard key={x.uuid} order={x} fresh={fresh.has(x.uuid)} canCharge={canCharge} onCharge={() => setCharging(x)} onReject={() => setRejecting(x)} />
            ))}
          </AnimatePresence>
        </motion.div>
      )}

      {charging && <ChargeOrderDialog order={charging} catalog={cat} onClose={() => (setCharging(null), refresh())} onDone={charged} />}
      <ConfirmDialog
        open={Boolean(rejecting)}
        onOpenChange={(open) => !open && !busyReject && setRejecting(null)}
        title={`¿Rechazar el pedido ${rejecting?.number ?? ''}?`}
        description={`${rejecting?.seller.name ?? 'El vendedor'} verá el motivo en «Mis pedidos». No se cobra ni se mueve nada.`}
        confirmLabel="Rechazar pedido"
        tone="danger"
        requireReason
        reasonLabel="Motivo del rechazo"
        minReasonLength={3}
        loading={busyReject}
        onConfirm={confirmReject}
      />
      {done && <DoneOverlay sale={done} onPrint={() => setPrinting(done)} onNext={() => setDone(null)} />}
      {printing && <SaleTicket sale={printing} paper={paperFor(template)} onDone={() => setPrinting(null)} />}
    </div>
  )
}
