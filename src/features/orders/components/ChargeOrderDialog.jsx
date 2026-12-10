import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Boxes, Check, ChevronDown, ConciergeBell, Loader2, Minus, Plus, StickyNote, Trash2, UserPlus, UserRound } from 'lucide-react'
import { AnimatedNumber, Button, Modal } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { previewSale } from '../../pos/api/pos.api'
import { PaymentPanel } from '../../pos/components/PaymentPanel'
import { CustomerDialog } from '../../pos/components/PosParts'
import { useAuth } from '../../auth/AuthContext'
import { CustomerStudio } from '../../customers/components/CustomerStudio'
import { money, num, qtyText, unitWord } from '../../pos/posUtils'
import { chargeOrder } from '../api/orders.api'
import p from '../../pos/pos.module.css'
import o from '../orders.module.css'

const fromOrder = (order) =>
  order.lines.map((l, i) => ({
    key: `${order.uuid}-${i}`,
    product: l.product,
    unit: l.unit,
    factor: num(l.factor) || 1,
    quantity: num(l.quantity),
    stock: l.stock === null || l.stock === undefined ? null : num(l.stock),
  }))

/** Existencia para la línea del pedido en la caja: unidades base y si alcanza lo pedido. */
function stockLine(l) {
  if (l.stock === null) return null
  const need = l.quantity * l.factor
  const base = `${qtyText(l.stock)} ${unitWord(l.product.baseUnit, l.stock)}`
  if (l.stock <= 0) return { level: 'out', text: 'Agotado en esta sucursal' }
  if (need > l.stock) return { level: 'short', text: `Pide ${qtyText(need)} · hay ${base}` }
  return {
    level: l.stock - need <= Math.max(l.factor, 3) ? 'low' : 'ok',
    text: `Hay ${base}`,
  }
}

/**
 * Cobrar un pedido (ventana central): el cajero ve vendedor, cliente y productos, puede ajustar cantidades, quitar
 * productos o cambiar el cliente (D-PED-2), y cobra con el mismo panel del POS. El descuento que el vendedor dio dentro
 * de su límite no vuelve a pedir PIN; la venta queda registrada al vendedor del pedido.
 */
