import { forwardRef } from 'react'
import { AnimatePresence, LayoutGroup, motion } from 'motion/react'
import { Banknote, Check, CreditCard, Handshake, Landmark, Wallet } from 'lucide-react'
import { AnimatedNumber, MoneyInput } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney, initials } from '../../../lib/format'
import { financingSummary, pctText } from '../labels'
import s from '../financiers.module.css'

const money = (n) => formatMoney(Math.round(n))
const ICON = { cash: Banknote, card: CreditCard, transfer: Landmark }
const SPRING = { type: 'spring', stiffness: 460, damping: 34 }

/** Una línea del resumen con número animado. */
function Line({ label, value, sign, tone, tag, big }) {
  return (
    <motion.div layout className={cn(s.sum__line, tone && s[`sum__line--${tone}`], big && s['sum__line--big'])} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
      <span>
        {label}
        {tag && <em>{tag}</em>}
      </span>
      <strong className="nx-num">
        {sign}
        <AnimatedNumber value={value} format={money} duration={420} />
      </strong>
    </motion.div>
  )
}

/**
 * Pago con financiera dentro del panel de cobro (sin ventana aparte, ajuste del usuario 07/12/2026):
 * elegir la financiera → escribir la cuota inicial (valor libre) y con qué la paga → resumen tipo recibo en vivo.
 * Recargo = % de la financiera sobre TODO el precio; lo cobra la financiera al cliente (no es ganancia de la tienda).
 * value = { financierUuid, down, downMethodUuid, received, reference }
 */
