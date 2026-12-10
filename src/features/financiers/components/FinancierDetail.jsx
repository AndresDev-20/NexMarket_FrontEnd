import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Ban, Building2, HandCoins, History, Landmark, Pencil, Receipt, Vault, Wallet } from 'lucide-react'
import { Button, ConfirmDialog, EmptyState, Input, MoneyInput, StudioDialog, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useFinancier, useFinancierActions } from '../api/financiers.api'
import { ENTRY_LABELS } from '../labels'
import { FinancierCard } from './FinancierCard'
import s from '../financiers.module.css'

const num = (v) => Number(v) || 0
const DESTINATIONS = [
  { value: 'bank', label: 'Bancos', icon: Building2, hint: 'Consignación o transferencia' },
  { value: 'vault', label: 'Caja general', icon: Vault, hint: 'Efectivo fuera de los turnos' },
]

/** Formulario del pago que hace la financiera a la tienda (baja su saldo; entra a Bancos o a la Caja general). */
function PaymentForm({ financier: f, onDone }) {
  const { pay } = useFinancierActions()
  const [amount, setAmount] = useState(String(Math.round(num(f.balance))))
  const [destination, setDestination] = useState('bank')
  const [reference, setReference] = useState('')
  const [error, setError] = useState(null)
  const attempt = useRef({ sig: null, key: null })
  const value = num(amount)
  const over = value > num(f.balance) + 0.009

  const submit = async (e) => {
    e.preventDefault()
    if (!(value > 0)) return setError('Escribe el valor que pagó la financiera.')
    if (over) return setError(`${f.name} solo debe ${formatMoney(f.balance)}.`)
    setError(null)
    const body = { amount: String(value), destination, ...(reference.trim() && { reference: reference.trim() }) }
    const sig = JSON.stringify(body)
    // Misma intención (reintento) → misma clave; si cambió el pago, clave nueva (BR-FIN-005)
    if (attempt.current.sig !== sig) attempt.current = { sig, key: crypto.randomUUID() }
    try {
      await pay.mutateAsync({ uuid: f.uuid, idempotencyKey: attempt.current.key, ...body })
      attempt.current = { sig: null, key: null }
      onDone()
    } catch {
      /* el toast ya muestra el error */
    }
    return undefined
  }

  return (
    <form className={s.payForm} onSubmit={submit} noValidate>
      <MoneyInput label="Valor recibido" value={amount} onValueChange={setAmount} error={over ? `Máximo ${formatMoney(f.balance)}` : undefined} autoFocus />
      <div className={s.payForm__quick}>
        <button type="button" onClick={() => setAmount(String(Math.round(num(f.balance))))}>
          Todo ({formatMoney(f.balance)})
        </button>
        <button type="button" onClick={() => setAmount(String(Math.round(num(f.balance) / 2)))}>
          La mitad
        </button>
      </div>
      <div className={s.dest} role="radiogroup" aria-label="¿A dónde entró la plata?">
        {DESTINATIONS.map((d) => {
          const on = destination === d.value
          return (
            <button key={d.value} type="button" role="radio" aria-checked={on} className={cn(s.dest__opt, on && s['dest__opt--on'])} onClick={() => setDestination(d.value)}>
              {on && <motion.span layoutId="nx-fin-dest" className={s.dest__bg} transition={{ type: 'spring', stiffness: 480, damping: 36 }} />}
              <d.icon size={18} />
              <span>
                <strong>{d.label}</strong>
                <small>{d.hint}</small>
              </span>
            </button>
          )
        })}
      </div>
      <Input label="Referencia" placeholder="N.° de consignación o transferencia (opcional)" value={reference} onChange={(e) => setReference(e.target.value)} maxLength={80} />
      <AnimatePresence>
        {error && (
          <motion.p role="alert" className={s.error} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      <Button type="submit" iconLeft={<HandCoins />} loading={pay.isPending} disabled={!(value > 0) || over}>
        Registrar pago de {formatMoney(value)}
      </Button>
    </form>
  )
}

/** Ficha de una financiera: saldo, movimientos, pagos recibidos y registrar un pago nuevo. */
export function FinancierDetail({ open, onOpenChange, uuid, onEdit }) {
  const { can } = useAuth()
  const canManage = can({ permission: 'financiers.manage' })
  const q = useFinancier(uuid)
  const f = q.data
  const { voidPayment } = useFinancierActions()
  const [step, setStep] = useState('moves')
  const [voiding, setVoiding] = useState(null)
  const steps = [
    { key: 'moves', label: 'Movimientos', hint: 'Ventas y pagos', icon: History },
    { key: 'payments', label: 'Pagos recibidos', hint: 'Lo que ya te pagó', icon: Receipt },
    ...(canManage ? [{ key: 'pay', label: 'Registrar pago', hint: 'Baja su saldo', icon: HandCoins }] : []),
  ]
  const received = f?.payments.filter((p) => p.status !== 'voided').reduce((a, p) => a + num(p.amount), 0) ?? 0
  const salesCount = f?.entries.filter((e) => e.type === 'sale').length ?? 0

  return (
    <>
      <StudioDialog
        open={open}
        onOpenChange={onOpenChange}
        kicker="Financiera"
        kickerIcon={<Landmark size={16} />}
        preview={f && <FinancierCard financier={f} balance={f.balance} />}
        steps={steps}
        step={step}
        onStepChange={setStep}
        title={f?.name ?? 'Financiera'}
        description={f?.notes || 'Lo financiado en el POS queda aquí hasta que la financiera te lo pague.'}
        loading={!f}
        asideNote="Pagos y anulaciones quedan en la auditoría y en los asientos internos."
        footer={
          <>
            {canManage && (
              <Button variant="ghost" iconLeft={<Pencil />} onClick={onEdit}>
                Editar
              </Button>
            )}
            <StudioSpacer />
            {canManage && step !== 'pay' && num(f?.balance) > 0 && (
              <Button iconLeft={<HandCoins />} onClick={() => setStep('pay')}>
                Registrar pago
              </Button>
            )}
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cerrar
            </Button>
          </>
        }
      >
        {f && (
          <div className={s.detail}>
            <StudioTiles
              items={[
                { key: 'bal', label: num(f.balance) < 0 ? 'Le debes' : 'Te debe', value: formatMoney(Math.abs(num(f.balance))), hint: num(f.balance) < 0 ? 'Por devoluciones después de su pago; se compensa con ventas nuevas' : undefined, icon: <Wallet size={16} />, tone: num(f.balance) < 0 ? 'loss' : num(f.balance) > 0 ? 'info' : 'good' },
                { key: 'rec', label: 'Pagos recibidos', value: formatMoney(received), hint: (() => { const c = f.payments.filter((p) => p.status !== 'voided').length; return `${c} ${c === 1 ? 'pago' : 'pagos'}` })(), icon: <HandCoins size={16} />, tone: 'good' },
                { key: 'sales', label: 'Ventas financiadas', value: salesCount, hint: 'en los últimos movimientos', icon: <Receipt size={16} /> },
              ]}
            />
            {step === 'moves' &&
              (f.entries.length === 0 ? (
                <EmptyState compact icon={<History />} title="Sin movimientos" description="Cuando vendas con esta financiera en el POS, aparecerá aquí." />
              ) : (
                <ul className={s.moves}>
                  {f.entries.map((e, i) => {
                    const meta = ENTRY_LABELS[e.type] ?? { label: e.type, tone: 'debit' }
                    const debit = num(e.debit) > 0
                    return (
                      <motion.li key={e.uuid} className={s.move} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 12) * 0.025, ease: EASE } }}>
                        <span className={cn(s.move__icon, s[`move__icon--${meta.tone}`])}>{debit ? <ArrowUpRight size={16} /> : <ArrowDownLeft size={16} />}</span>
                        <span className={s.move__text}>
                          <strong>{meta.label}</strong>
                          <small>
                            {formatDate(e.date)} · {e.description}
                          </small>
                        </span>
                        <strong className={cn('nx-num', s.move__amount, !debit && s['move__amount--credit'])}>
                          {debit ? '+' : '−'}
                          {formatMoney(debit ? e.debit : e.credit)}
                        </strong>
                      </motion.li>
                    )
                  })}
                </ul>
              ))}
            {step === 'payments' &&
              (f.payments.length === 0 ? (
                <EmptyState compact icon={<Receipt />} title="Aún no te ha pagado" description="Registra cada consignación o transferencia de la financiera para bajar su saldo." />
              ) : (
                <ul className={s.moves}>
                  {f.payments.map((p, i) => {
                    const voided = p.status === 'voided'
                    return (
                      <motion.li key={p.uuid} className={cn(s.move, voided && s['move--voided'])} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 12) * 0.03, ease: EASE } }}>
                        <span className={cn(s.move__icon, s['move__icon--credit'])}>{p.destination === 'vault' ? <Vault size={16} /> : <Building2 size={16} />}</span>
                        <span className={s.move__text}>
                          <strong>
                            {p.number} · {p.destinationName ?? (p.destination === 'vault' ? 'Caja general' : 'Bancos')}
                          </strong>
                          <small>
                            {formatDate(p.date)}
                            {p.reference && ` · Ref. ${p.reference}`}
                            {p.createdBy && ` · ${p.createdBy}`}
                            {voided && ` · Anulado: ${p.voidReason}`}
                          </small>
                        </span>
                        <strong className={cn('nx-num', s.move__amount, voided && s.strike)}>{formatMoney(p.amount)}</strong>
                        {canManage && !voided && (
                          <button type="button" className={s.move__void} onClick={() => setVoiding(p)} aria-label={`Anular el pago ${p.number}`}>
                            <Ban size={15} />
                          </button>
                        )}
                      </motion.li>
                    )
                  })}
                </ul>
              ))}
            {step === 'pay' &&
              (num(f.balance) > 0 ? (
                <StudioSection icon={<HandCoins size={18} />} title="¿Cuánto te pagó?" text={`${f.name} te debe ${formatMoney(f.balance)}.`}>
                  <PaymentForm financier={f} onDone={() => setStep('payments')} />
                </StudioSection>
              ) : (
                <EmptyState compact icon={<Wallet />} title={num(f.balance) < 0 ? 'Saldo a su favor' : 'Está al día'} description={num(f.balance) < 0 ? `Le debes ${formatMoney(Math.abs(num(f.balance)))} a ${f.name} por devoluciones; se descuenta de las próximas ventas financiadas.` : `${f.name} no te debe nada en este momento.`} />
              ))}
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={Boolean(voiding)}
        onOpenChange={(o) => !o && setVoiding(null)}
        title={`Anular el pago ${voiding?.number ?? ''}`}
        description={`La financiera volverá a deber ${formatMoney(voiding?.amount)} y se reversa el ingreso a ${voiding?.destination === 'vault' ? 'la Caja general' : 'Bancos'}.`}
        confirmLabel="Anular pago"
        requireReason
        minReasonLength={3}
        loading={voidPayment.isPending}
        onConfirm={async (reason) => {
          try {
            await voidPayment.mutateAsync({ uuid: voiding.uuid, reason, idempotencyKey: crypto.randomUUID() })
            setVoiding(null)
          } catch {
            /* toast */
          }
        }}
      />
    </>
  )
}
