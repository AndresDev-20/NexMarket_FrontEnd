import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Banknote, CreditCard, Gift, HandCoins, Handshake, Landmark, Plus, Wallet, X } from 'lucide-react'
import { AnimatedNumber, MoneyInput } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { SupervisorAuthorizationDialog } from '../../access/components/SupervisorAuthorizationDialog'
import { useCustomer } from '../../customers/api/customers.api'
import { createSale, previewSale } from '../api/pos.api'
import { FinancingInline } from '../../financiers/components/FinancingInline'
import { financingSummary } from '../../financiers/labels'
import s from '../pos.module.css'

const num = (v) => Number(String(v ?? '').replace(',', '.')) || 0
const ICON = {
  cash: Banknote,
  card: CreditCard,
  transfer: Landmark,
  credit: HandCoins,
  customer_credit: Gift,
  financing: Handshake,
}
const roundTo = (n, unit) => (unit > 0 ? Math.floor(n / unit + 0.5) * unit : n)
const PIN_LABEL = {
  priceOverride: 'Cambio de precio o lista',
  discount: 'Descuento sobre tu límite',
  credit: 'Venta a crédito',
}
const SPRING = { type: 'spring', stiffness: 520, damping: 38 }

/**
 * Cobro en línea (sin ventana aparte): el medio de pago se elige ahí mismo con un toque, se pueden combinar medios,
 * el efectivo tiene billetes rápidos y el cambio se ve en grande. Al cobrar pide la vista previa con los pagos y,
 * si faltan autorizaciones (precio, descuento, crédito), el PIN de un supervisor.
 * Idempotencia: la clave se conserva mientras el pago sea el mismo (un reintento no duplica la venta) y cambia si
 * el cajero modifica el pago (el backend rechazaría la misma clave con otro contenido).
 * `submit` cambia a dónde se envía (pedido a caja: cobrar el pedido) y `skipNeed(key, need)` omite autorizaciones ya
 * resueltas (el descuento que el vendedor dio dentro de su límite).
 */