export const FinancingInline = forwardRef(function FinancingInline({ financiers, value, onChange, total, downMethods, disabled }, downRef) {
  const f = financiers.find((x) => x.uuid === value.financierUuid)
  const sum = financingSummary({
    total,
    down: value.down,
    pct: f?.surchargePct,
  })
  const downMethod = downMethods.find((m) => m.uuid === value.downMethodUuid) ?? downMethods[0]
  const cash = downMethod?.kind === 'cash'
  const received = value.received === '' ? sum.down : Number(value.received) || 0
  const change = cash && sum.down > 0 ? Math.max(0, received - sum.down) : 0
  const bills = [...new Set([sum.down, ...[5000, 10000, 20000, 50000, 100000].map((b) => Math.ceil(sum.down / b) * b)])].filter((b) => b >= sum.down && b > 0).slice(0, 4)
  const set = (patch) => onChange({ ...value, ...patch })

  return (
    <motion.div className={s.inline} style={{ '--fin': f?.color || '#6C2BD9' }} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={SPRING}>
      {/* 1. Financiera */}
      <div className={s.inline__block}>
        <span className={s.inline__label}>
          <b>1</b> Financiera
        </span>
        <LayoutGroup id="nx-fin-inline">
          <div className={s.pills} role="radiogroup" aria-label="Financiera">
            {financiers.map((x, i) => {
              const on = x.uuid === value.financierUuid
              return (
                <motion.button
                  key={x.uuid}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  className={cn(s.pill, on && s['pill--on'])}
                  style={{ '--fin': x.color || '#6C2BD9' }}
                  onClick={() => {
                    set({ financierUuid: x.uuid })
                    setTimeout(() => downRef?.current?.focus(), 60)
                  }}
                  disabled={disabled}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{
                    opacity: 1,
                    scale: 1,
                    transition: { delay: i * 0.04 },
                  }}
                  whileTap={{ scale: 0.95 }}
                >
                  {on && <motion.span layoutId="nx-fin-pill" className={s.pill__bg} transition={SPRING} />}
                  <span className={s.pill__logo}>{initials(x.name)}</span>
                  <span className={s.pill__name}>{x.name}</span>
                  <span className={s.pill__pct}>+{pctText(x.surchargePct)}</span>
                  <AnimatePresence>
                    {on && (
                      <motion.span className={s.pill__check} initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                        <Check size={11} strokeWidth={3.5} />
                      </motion.span>
                    )}
                  </AnimatePresence>
                </motion.button>
              )
            })}
          </div>
        </LayoutGroup>
      </div>

      {/* 2. Cuota inicial: valor libre, entra a la caja (o al medio elegido) */}
      <div className={s.inline__block}>
        <span className={s.inline__label}>
          <b>2</b> Cuota inicial <small>lo que paga hoy el cliente</small>
        </span>
        <div className={s.downRow}>
          <MoneyInput ref={downRef} label="Valor de la cuota inicial" value={value.down} placeholder="0" onValueChange={(v) => set({ down: v })} disabled={disabled || !f} data-pay-first="" />
          {sum.down > 0 && (
            <div className={s.medium} role="radiogroup" aria-label="Con qué paga la cuota inicial">
              {downMethods.map((m) => {
                const Icon = ICON[m.kind] ?? Wallet
                const on = m.uuid === downMethod?.uuid
                return (
                  <button
                    key={m.uuid}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    className={cn(s.medium__opt, on && s['medium__opt--on'])}
                    onClick={() =>
                      set({
                        downMethodUuid: m.uuid,
                        received: '',
                        reference: '',
                      })
                    }
                    disabled={disabled}
                  >
                    {on && <motion.span layoutId="nx-fin-medium" className={s.medium__bg} transition={SPRING} />}
                    <Icon size={15} />
                    {m.name.split(' ')[0]}
                  </button>
                )
              })}
            </div>
          )}
        </div>
        <AnimatePresence initial={false}>
          {sum.down > 0 && cash && (
            <motion.div key="cash" className={s.reveal} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <div className={s.cashRow}>
                <MoneyInput label="Recibido" value={value.received} placeholder={`Exacto ${money(sum.down)}`} onValueChange={(v) => set({ received: v })} disabled={disabled} />
                <div className={s.bills}>
                  {bills.map((b) => (
                    <motion.button key={b} type="button" whileTap={{ scale: 0.93 }} className={cn(Number(value.received) === b && s['bills--on'])} onClick={() => set({ received: String(b) })} disabled={disabled}>
                      {b === sum.down ? 'Exacto' : money(b)}
                    </motion.button>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
          {sum.down > 0 && !cash && downMethod?.requiresReference && (
            <motion.label key="ref" className={s.refField} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }}>
              <span>Referencia *</span>
              <input value={value.reference} placeholder="Voucher o comprobante" onChange={(e) => set({ reference: e.target.value })} disabled={disabled} />
            </motion.label>
          )}
        </AnimatePresence>
      </div>

      {/* 3. Resumen tipo recibo */}
      <AnimatePresence mode="popLayout">
        {f ? (
          <motion.div key="sum" layout className={s.sum} initial={{ opacity: 0, y: 12, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0 }} transition={SPRING} aria-live="polite">
            <span className={s.sum__glow} aria-hidden="true" />
            <div className={s.sum__head}>
              <Handshake size={16} />
              <span>Venta con {f.name}</span>
            </div>
            <Line label="Precio de la venta" value={total} />
            <Line label={`Recargo ${pctText(f.surchargePct)}`} tag={f.name} value={sum.surcharge} sign="+ " />
            <Line label="Total con financiera" value={sum.totalWith} big />
            <div className={s.sum__rule} />
            <Line label={`Cuota inicial hoy${sum.down > 0 ? ` · ${downMethod?.name ?? ''}` : ''}`} value={sum.down} sign="− " tone="paid" />
            <Line label={`Queda debiendo a ${f.name}`} value={sum.owes} tone="owe" />
            <AnimatePresence>{change > 0 && <Line key="ch" label="Cambio" value={change} tone="change" />}</AnimatePresence>
            <p className={s.sum__foot}>
              {f.name} te paga <strong>{money(sum.financed)}</strong>. El recargo es de {f.name}: no entra a tu caja ni a tu ganancia.
            </p>
          </motion.div>
        ) : (
          <motion.p key="hint" className={s.inline__hint} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            Elige la financiera para ver el total con recargo.
          </motion.p>
        )}
      </AnimatePresence>
    </motion.div>
  )
})
