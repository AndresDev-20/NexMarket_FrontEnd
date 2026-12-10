import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, HandCoins, ListChecks, Wallet } from 'lucide-react'
import { Button, Checkbox, Combobox, Input, MoneyInput, Select, Skeleton, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { formatDate, formatMoney } from '../../../lib/format'
import { Notice } from '../../settings/components/SettingsSection'
import { useCollectCatalog, useCustomerStatement, useReceivableActions, useReceivables } from '../api/receivables.api'
import { GRADIENT, num, r2 } from '../labels'
import s from '../../purchases/components/purchases.module.css'

const STEPS = [
  { key: 'deuda', label: 'Qué abona', hint: 'Ventas y valor', icon: ListChecks },
  { key: 'medio', label: 'Cómo paga', hint: 'Medio y referencia', icon: Wallet },
]

/** Reparte un valor entre las ventas pendientes, de la más antigua a la más reciente. */
function spread(value, sales) {
  let left = r2(num(value))
  const out = {}
  for (const x of sales) {
    const take = r2(Math.min(left, num(x.pending)))
    out[x.uuid] = take > 0 ? String(take) : ''
    left = r2(left - take)
  }
  return out
}

/** Abono de un cliente (recibo RC-): total o parcial, aplicado a las ventas a crédito que se elijan. */
export function CollectStudio({ open, onOpenChange, customerId: preset, saleId, onDone }) {
  const summary = useReceivables({ enabled: open && !preset })
  const catalog = useCollectCatalog({ enabled: open }).data
  const methods = catalog?.methods ?? []
  const { pay } = useReceivableActions()
  const [step, setStep] = useState('deuda')
  const [dir, setDir] = useState(1)
  const [customerId, setCustomerId] = useState(preset ?? '')
  const st = useCustomerStatement(customerId).data
  const [amounts, setAmounts] = useState({})
  const [quick, setQuick] = useState('')
  const [seeded, setSeeded] = useState(false)
  const [methodId, setMethodId] = useState('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const index = STEPS.findIndex((x) => x.key === step)
  const sales = st?.openSales ?? []
  const method = methods.find((m) => m.uuid === methodId)
  const total = r2(sales.reduce((a, x) => a + num(amounts[x.uuid]), 0))
  const cashBlocked = method?.kind === 'cash' && !catalog?.session

  // Desde una venta: queda marcada con todo su saldo
  if (!seeded && st) {
    setSeeded(true)
    const x = saleId && sales.find((y) => y.uuid === saleId)
    if (x) setAmounts({ [x.uuid]: String(num(x.pending)) })
  }
  // El efectivo es el medio más común en mostrador: se propone primero
  if (!methodId && methods.length) setMethodId((methods.find((m) => m.kind === 'cash') ?? methods[0]).uuid)

  const check = (k) => {
    if (k === 'deuda' && !customerId) return 'Elige el cliente.'
    if (k === 'deuda' && !(total > 0)) return 'Escribe el valor del abono o marca las ventas que paga.'
    if (k === 'deuda') {
      const over = sales.find((x) => num(amounts[x.uuid]) > num(x.pending))
      if (over) return `A ${over.number} solo le quedan ${formatMoney(over.pending, { decimals: 2 })} por pagar.`
    }
    if (k === 'medio' && !methodId) return 'Elige el medio de pago.'
    if (k === 'medio' && cashBlocked) return 'Para recibir efectivo abre tu turno de caja (o elige otro medio).'
    if (k === 'medio' && method?.requiresReference && !reference.trim()) return `${method.name} pide una referencia (número de la transferencia o del voucher).`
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
  const save = async () => {
    const msg = check('deuda') || check('medio')
    if (msg) return setError(msg)
    try {
      const p = await pay.mutateAsync({
        idempotencyKey: key,
        customerId,
        paymentMethodId: methodId,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
        allocations: sales.filter((x) => num(amounts[x.uuid]) > 0).map((x) => ({ saleId: x.uuid, amount: String(num(amounts[x.uuid])) })),
      })
      onOpenChange(false)
      onDone?.(p)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo registrar el abono.')
    }
    return undefined
  }

  const content = {
    deuda: (
      <div className={s.editor}>
        {!preset && (
          <Combobox
            label="Cliente"
            required
            options={(summary.data?.customers ?? []).map((x) => ({ value: x.customer.uuid, label: x.customer.name, description: `Debe ${formatMoney(x.balance)}${num(x.overdue) > 0 ? ` · vencido ${formatMoney(x.overdue)}` : ''}` }))}
            value={customerId}
            onValueChange={(v) => {
              setCustomerId(v)
              setAmounts({})
              setQuick('')
            }}
            placeholder="¿Quién viene a pagar?"
            emptyText="Ningún cliente tiene saldo pendiente"
          />
        )}
        {customerId && !st ? (
          <Skeleton height={160} radius={16} />
        ) : (
          st &&
          (sales.length === 0 ? (
            <p className={s.muted}>{st.customer.name} no tiene ventas pendientes.</p>
          ) : (
            <>
              <div className={s.grid2} style={{ alignItems: 'end' }}>
                <MoneyInput
                  label="Valor que entrega"
                  hint="Se aplica a las ventas más antiguas primero."
                  value={quick}
                  onValueChange={(v) => {
                    setQuick(v)
                    setAmounts(spread(v, sales))
                  }}
                  placeholder="0"
                />
                <Button
                  variant="secondary"
                  onClick={() => {
                    setQuick(String(num(st.balance)))
                    setAmounts(spread(st.balance, sales))
                  }}
                >
                  Paga todo · {formatMoney(st.balance)}
                </Button>
              </div>
              <div className={s.rows}>
                {sales.map((x) => {
                  const on = num(amounts[x.uuid]) > 0
                  return (
                    <div key={x.uuid} className={s.alloc}>
                      <Checkbox aria-label={`Abonar a ${x.number}`} checked={on} onCheckedChange={(v) => setAmounts((a) => ({ ...a, [x.uuid]: v ? String(num(x.pending)) : '' }))} />
                      <span className={s.alloc__text}>
                        <strong>{x.number}</strong>
                        <small>
                          Debe {formatMoney(x.pending, { decimals: 2 })} de {formatMoney(x.credit)}
                          {x.dueDate && (x.overdueDays > 0 ? <span className={s.overdue}> · vencida hace {x.overdueDays} días</span> : ` · vence ${formatDate(x.dueDate)}`)}
                        </small>
                      </span>
                      <MoneyInput aria-label={`Valor para ${x.number}`} size="sm" decimals={2} value={amounts[x.uuid] ?? ''} onValueChange={(v) => setAmounts((a) => ({ ...a, [x.uuid]: v }))} placeholder="0" />
                    </div>
                  )
                })}
              </div>
            </>
          ))
        )}
      </div>
    ),
    medio: (
      <div className={s.editor}>
        <div className={s.grid2}>
          <Select label="Medio de pago" options={methods.map((m) => ({ value: m.uuid, label: m.name }))} value={methodId} onValueChange={setMethodId} placeholder="Elige el medio" />
          <Input label="Referencia" placeholder={method?.requiresReference ? 'Obligatoria' : 'Opcional'} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        {cashBlocked && (
          <Notice icon={<AlertTriangle size={18} />} tone="warning">
            El efectivo entra a la caja de tu turno y no tienes un turno abierto. Ábrelo en Cajas o recibe el abono por transferencia o tarjeta.
          </Notice>
        )}
        {method?.kind === 'cash' && catalog?.session && <p className={s.muted}>El efectivo entra a tu turno de caja {catalog.session.number}.</p>}
        <Input label="Nota" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className={s.totals}>
          <div className={s.totals__grand} style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
            <span>Total del abono</span>
            <strong className="nx-num">{formatMoney(total, { decimals: 2 })}</strong>
          </div>
          <small style={{ color: 'var(--nx-silver-300)', fontSize: 12 }}>Queda debiendo {formatMoney(Math.max(0, num(st?.balance) - total), { decimals: 2 })} · se registra el asiento contable.</small>
        </div>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Abono de cliente"
      kickerIcon={<HandCoins size={16} />}
      preview={
        <StudioPreview
          media={<HandCoins size={28} />}
          mediaStyle={{ background: GRADIENT.payment, color: '#fff' }}
          title={st?.customer.name}
          placeholder="Abono de cliente"
          subtitle={st ? `Debe ${formatMoney(st.balance)}` : 'Elige el cliente'}
          highlight={{ label: 'Recibes', value: formatMoney(total), badge: method?.name ?? null, tone: 'good' }}
          chips={sales.filter((x) => num(amounts[x.uuid]) > 0).map((x) => ({ key: x.uuid, label: `${x.number} · ${formatMoney(amounts[x.uuid])}` }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ deuda: '¿Cuánto abona?', medio: '¿Cómo paga?' }[step]}
      description={{ deuda: 'Escribe lo que entrega o marca las ventas que paga; puede ser total o parcial.', medio: 'Efectivo (entra a tu caja), transferencia o tarjeta.' }[step]}
      asideNote="Cada abono queda numerado (RC-), con recibo para el cliente."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || pay.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          ) : (
            <Button iconLeft={<Check />} onClick={save} loading={pay.isPending}>
              Registrar abono
            </Button>
          )}
        </>
      }
    >
      {content[step]}
      <AnimatePresence>
        {error && (
          <motion.p className={s.overdue} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </StudioDialog>
  )
}
