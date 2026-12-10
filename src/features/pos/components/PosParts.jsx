import { useEffect, useRef, useState } from 'react'
import { motion } from 'motion/react'
import { CheckCircle2, Clock3, Printer, Search, ShieldCheck, Trash2, UserRound } from 'lucide-react'
import { Button, EmptyState, Modal, Skeleton } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { searchCustomers, useHeldActions, useHeldSales } from '../api/pos.api'
import { DocTicket, TicketBox, TicketItem, TicketMeta, TicketRow, TicketSection, TicketTotal } from '../../documents/components/Ticket'
import tk from '../../documents/components/ticket.module.css'
import s from '../pos.module.css'
import fin from '../../financiers/financiers.module.css'

// Compatibilidad: otros módulos importaban las piezas de la tirilla desde aquí.
export { PrintPortal, TicketPaper, TicketRow } from '../../documents/components/Ticket'

const num = (v) => Number(v) || 0

/** F4: elegir cliente (nombre, documento o celular). El Consumidor final siempre está a un clic. */
export function CustomerDialog({ open, onClose, onPick, defaultCustomer }) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState([])
  const [active, setActive] = useState(0)
  const seq = useRef(0)
  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return undefined
    const id = ++seq.current
    const t = setTimeout(async () => {
      const res = await searchCustomers(term).catch(() => [])
      if (id === seq.current) {
        setItems(res)
        setActive(0)
      }
    }, 160)
    return () => clearTimeout(t)
  }, [q])
  const list = q.trim().length >= 2 ? items : []
  const pick = (c) => {
    onPick({ uuid: c.uuid, name: c.displayName, isDefault: c.isDefault, doc: c.idType === 'NONE' ? null : c.idFormatted, creditLimit: c.creditLimit })
    setQ('')
    onClose()
  }
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && onClose()}
      icon={<UserRound size={20} />}
      title="Cliente de la venta"
      description="Busca por nombre, documento o celular. Para fiar, el cliente debe estar identificado."
      footer={
        <Button
          variant="secondary"
          iconLeft={<ShieldCheck />}
          onClick={() => {
            onPick({ ...defaultCustomer, isDefault: true })
            onClose()
          }}
        >
          Consumidor final
        </Button>
      }
    >
      <label className={s.search__box} style={{ height: 50 }}>
        <Search size={18} />
        <input
          autoFocus
          value={q}
          placeholder="Ana, 1020…, 300…"
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') setActive((a) => Math.min(a + 1, list.length - 1))
            if (e.key === 'ArrowUp') setActive((a) => Math.max(a - 1, 0))
            if (e.key === 'Enter' && list[active]) pick(list[active])
          }}
        />
      </label>
      <div style={{ marginTop: 10, maxHeight: 320, overflow: 'auto' }}>
        {list.map((c, i) => (
          <button key={c.uuid} type="button" className={cn(s.result, i === active && s['result--on'])} onClick={() => pick(c)}>
            <span>
              <strong>{c.displayName}</strong>
              <small>
                {c.idType === 'NONE' ? 'Sin documento' : `${c.idType} ${c.idFormatted}`}
                {c.mobile && ` · ${c.mobile}`}
              </small>
            </span>
            <span className={s.result__stock}>{num(c.creditLimit) > 0 ? `Cupo ${formatMoney(c.creditLimit)}` : 'Contado'}</span>
            <span />
          </button>
        ))}
        {q.trim().length >= 2 && list.length === 0 && <p style={{ color: 'var(--nx-text-muted)', fontSize: 14 }}>No hay clientes con eso. Créalo en Clientes.</p>}
      </div>
    </Modal>
  )
}

