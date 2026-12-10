import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowRight, Banknote, Check, ClipboardCheck, Gift, HandCoins, Handshake, Minus, PackageCheck, Plus, ShieldCheck, Undo2 } from 'lucide-react'
import { Button, Input, Skeleton, StudioDialog, StudioPreview, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { SupervisorAuthorizationDialog } from '../../access/components/SupervisorAuthorizationDialog'
import { Notice } from '../../settings/components/SettingsSection'
import { useReturnActions, useReturnable } from '../api/returns.api'
import { CONDITION, GRADIENT, REFUND, num, qty } from '../labels'
import p from '../../purchases/components/purchases.module.css'
import s from './returns.module.css'

const STEPS = [
  { key: 'que', label: 'Qué se devuelve', hint: 'Productos y estado', icon: PackageCheck },
  { key: 'como', label: 'Cómo se reembolsa', hint: 'Efectivo o saldo', icon: HandCoins },
  { key: 'ok', label: 'Confirmar', hint: 'Revisa y registra', icon: ClipboardCheck },
]
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

function Stepper({ value, max, decimals, onChange, label }) {
  const step = (d) => onChange(Math.min(max, Math.max(0, r2(num(value) + d))))
  return (
    <div className={s.stepper} role="group" aria-label={label}>
      <button type="button" onClick={() => step(-1)} disabled={num(value) <= 0} aria-label="Menos">
        <Minus size={14} />
      </button>
      <input
        inputMode={decimals ? 'decimal' : 'numeric'}
        value={value}
        aria-label={label}
        onChange={(e) => {
          const raw = e.target.value.replace(',', '.')
          if (raw === '' || (decimals ? /^\d*\.?\d{0,3}$/ : /^\d*$/).test(raw)) onChange(raw === '' ? '' : Math.min(max, num(raw)))
        }}
      />
      <button type="button" onClick={() => step(1)} disabled={num(value) >= max} aria-label="Más">
        <Plus size={14} />
      </button>
    </div>
  )
}

/**
 * Asistente de devolución (DV-) sobre una venta: qué productos y en qué estado vuelven, cómo se reembolsa (primero
 * baja la deuda de esa venta; el resto en efectivo o saldo a favor) y confirmación. Si quien registra no puede aprobar,
 * pide el PIN de un supervisor. La clave de idempotencia nace al abrir y se reutiliza en cada reintento.
 */
export function ReturnStudio({ saleUuid, onClose, onDone }) {
  const info = useReturnable(saleUuid).data
  const { create } = useReturnActions()
  const [step, setStep] = useState('que')
  const [dir, setDir] = useState(1)
  const [picks, setPicks] = useState({}) // saleLineUuid → { quantity, condition }
  const [refund, setRefund] = useState('cash')
  const [reason, setReason] = useState('')
  const [notes, setNotes] = useState('')
  const [pin, setPin] = useState(false)
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const index = STEPS.findIndex((x) => x.key === step)

  const lines = info?.lines ?? []
  const chosen = lines.filter((l) => num(picks[l.uuid]?.quantity) > 0)
  const valueOf = (l) => r2(num(picks[l.uuid]?.quantity) * num(l.unitValue))
  const total = r2(chosen.reduce((a, l) => a + valueOf(l), 0))
  const toDebt = Math.min(total, num(info?.pending))
  // Venta financiada (BR-FIN-006): después de la deuda se rebaja lo que cubre la financiera; solo el resto vuelve al cliente
  const fin = info?.financing
  const toFin = fin ? Math.min(r2(total - toDebt), num(fin.pending)) : 0
  const rest = r2(total - toDebt - toFin)
  const noCash = toDebt > 0 ? 'receivable' : 'financier'
  const session = info?.session
  const isDefault = info?.customer.isDefault
  const set = (uuid, patch) => setPicks((x) => ({ ...x, [uuid]: { quantity: 0, condition: 'sellable', ...x[uuid], ...patch } }))

  const check = (k) => {
    if (k === 'que' && !chosen.length) return 'Elige al menos un producto y cuántas unidades vuelven.'
    if (k === 'como' && rest > 0 && refund === 'store_credit' && isDefault) return 'El saldo a favor necesita un cliente identificado; reembolsa en efectivo.'
    if (k === 'como' && rest > 0 && refund === 'cash' && !session) return 'Para devolver efectivo abre tu turno de caja (o reembolsa como saldo a favor).'
    if (k === 'como' && rest > 0 && refund === 'cash' && !session.sameBranch) return 'Tu turno es de otra sucursal: el efectivo se devuelve en la sucursal donde se vendió.'
    if (k === 'como' && rest > 0 && refund === 'cash' && rest > num(session.cash)) return `En tu caja solo debería haber ${formatMoney(session.cash)}.`
    if (k === 'como' && reason.trim().length < 3) return 'Escribe el motivo de la devolución.'
    return null
  }
  const go = (target) => {
    const t = STEPS.findIndex((x) => x.key === target)
    if (t < 0 || t === index) return
    for (let i = index; i < t; i += 1) {
      const msg = check(STEPS[i].key)
      if (msg) return setError(msg)
    }
    setError(null)
    setDir(t > index ? 1 : -1)
    setStep(target)
    return undefined
  }
  const save = async (authorizationToken) => {
    const msg = check('que') || check('como')
    if (msg) return setError(msg)
    setError(null)
    try {
      const r = await create.mutateAsync({
        idempotencyKey: key,
        saleId: saleUuid,
        refundMethod: refund,
        reason: reason.trim(),
        notes: notes.trim() || null,
        ...(authorizationToken && { authorizationToken }),
        lines: chosen.map((l) => ({ saleLineId: l.uuid, quantity: String(picks[l.uuid].quantity), condition: picks[l.uuid].condition })),
      })
      setPin(false)
      onDone?.(r)
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'AUTHORIZATION_REQUIRED') setPin(true)
      else setError(e.message)
    }
    return undefined
  }

  const blocked = info && !info.open
  const content = {
    que: !info ? (
      <Skeleton height={260} radius={16} />
    ) : blocked ? (
      <Notice icon={<AlertTriangle size={18} />} tone="warning">
        {info.sale.status !== 'completed' ? 'La venta está anulada: no admite devoluciones.' : `El plazo de devolución de esta venta terminó el ${formatDate(info.deadline)} (${info.returnDays} días).`}
      </Notice>
    ) : (
      <div className={p.editor}>
        <span className={p.muted}>
          Plazo hasta el <strong>{formatDate(info.deadline)}</strong>. Marca cuántas unidades vuelven y en qué estado llegan.
        </span>
        <div className={p.rows}>
          {lines.map((l, i) => {
            const pk = picks[l.uuid] ?? { quantity: 0, condition: 'sellable' }
            const left = num(l.returnable)
            const on = num(pk.quantity) > 0
            return (
              <motion.div key={l.uuid} className={cn(s.item, on && s['item--on'], left <= 0 && s['item--done'])} initial={{ opacity: 0, y: 8 }} animate={{ opacity: left <= 0 ? 0.55 : 1, y: 0, transition: { delay: Math.min(i, 8) * 0.03 } }}>
                <span className={s.item__name}>
                  <strong>{l.product.name}</strong>
                  <small>
                    Vendidas {qty(l.quantity)} {l.unit.name.toLowerCase()}
                    {num(l.returned) > 0 && ` · ya devueltas ${qty(l.returned)}`} · {formatMoney(l.unitValue)} c/u
                  </small>
                </span>
                {left > 0 ? <Stepper label={`Cantidad a devolver de ${l.product.name}`} value={pk.quantity} max={left} decimals={l.unit.allowsDecimals} onChange={(v) => set(l.uuid, { quantity: v })} /> : <small className={p.muted}>Ya se devolvió todo</small>}
                <strong className={cn(s.item__value, 'nx-num')}>{on ? formatMoney(valueOf(l)) : '—'}</strong>
                <AnimatePresence initial={false}>
                  {on && (
                    <motion.div className={s.item__conditions} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
                      {Object.entries(CONDITION).map(([k, c]) => (
                        <button key={k} type="button" className={cn(s.chip, pk.condition === k && s[`chip--${k}`])} onClick={() => set(l.uuid, { condition: k })} title={c.hint} aria-pressed={pk.condition === k}>
                          {k === 'warranty' ? <ShieldCheck size={13} /> : k === 'sellable' ? <PackageCheck size={13} /> : <AlertTriangle size={13} />}
                          {c.label}
                          {pk.condition === k && <small style={{ opacity: 0.85 }}>· {c.hint}</small>}
                        </button>
                      ))}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            )
          })}
        </div>
      </div>
    ),
    como: info && (
      <div className={p.editor}>
        {toDebt > 0 && (
          <Notice icon={<HandCoins size={18} />}>
            {info.customer.name} todavía debe {formatMoney(info.pending)} de esta venta: <strong>{formatMoney(toDebt)}</strong> se descuentan de esa deuda.
            {rest > 0 ? ` El resto (${formatMoney(rest)}) se le devuelve.` : ' No se le entrega dinero.'}
          </Notice>
        )}
        {toFin > 0 && (
          <Notice icon={<Handshake size={18} />}>
            Esta venta la financió <strong>{fin.financier.name}</strong>: <strong>{formatMoney(toFin)}</strong> se le rebajan a lo que te debe (no sale de la caja).
            {rest > 0 ? ` Al cliente se le devuelve ${formatMoney(rest)} (su cuota inicial).` : ' Al cliente no se le entrega dinero: el resto lo arregla con la financiera.'}
          </Notice>
        )}
        {rest > 0 && (
          <div className={s.refunds} role="radiogroup" aria-label="Cómo se reembolsa">
            <button type="button" role="radio" aria-checked={refund === 'cash'} className={cn(s.refund, refund === 'cash' && s['refund--on'])} onClick={() => setRefund('cash')}>
              <span className={s.refund__icon} style={{ background: GRADIENT.cash }}>
                <Banknote size={20} />
              </span>
              <span>
                <strong>Efectivo</strong>
                <small>{session ? `Sale de tu turno ${session.number} · en caja ${formatMoney(session.cash)}` : 'Necesitas tu turno de caja abierto'}</small>
              </span>
            </button>
            <button type="button" role="radio" aria-checked={refund === 'store_credit'} disabled={isDefault} className={cn(s.refund, refund === 'store_credit' && s['refund--on'])} onClick={() => setRefund('store_credit')}>
              <span className={s.refund__icon} style={{ background: GRADIENT.store_credit }}>
                <Gift size={20} />
              </span>
              <span>
                <strong>Saldo a favor</strong>
                <small>{isDefault ? 'Solo para clientes identificados' : `Lo usa en su próxima compra · hoy tiene ${formatMoney(info.customer.storeCredit)}`}</small>
              </span>
            </button>
          </div>
        )}
        {rest > 0 && refund === 'store_credit' && <span className={p.muted}>¿Es un cambio? Registra la devolución a saldo a favor y luego, en el POS, cobra el producto nuevo con «Saldo a favor».</span>}
        <Input label="Motivo" placeholder="Ej.: No funcionó, talla equivocada, cambio por otro producto" value={reason} onChange={(e) => setReason(e.target.value)} maxLength={255} autoFocus />
        <Input label="Observaciones" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={255} />
      </div>
    ),
    ok: info && (
      <div className={p.editor}>
        <StudioTiles
          items={[
            { key: 'n', label: 'Productos', value: chosen.length },
            { key: 'u', label: 'Unidades', value: qty(chosen.reduce((a, l) => a + num(picks[l.uuid].quantity), 0)) },
            ...(toDebt > 0 || !fin ? [{ key: 'd', label: 'A la deuda', value: formatMoney(toDebt) }] : []),
            ...(fin ? [{ key: 'f', label: `Rebaja a ${fin.financier.name}`, value: formatMoney(toFin) }] : []),
            { key: 'r', label: rest > 0 ? REFUND[refund] : 'Reembolso', value: formatMoney(rest) },
          ]}
        />
        <div className={p.rows}>
          {chosen.map((l) => (
            <div key={l.uuid} className={p.row} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <span className={p.row__name}>
                <strong>
                  {qty(picks[l.uuid].quantity)} × {l.product.name}
                </strong>
                <small>{CONDITION[picks[l.uuid].condition].label} · {CONDITION[picks[l.uuid].condition].hint}</small>
              </span>
              <strong className="nx-num">{formatMoney(valueOf(l))}</strong>
            </div>
          ))}
        </div>
        {info.needsAuthorization && (
          <Notice icon={<ShieldCheck size={18} />}>Al registrar se pedirá el PIN de un supervisor.</Notice>
        )}
        <div className={p.totals}>
          <div>
            <span>Valor estimado (precio, descuento e IVA de la venta)</span>
            <strong className="nx-num">{formatMoney(total)}</strong>
          </div>
          {total > 0 && (
            <div className={s.split} aria-hidden>
              <motion.span style={{ width: `${(toDebt / total) * 100}%`, background: '#5fa8ff' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} />
              {toFin > 0 && <motion.span style={{ width: `${(toFin / total) * 100}%`, background: fin.financier.color || '#8b5cf6' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1, transition: { delay: 0.05 } }} />}
              <motion.span style={{ width: `${(rest / total) * 100}%`, background: refund === 'cash' ? '#fbbf24' : '#c084fc' }} initial={{ scaleX: 0 }} animate={{ scaleX: 1, transition: { delay: 0.1 } }} />
            </div>
          )}
          <div className={p.totals__grand}>
            <span>{rest > 0 ? `Se devuelve en ${REFUND[refund].toLowerCase()}` : toFin > 0 ? `Se rebaja a ${fin.financier.name}` : 'Se descuenta de la deuda'}</span>
            <strong className="nx-num">{formatMoney(rest > 0 ? rest : toDebt + toFin)}</strong>
          </div>
          <small style={{ color: 'var(--nx-silver-300)', fontSize: 12 }}>El valor exacto lo calcula el sistema con los valores congelados de la venta {info.sale.number}.</small>
        </div>
      </div>
    ),
  }

  return (
    <>
      <StudioDialog
        open={Boolean(saleUuid)}
        onOpenChange={(v) => !v && !create.isPending && onClose()}
        kicker="Nueva devolución"
        kickerIcon={<Undo2 size={16} />}
        preview={
          info && (
            <StudioPreview
              media={<Undo2 size={28} />}
              mediaStyle={{ background: rest > 0 ? GRADIENT[refund] : GRADIENT[noCash], color: '#fff' }}
              title={`Devolución de ${info.sale.number}`}
              subtitle={info.customer.name}
              highlight={{ label: 'Valor a devolver', value: formatMoney(total), badge: total > 0 ? (rest > 0 ? REFUND[refund] : REFUND[noCash]) : null, tone: 'loss' }}
              chips={[{ key: 'd', label: `Venta del ${formatDate(info.sale.date)}` }, { key: 't', label: `Total ${formatMoney(info.sale.total)}` }, num(info.pending) > 0 && { key: 'p', label: `Debe ${formatMoney(info.pending)}` }, num(fin?.pending) > 0 && { key: 'f', label: `${fin.financier.name} cubre ${formatMoney(fin.pending)}` }].filter(Boolean)}
            />
          )
        }
        steps={STEPS}
        step={step}
        onStepChange={go}
        wizard
        done={new Set(STEPS.slice(0, index).map((x) => x.key))}
        direction={dir}
        title={{ que: '¿Qué devuelve el cliente?', como: '¿Cómo se le devuelve el dinero?', ok: 'Revisa la devolución' }[step]}
        description={{ que: 'Vendible vuelve al inventario; averiado se registra como pérdida; garantía se reclama al proveedor.', como: 'Ventas con tarjeta o transferencia también se reembolsan en efectivo o saldo a favor.', ok: 'Al registrar se mueven inventario, caja o saldo, cartera y contabilidad en una sola operación.' }[step]}
        asideNote="La devolución queda ligada a la venta original (DV-) y solo se corrige anulándola el mismo día."
        footer={
          <>
            <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || create.isPending}>
              Atrás
            </Button>
            <StudioSpacer />
            {index < STEPS.length - 1 ? (
              <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />} disabled={!info || blocked}>
                Siguiente
              </Button>
            ) : (
              <Button iconLeft={<Check />} onClick={() => save()} loading={create.isPending}>
                Registrar devolución
              </Button>
            )}
          </>
        }
      >
        {content[step]}
        <AnimatePresence>
          {error && (
            <motion.p className={p.overdue} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </StudioDialog>
      {pin && info && (
        <SupervisorAuthorizationDialog open onOpenChange={(o) => !o && setPin(false)} action="returns.approve" summary={`Devolución de ${info.sale.number} · ${formatMoney(total)} · ${reason.trim()}`} onAuthorized={(r) => save(r.token)} />
      )}
    </>
  )
}