export function ChargeOrderDialog({ order, catalog, onClose, onDone }) {
  const [lines, setLines] = useState(() => fromOrder(order))
  const [customer, setCustomer] = useState(order.customer)
  const [pv, setPv] = useState(null)
  const [pvError, setPvError] = useState(null)
  const [picking, setPicking] = useState(false)
  const [creating, setCreating] = useState(false)
  const { can } = useAuth()
  const [status, setStatus] = useState({
    busy: false,
    payable: 0,
    ready: false,
  })
  const payRef = useRef(null)

  const body = useMemo(
    () => ({
      ...(!customer.isDefault && { customerId: customer.uuid }),
      ...(num(order.globalDiscountPct) > 0 && {
        globalDiscountPct: String(num(order.globalDiscountPct)),
      }),
      lines: lines.map((l) => ({
        productId: l.product.uuid,
        unitId: l.unit.uuid,
        quantity: String(l.quantity),
      })),
    }),
    [customer, lines, order.globalDiscountPct],
  )
  useEffect(() => {
    let alive = true
    const t = setTimeout(async () => {
      try {
        const r = await previewSale(body)
        if (alive) {
          setPv(r)
          setPvError(null)
        }
      } catch (err) {
        if (alive) setPvError(toApiError(err).message)
      }
    }, 200)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [body])

  const setQty = (i, q) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, quantity: Math.max(1, q) } : l)))
  const remove = (i) => setLines((ls) => (ls.length > 1 ? ls.filter((_, j) => j !== i) : ls))
  const canCharge = Boolean(pv) && !pvError && Boolean(catalog?.session) && !catalog.session.stale
  const toPay = canCharge && status.payable ? status.payable : num(pv?.total)
  const submit = useMemo(() => chargeOrder(order.uuid), [order.uuid])
  const skipNeed = (key, need) => key === 'discount' && num(need.pct) <= num(order.globalDiscountPct) + 0.0001

  return (
    <Modal
      open
      onOpenChange={(open) => !open && !status.busy && onClose()}
      size="lg"
      icon={<ConciergeBell />}
      title={`Cobrar pedido ${order.number}`}
      description={`Vendedor: ${order.seller.name} · la venta queda registrada a su nombre.`}
      footer={
        <div className={o.chargeFoot}>
          <Button variant="secondary" onClick={onClose} disabled={status.busy}>
            Cancelar
          </Button>
          <motion.button
            type="button"
            className={cn(p.payBtn, o.chargeBtn, canCharge && status.ready && p['payBtn--ready'])}
            onClick={() => payRef.current?.charge()}
            disabled={!canCharge || !status.ready || status.busy}
            whileTap={{ scale: 0.98 }}
          >
            <span className={p.payBtn__label}>
              {status.busy ? <Loader2 size={20} className={p.spin} /> : <Check size={20} />}
              {status.busy ? 'Cobrando…' : (status.label ?? `Cobrar ${money(toPay)}`)}
            </span>
          </motion.button>
        </div>
      }
    >
      <div className={o.charge}>
        <div className={o.charge__order}>
          <div className={o.sellerTag}>
            <span className={o.avatar}>{order.seller.name?.slice(0, 1).toUpperCase()}</span>
            <span>
              <small>Vendedor</small>
              <strong>{order.seller.name}</strong>
            </span>
          </div>

          <div className={p.customerRow}>
            <button type="button" className={p.customer} onClick={() => setPicking(true)}>
              <span className={cn(p.customer__avatar, !customer.isDefault && p['customer__avatar--on'])}>{customer.isDefault ? <UserRound size={17} /> : customer.name.slice(0, 1).toUpperCase()}</span>
              <span className={p.customer__text}>
                <strong>{customer.name}</strong>
                <small>{customer.isDefault ? 'Venta de contado' : customer.doc || 'Cliente identificado'}</small>
              </span>
              <ChevronDown size={16} className={p.customer__chev} />
            </button>
            {can({ permission: 'customers.manage' }) && (
              <button type="button" className={cn(p.ghostBtn, o.newCustomer)} aria-label="Nuevo cliente" title="Crear cliente nuevo" onClick={() => setCreating(true)}>
                <UserPlus size={18} />
              </button>
            )}
          </div>

          {order.notes && (
            <p className={o.note}>
              <StickyNote size={15} /> {order.notes}
            </p>
          )}

          <div className={o.chargeLines} role="list" aria-label="Productos del pedido">
            <AnimatePresence initial={false}>
              {lines.map((l, i) => {
                const pl = pv?.lines?.[i]
                const st = stockLine(l)
                return (
                  <motion.div
                    key={l.key}
                    layout="position"
                    role="listitem"
                    className={o.chargeLine}
                    exit={{
                      opacity: 0,
                      height: 0,
                      paddingTop: 0,
                      paddingBottom: 0,
                    }}
                  >
                    <span className={o.chargeLine__name}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {l.unit.name}
                        {l.factor > 1 && ` × ${qtyText(l.factor)}`}
                        {pl && ` · ${formatMoney(pl.unitPrice)} c/u`}
                      </small>
                      {st && (
                        <span className={cn(p.stock, p[`stock--${st.level}`])}>
                          <Boxes size={13} aria-hidden="true" /> {st.text}
                        </span>
                      )}
                    </span>
                    <span className={cn(p.qty, o.chargeQty)}>
                      <button type="button" aria-label="Uno menos" onClick={() => setQty(i, l.quantity - 1)} disabled={l.quantity <= 1}>
                        <Minus size={14} />
                      </button>
                      <input aria-label={`Cantidad de ${l.product.name}`} inputMode="decimal" value={l.quantity} onChange={(e) => setQty(i, num(e.target.value.replace(/[^\d.,]/g, '')))} />
                      <button type="button" aria-label="Uno más" onClick={() => setQty(i, l.quantity + 1)}>
                        <Plus size={14} />
                      </button>
                    </span>
                    <span className={o.chargeLine__total}>{pl ? formatMoney(pl.lineTotal) : '—'}</span>
                    <button type="button" className={p.remove} aria-label={`Quitar ${l.product.name}`} onClick={() => remove(i)} disabled={lines.length <= 1}>
                      <Trash2 size={15} />
                    </button>
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>

          <div className={cn(p.totals, o.chargeTotals)}>
            <span className={p.totals__sheen} aria-hidden="true" />
            <div className={p.totals__rows}>
              <div>
                <span>Subtotal</span>
                <strong>{pv ? formatMoney(pv.subtotal) : '—'}</strong>
              </div>
              {pv && num(pv.discountTotal) > 0 && (
                <div>
                  <span>Descuento del vendedor ({num(order.globalDiscountPct)} %)</span>
                  <strong>− {formatMoney(pv.discountTotal)}</strong>
                </div>
              )}
              <div>
                <span>IVA</span>
                <strong>{pv ? formatMoney(pv.taxTotal) : '—'}</strong>
              </div>
            </div>
            <div className={p.totals__grand}>
              <span>{status.financing ? 'Total de la venta' : 'Total a cobrar'}</span>
              <strong>
                <AnimatedNumber value={toPay} format={money} duration={420} />
              </strong>
            </div>
            {status.financing && (
              <div className={p.totals__fin}>
                <div>
                  <span>
                    Recargo {status.financing.name} {Number(status.financing.pct).toLocaleString('es-CO')} %
                  </span>
                  <strong>+ {money(status.financing.surcharge)}</strong>
                </div>
                <div>
                  <span>Total con financiera</span>
                  <strong>
                    <AnimatedNumber value={status.financing.totalWith} format={money} duration={420} />
                  </strong>
                </div>
              </div>
            )}
          </div>
          {pvError && <p className={p.warn}>{pvError}</p>}
        </div>

        <div className={o.charge__pay}>
          {catalog?.session && !catalog.session.stale ? (
            <PaymentPanel
              ref={payRef}
              total={canCharge ? num(pv.total) : 0}
              body={body}
              catalog={catalog}
              customer={customer}
              notes={order.notes ?? ''}
              disabled={!canCharge}
              onDone={onDone}
              onStatus={setStatus}
              submit={submit}
              skipNeed={skipNeed}
            />
          ) : (
            <p className={p.warn}>Abre tu turno de caja para cobrar este pedido.</p>
          )}
        </div>
      </div>

      <CustomerDialog open={picking} defaultCustomer={catalog?.defaultCustomer} onClose={() => setPicking(false)} onPick={(c) => setCustomer(c.isDefault ? { ...c, isDefault: true } : c)} />
      {creating && (
        <CustomerStudio
          open
          layer="nested"
          onOpenChange={(open) => !open && setCreating(false)}
          onCreated={(c) =>
            setCustomer({
              uuid: c.uuid,
              name: c.displayName,
              isDefault: false,
              doc: c.idType === 'NONE' ? null : c.idFormatted,
            })
          }
        />
      )}
    </Modal>
  )
}