export const PaymentPanel = forwardRef(function PaymentPanel({ total, body, catalog, customer, notes, disabled, onDone, onStatus, submit = createSale, skipNeed }, ref) {
  const methods = catalog.methods
  const financiers = catalog.financiers ?? []
  const finOf = (uuid) => financiers.find((f) => f.uuid === uuid)
  const cashMethod = methods.find((m) => m.kind === 'cash')
  const [rows, setRows] = useState(() => [
    {
      id: 'r0',
      methodUuid: cashMethod?.uuid ?? methods[0]?.uuid,
      amount: '',
      received: '',
      reference: '',
    },
  ])
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [pin, setPin] = useState(null)
  // Venta con financiera: { financierUuid, down, downMethodUuid, received, reference } (null = pago normal)
  const [fin, setFin] = useState(null)
  const downRef = useRef(null)
  const attempt = useRef({ sig: null, key: null })
  const resolver = useRef(null)
  const receivedRef = useRef(null)
  const methodOf = (uuid) => methods.find((m) => m.uuid === uuid)
  const storeCredit = num(useCustomer(!customer.isDefault ? customer.uuid : null).data?.storeCredit)

  const unregistered = customer.isDefault || customer.doc === null
  const single = rows.length === 1
  const isCash = (r) => methodOf(r.methodUuid)?.kind === 'cash'
  const others = rows.filter((r) => !isCash(r))
  const onlyCash = others.length === 0
  const payable = onlyCash ? roundTo(total, num(catalog.cashRoundingUnit)) : total
  // Un solo medio distinto al efectivo cubre todo (el saldo a favor, hasta lo disponible)
  const amountOf = (r) => {
    if (!single) return num(r.amount)
    return methodOf(r.methodUuid)?.kind === 'customer_credit' ? Math.min(payable, storeCredit) : payable
  }
  const othersSum = others.reduce((a, r) => a + amountOf(r), 0)
  const cashRow = rows.find(isCash)
  const cashAmount = cashRow ? Math.max(0, payable - othersSum) : 0
  const received = cashRow ? (cashRow.received === '' ? cashAmount : num(cashRow.received)) : 0
  // Sin efectivo por cobrar (otro medio lo cubre todo) no hay cambio aunque se haya escrito un «Recibido»
  const change = cashAmount > 0 ? Math.max(0, received - cashAmount) : 0
  const missing = Math.max(0, payable - othersSum - (cashRow ? Math.min(received, cashAmount) : 0))
  const bills = useMemo(() => [...new Set([cashAmount, ...[2000, 5000, 10000, 20000, 50000, 100000].map((b) => Math.ceil(cashAmount / b) * b)])].filter((b) => b >= cashAmount && b > 0).slice(0, 5), [cashAmount])
  const primary = methodOf(rows[0]?.methodUuid)
  const finMethod = methods.find((m) => m.kind === 'financing')
  // La cuota inicial se paga con efectivo, tarjeta o transferencia (no a crédito ni con otra financiera)
  const downMethods = methods.filter((m) => !['credit', 'customer_credit', 'financing'].includes(m.kind))
  const finF = fin && finOf(fin.financierUuid)
  const finSum = fin && financingSummary({ total, down: fin.down, pct: finF?.surchargePct })
  const finDownMethod = fin && (methodOf(fin.downMethodUuid) ?? downMethods[0])
  const finReceived = fin && finDownMethod?.kind === 'cash' ? (fin.received === '' ? finSum.down : num(fin.received)) : 0
  const finProblem = (() => {
    if (!fin) return null
    if (unregistered) return 'Para vender con financiera elige un cliente registrado con documento (F4).'
    if (!finF) return 'Elige la financiera.'
    if (num(fin.down) >= total) return 'La cuota inicial debe ser menor que el total: si paga todo, cobra en efectivo o con otro medio.'
    if (finSum.down > 0 && finDownMethod?.kind === 'cash' && finReceived < finSum.down - 0.009) return `Faltan ${formatMoney(finSum.down - finReceived)} de la cuota inicial.`
    if (finSum.down > 0 && finDownMethod?.requiresReference && !fin.reference.trim()) return `${finDownMethod.name} pide referencia (número del voucher o de la transferencia).`
    return null
  })()

  const setRow = (id, patch) => setRows((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)))
  const guard = (m) => {
    // Fiado y financiera exigen cliente registrado con documento (BR-FIN-007; el backend lo valida igual)
    if (m.kind === 'credit' && unregistered) return 'Para vender fiado (a crédito) elige un cliente registrado con documento (F4).'
    if (m.kind === 'financing' && unregistered) return 'Para vender con financiera elige un cliente registrado con documento (F4).'
    if (m.kind === 'customer_credit' && customer.isDefault) return 'Para pagar con saldo a favor elige al cliente (F4).'
    if (m.kind === 'customer_credit' && storeCredit <= 0) return `${customer.name} no tiene saldo a favor.`
    if (m.kind === 'financing' && financiers.length === 0) return 'No hay financieras activas: créalas en el menú Financieras.'
    return null
  }
  /** Toque en un medio: con un solo pago lo cambia; con pago mixto lo agrega (si no está). */
  const pickMethod = (m) => {
    const problem = guard(m)
    if (problem) return setError(problem)
    setError(null)
    // Financiera: todo se llena ahí mismo (financiera, cuota inicial y con qué la paga)
    if (m.kind === 'financing') {
      if (!fin)
        setFin({
          financierUuid: financiers.length === 1 ? financiers[0].uuid : null,
          down: '',
          downMethodUuid: cashMethod?.uuid ?? downMethods[0]?.uuid,
          received: '',
          reference: '',
        })
      if (financiers.length === 1) setTimeout(() => downRef.current?.focus(), 80)
      return undefined
    }
    if (fin) {
      setFin(null)
      setRows([
        {
          id: `r${Date.now()}`,
          methodUuid: m.uuid,
          amount: '',
          received: '',
          reference: '',
        },
      ])
      if (m.kind === 'cash') setTimeout(() => receivedRef.current?.focus(), 0)
      return undefined
    }
    if (single) setRows([{ ...rows[0], methodUuid: m.uuid, reference: '' }])
    else if (!rows.some((r) => r.methodUuid === m.uuid)) addRow(m)
    if (m.kind === 'cash') setTimeout(() => receivedRef.current?.focus(), 0)
    return undefined
  }
  const addRow = (preferred) => {
    const used = new Set(rows.map((r) => r.methodUuid))
    const m = preferred ?? methods.find((x) => !used.has(x.uuid) && x.kind !== 'credit' && x.kind !== 'customer_credit' && x.kind !== 'financing' && x.kind !== 'cash') ?? methods.find((x) => !used.has(x.uuid))
    if (!m) return
    const problem = guard(m)
    if (problem) return setError(problem)
    setError(null)
    setRows((rs) => {
      // Al pasar a pago mixto, el medio que había conserva lo que cubría y el nuevo toma lo que falta
      const fixed = rs.length === 1 && !isCash(rs[0]) ? [{ ...rs[0], amount: String(amountOf(rs[0])) }] : rs
      const covered = fixed.filter((r) => !isCash(r)).reduce((a, r) => a + num(r.amount), 0)
      // Si ya dijo con cuánto paga en efectivo, el nuevo medio toma solo el resto (ej.: 20.000 en efectivo y el resto con tarjeta)
      const cash = fixed.find(isCash)
      const cashGiven = cash && cash.received !== '' ? num(cash.received) : 0
      const left = Math.max(0, total - covered - cashGiven)
      return [
        ...fixed,
        {
          id: `r${Date.now()}`,
          methodUuid: m.uuid,
          amount: m.kind === 'cash' ? '' : String(m.kind === 'customer_credit' ? Math.min(left, storeCredit) : left),
          received: '',
          reference: '',
        },
      ]
    })
  }
  const removeRow = (id) => setRows((rs) => (rs.length > 1 ? rs.filter((r) => r.id !== id) : rs))

  const askPin = (need) =>
    new Promise((resolve) => {
      resolver.current = resolve
      setPin(need)
    })
  const payments = () => {
    if (fin) {
      // Lo financiado va a la financiera; la cuota inicial, al medio con que la paga el cliente (entra a la caja)
      const down = finSum.down
      return [
        {
          paymentMethodId: finMethod.uuid,
          amount: String(finSum.financed),
          financierId: fin.financierUuid,
        },
        ...(down > 0
          ? [
              {
                paymentMethodId: finDownMethod.uuid,
                amount: String(down),
                ...(finDownMethod.kind === 'cash'
                  ? { received: String(Math.max(finReceived, down)) }
                  : fin.reference.trim() && {
                      reference: fin.reference.trim(),
                    }),
              },
            ]
          : []),
      ]
    }
    return [
      ...others.map((r) => ({
        paymentMethodId: r.methodUuid,
        amount: String(amountOf(r)),
        ...(r.reference.trim() && { reference: r.reference.trim() }),
      })),
      ...(cashRow && cashAmount > 0
        ? [
            {
              paymentMethodId: cashRow.methodUuid,
              amount: String(cashAmount),
              received: String(Math.max(received, cashAmount)),
            },
          ]
        : []),
    ]
  }
  const fail = (msg) => setError(msg)
  // El botón «Cobrar» vive abajo en el panel fijo: se le informa el monto real y si se puede cobrar
  // Con financiera hoy solo se cobra la cuota inicial: el botón lo dice claro
  const ready = !disabled && (fin ? !finProblem : missing <= 0.009)
  // Con financiera la venta vale el total (sin redondeo de efectivo); el recargo se informa aparte, no suma a la venta
  const statusPayable = fin ? total : payable
  const finName = finF?.name ?? null
  const finSurcharge = finF ? finSum.surcharge : 0
  const finPct = finF?.surchargePct ?? null
  const label = !fin ? null : unregistered ? 'Elige un cliente registrado (F4)' : !finF ? 'Elige la financiera' : finSum.down > 0 ? `Cobrar cuota inicial ${formatMoney(Math.round(finSum.down))}` : `Registrar venta con ${finF.name}`
  useEffect(
    () => onStatus?.({ busy, payable: statusPayable, ready, label, financing: finName ? { name: finName, pct: finPct, surcharge: finSurcharge, totalWith: total + finSurcharge } : null }),
    [busy, statusPayable, ready, label, finName, finPct, finSurcharge, total, onStatus],
  )

  const charge = async () => {
    if (busy || disabled) return
    if (fin && finProblem) return fail(finProblem)
    if (!fin && missing > 0.009) return fail(`Faltan ${formatMoney(missing)} por cubrir.`)
    if (!fin && othersSum > payable + 0.009) return fail('Los medios distintos al efectivo suman más que el total.')
    const sc = !fin && others.find((r) => methodOf(r.methodUuid).kind === 'customer_credit')
    if (sc && amountOf(sc) > storeCredit + 0.009) return fail(`${customer.name} solo tiene ${formatMoney(storeCredit)} de saldo a favor.`)
    const noRef = !fin && others.find((r) => methodOf(r.methodUuid).requiresReference && !r.reference.trim())
    if (noRef) return fail(`${methodOf(noRef.methodUuid).name} pide referencia (número del voucher o de la transferencia).`)
    setError(null)
    setBusy(true)
    try {
      const full = { ...body, payments: payments() }
      const sig = JSON.stringify(full)
      if (attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() }
      const pv = await previewSale(full)
      const tokens = {}
      for (const [k, need] of Object.entries(pv.needs || {})) {
        if (skipNeed?.(k, need)) continue
        const token = await askPin({ key: k, ...need })
        if (!token) {
          setBusy(false)
          return fail('Se canceló la autorización.')
        }
        tokens[k] = token
      }
      const sale = await submit({
        ...full,
        ...(notes?.trim() && { notes: notes.trim() }),
        idempotencyKey: attempt.current.key,
        ...(Object.keys(tokens).length && { authorizations: tokens }),
      })
      onDone(sale)
    } catch (err) {
      fail(toApiError(err).message)
    } finally {
      setBusy(false)
    }
    return undefined
  }

  useImperativeHandle(ref, () => ({
    charge,
    /** F8: lleva el foco al «Recibido» (o al primer valor) para escribir con cuánto paga y cobrar con Enter. */
    focus: () => {
      const el = (fin ? downRef.current : receivedRef.current) ?? document.querySelector('[data-pay-first]')
      el?.focus()
      el?.select?.()
    },
  }))

  const onKey = (e) => {
    if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'INPUT') {
      e.preventDefault()
      charge()
    }
  }

  return (
    <section className={s.pay} aria-label="Cobro" onKeyDown={onKey}>
      <div className={s.pay__head}>
        <span className={s.pay__title}>
          <Wallet size={16} /> Pago
        </span>
        {!fin && !single && <span className={s.pay__mixed}>Pago mixto · {rows.length} medios</span>}
      </div>

      {/* Medios a un toque: el resaltado se desliza al medio elegido */}
      <div className={s.methods} role="group" aria-label="Medio de pago">
        {methods.map((m) => {
          const Icon = ICON[m.kind] ?? Wallet
          const on = fin ? m.kind === 'financing' : single ? primary?.uuid === m.uuid : rows.some((r) => r.methodUuid === m.uuid)
          const blocked = Boolean(guard(m))
          return (
            <button key={m.uuid} type="button" aria-pressed={on} className={cn(s.method, on && s['method--on'], blocked && s['method--muted'])} onClick={() => pickMethod(m)} disabled={disabled}>
              {on && <motion.span layoutId={fin || single ? 'nx-pay-method' : undefined} className={s.method__glow} transition={SPRING} />}
              <Icon size={18} />
              <span>{m.name}</span>
            </button>
          )
        })}
      </div>

      {fin ? (
        <FinancingInline
          ref={downRef}
          financiers={financiers}
          value={fin}
          onChange={(v) => {
            setFin(v)
            setError(null)
          }}
          total={total}
          downMethods={downMethods}
          disabled={disabled}
        />
      ) : (
        <>
          <div className={s.payRows}>
            <AnimatePresence initial={false}>
              {rows.map((r, i) => {
                const m = methodOf(r.methodUuid)
                if (!m) return null
                const cash = m.kind === 'cash'
                return (
                  <motion.div key={r.id} layout className={s.payRow} initial={{ opacity: 0, y: -8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.14 } }} transition={SPRING}>
                    <div className={s.payRow__head}>
                      <span className={s.payRow__badge}>
                        {(() => {
                          const Icon = ICON[m.kind] ?? Wallet
                          return <Icon size={15} />
                        })()}
                      </span>
                      <strong>{m.name}</strong>
                      {!single && (
                        <button type="button" className={s.remove} aria-label={`Quitar ${m.name}`} onClick={() => removeRow(r.id)}>
                          <X size={15} />
                        </button>
                      )}
                    </div>
                    <div className={s.payRow__fields}>
                      {cash ? (
                        <>
                          <MoneyInput label="Valor" value={String(cashAmount)} disabled onValueChange={() => {}} />
                          <MoneyInput ref={receivedRef} label="Recibido" value={r.received} placeholder="Con cuánto paga" onValueChange={(v) => setRow(r.id, { received: v })} disabled={disabled} />
                        </>
                      ) : (
                        <>
                          <MoneyInput label="Valor" value={single ? String(amountOf(r)) : r.amount} disabled={single || disabled} onValueChange={(v) => setRow(r.id, { amount: v })} data-pay-first={i === 0 ? '' : undefined} />
                          {m.kind === 'credit' ? (
                            <p className={s.payRow__note}>Queda debiendo {customer.name}</p>
                          ) : m.kind === 'customer_credit' ? (
                            <p className={s.payRow__note}>Disponible {formatMoney(storeCredit)}</p>
                          ) : (
                            <label className={s.field}>
                              <span>Referencia{m.requiresReference && <em> *</em>}</span>
                              <input value={r.reference} placeholder={m.requiresReference ? 'Voucher o comprobante' : 'Opcional'} onChange={(e) => setRow(r.id, { reference: e.target.value })} disabled={disabled} />
                            </label>
                          )}
                        </>
                      )}
                    </div>
                    {cash && cashAmount > 0 && (
                      <div className={s.bills} aria-label="Billetes rápidos">
                        {bills.map((b) => (
                          <motion.button key={b} type="button" whileTap={{ scale: 0.94 }} className={cn(num(r.received) === b && s['bill--on'])} onClick={() => setRow(r.id, { received: String(b) })} disabled={disabled}>
                            {b === cashAmount ? 'Exacto' : formatMoney(b)}
                          </motion.button>
                        ))}
                      </div>
                    )}
                  </motion.div>
                )
              })}
            </AnimatePresence>
          </div>

          <button type="button" className={s.addMethod} onClick={() => addRow()} disabled={disabled || rows.length >= methods.length}>
            <Plus size={16} /> Otro medio de pago
          </button>

          <motion.div layout className={cn(s.change, missing > 0.009 && s['change--due'])} aria-live="polite">
            <span>{missing > 0.009 ? 'Falta por cubrir' : 'Cambio'}</span>
            <strong>
              <AnimatedNumber value={missing > 0.009 ? missing : change} format={(n) => formatMoney(Math.round(n))} duration={350} />
            </strong>
          </motion.div>
          {onlyCash && payable !== total && total > 0 && <p className={s.pay__hint}>Efectivo redondeado desde {formatMoney(total)}.</p>}
        </>
      )}
      <AnimatePresence>
        {error && (
          <motion.p role="alert" className={s.pay__error} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      {pin && (
        <SupervisorAuthorizationDialog
          open
          onOpenChange={(o) => {
            if (!o) {
              setPin(null)
              resolver.current?.(null)
            }
          }}
          action={pin.action}
          pct={pin.pct && Number(pin.pct) > 0 ? Number(pin.pct) : undefined}
          summary={PIN_LABEL[pin.key]}
          onAuthorized={(r) => {
            const resolve = resolver.current
            resolver.current = null
            setPin(null)
            resolve?.(r.token)
          }}
        />
      )}
    </section>
  )
})