/** F10: ventas en espera del cajero (no apartan existencias). */
export function HeldDialog({ open, onClose, onRestore }) {
  const q = useHeldSales(open)
  const { remove } = useHeldActions()
  return (
    <Modal open={open} onOpenChange={(o) => !o && onClose()} icon={<Clock3 size={20} />} title="Ventas en espera" description="Recupera una venta que dejaste a medias. No apartan existencias.">
      {!q.data ? (
        <Skeleton height={120} radius={12} />
      ) : q.data.length === 0 ? (
        <EmptyState compact icon={<Clock3 />} title="No tienes ventas en espera" description="Con F9 dejas en espera la venta actual para atender a otro cliente." />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {q.data.map((h) => (
            <div key={h.uuid} className={s.result} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
              <button
                type="button"
                style={{ all: 'unset', cursor: 'pointer' }}
                onClick={async () => {
                  onRestore(h.payload)
                  await remove.mutateAsync({ uuid: h.uuid }).catch(() => {})
                  onClose()
                }}
              >
                <strong>{h.label || 'Sin nombre'}</strong>
                <small>
                  {h.itemsCount} {h.itemsCount === 1 ? 'producto' : 'productos'} · {formatDateTime(h.createdAt)}
                </small>
              </button>
              <span className={s.result__price}>{formatMoney(h.totalHint)}</span>
              <button type="button" className={s.remove} aria-label="Descartar" onClick={() => remove.mutate({ uuid: h.uuid })}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </Modal>
  )
}

/** Comprobante interno de venta en tirilla de 58 u 80 mm con la plantilla de la empresa (no es factura electrónica). */
export function SaleTicket({ sale, paper, onDone }) {
  const disc = (l) => num(l.discountAmount) + num(l.globalDiscount)
  const fx = sale.financing
  const discounts = num(sale.discountTotal)
  return (
    <DocTicket paper={paper} onDone={onDone} title="Comprobante de venta" number={sale.number} date={sale.createdAt} branch={sale.branch} voided={sale.status === 'voided'} thanks="¡Gracias por su compra!">
      <TicketMeta
        rows={[
          ['Vendedor', sale.seller || sale.cashier],
          ['Caja', `${sale.register.code} · ${sale.cashier}`],
          ['Cliente', sale.customer.name],
          ['Documento', sale.customer.idNumber && !sale.customer.isDefault ? `${sale.customer.idType} ${sale.customer.idNumber}` : null],
        ]}
      />
      <TicketSection title="Productos">
        {sale.lines.map((l, i) => (
          <TicketItem
            key={i}
            name={l.product.name}
            code={l.product.sku}
            detail={`${Number(l.quantity).toLocaleString('es-CO')} ${l.unit.code} × ${formatMoney(l.unitPrice)}`}
            value={formatMoney(l.lineTotal)}
            note={disc(l) > 0 ? `Descuento −${formatMoney(disc(l))}` : null}
          />
        ))}
      </TicketSection>
      <div className={tk.sums}>
        <TicketRow a="Subtotal" b={formatMoney(sale.subtotal)} />
        {num(sale.taxTotal) > 0 && <TicketRow a="IVA" b={formatMoney(sale.taxTotal)} />}
        {discounts > 0 && <TicketRow a="Descuentos" b={`−${formatMoney(discounts)}`} />}
        {num(sale.roundingAdjustment) !== 0 && <TicketRow a="Redondeo" b={formatMoney(sale.roundingAdjustment)} />}
      </div>
      <TicketTotal value={formatMoney(sale.total)} sub={fx ? 'Valor de la venta' : null} />
      {fx && (
        <TicketBox title={`Venta con ${fx.financier.name}`}>
          <TicketRow a={`Recargo ${Number(fx.surchargePct).toLocaleString('es-CO')} % (${fx.financier.name})`} b={`+${formatMoney(fx.surcharge)}`} />
          <TicketRow a="TOTAL CON FINANCIERA" b={formatMoney(fx.totalWithSurcharge)} strong />
          <TicketRow a="Cuota inicial pagada hoy" b={`−${formatMoney(fx.downPayment)}`} />
          <TicketRow a={`Saldo con ${fx.financier.name}`} b={formatMoney(fx.customerOwes)} strong />
          <small className={tk.small}>El saldo lo paga el cliente directamente a {fx.financier.name}.</small>
        </TicketBox>
      )}
      <TicketSection title="Pago">
        {sale.payments
          .filter((p) => !p.financing)
          .map((p, i) => (
            <div key={i}>
              <TicketRow a={fx ? `Cuota inicial · ${p.method.name}` : p.method.name} b={formatMoney(p.amount)} />
              {num(p.received) > num(p.amount) && <TicketRow a="Recibido" b={formatMoney(p.received)} />}
              {p.reference && <TicketRow a="Ref." b={p.reference} />}
            </div>
          ))}
        {sale.payments
          .filter((p) => p.financing)
          .map((p, i) => (
            <TicketRow key={`f${i}`} a={`Financiera · ${p.financing.financier.name}`} b={formatMoney(p.amount)} />
          ))}
        {num(sale.changeTotal) > 0 && <TicketRow a="Cambio" b={formatMoney(sale.changeTotal)} strong />}
        {num(sale.creditTotal) > 0 && <TicketRow a={`A crédito · vence ${sale.dueDate}`} b={formatMoney(sale.creditTotal)} strong />}
      </TicketSection>
    </DocTicket>
  )
}


/** Venta terminada: el cambio en grande; Enter empieza la siguiente. */
export function DoneOverlay({ sale, onNext, onPrint }) {
  useEffect(() => {
    const h = (e) => {
      if (e.key === 'Enter' || e.key === 'Escape') {
        e.preventDefault()
        onNext()
      }
    }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onNext])
  return (
    <motion.div className={s.done} initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
      <motion.div className={s.done__card} initial={{ scale: 0.9, y: 20 }} animate={{ scale: 1, y: 0 }} transition={{ type: 'spring', stiffness: 320, damping: 24 }}>
        <CheckCircle2 size={44} color="#16a34a" />
        <h2>Venta {sale.number}</h2>
        <p style={{ margin: 0, color: 'var(--nx-text-muted)' }}>
          {sale.financing ? `Total con financiera ${formatMoney(sale.financing.totalWithSurcharge)}` : `Total ${formatMoney(sale.total)}`} · {sale.customer.name}
        </p>
        {sale.financing && (
          <motion.p className={fin.donePill} style={{ '--fin': sale.financing.financier.color }} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.25 } }}>
            Cuota inicial {formatMoney(sale.financing.downPayment)} · el cliente le debe <b>{formatMoney(sale.financing.customerOwes)}</b> a {sale.financing.financier.name} · {sale.financing.financier.name} te paga {formatMoney(sale.financing.financed)}
          </motion.p>
        )}
        <div className={s.done__change}>
          <small>{Number(sale.changeTotal) > 0 ? 'Entrega de cambio' : Number(sale.creditTotal) > 0 ? 'Queda a crédito' : 'Sin cambio'}</small>
          <strong>{formatMoney(Number(sale.changeTotal) > 0 ? sale.changeTotal : Number(sale.creditTotal) > 0 ? sale.creditTotal : 0)}</strong>
        </div>
        <div className={s.done__row}>
          <Button variant="secondary" iconLeft={<Printer />} onClick={onPrint}>
            Imprimir
          </Button>
          <Button onClick={onNext} autoFocus>
            Nueva venta <span className={s.kbd}>Enter</span>
          </Button>
        </div>
      </motion.div>
    </motion.div>
  )
}
