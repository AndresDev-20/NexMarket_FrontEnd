import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, HandCoins, ListChecks, Wallet } from 'lucide-react'
import { Button, Checkbox, Combobox, Input, MoneyInput, Select, Skeleton, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { usePayables, usePayMethods, usePurchaseActions, useStatement } from '../api/purchases.api'
import { num } from '../labels'
import { GRADIENT } from '../sections'
import { BranchField } from './PurchaseUi'
import s from './purchases.module.css'

const STEPS = [
  { key: 'deuda', label: 'Qué pagas', hint: 'Facturas a abonar', icon: ListChecks },
  { key: 'medio', label: 'Cómo pagas', hint: 'Medio y referencia', icon: Wallet },
]
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100

/** Pago a un proveedor: total o abono, aplicado a las recepciones que se elijan. */
export function PaymentStudio({ open, onOpenChange, supplierId: presetSupplier, receiptId, onDone }) {
  const { branch, branches } = useAuth()
  const payables = usePayables({ enabled: !presetSupplier })
  const methods = usePayMethods().data ?? []
  const { pay } = usePurchaseActions()
  const [step, setStep] = useState('deuda')
  const [dir, setDir] = useState(1)
  const [supplierId, setSupplierId] = useState(presetSupplier ?? '')
  const statement = useStatement(supplierId)
  const [amounts, setAmounts] = useState({})
  const [seeded, setSeeded] = useState(false)
  const [branchId, setBranchId] = useState(branch?.uuid ?? branches[0]?.uuid)
  const [methodId, setMethodId] = useState('')
  const [reference, setReference] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const index = STEPS.findIndex((x) => x.key === step)
  const st = statement.data
  const open$ = st?.openReceipts ?? []
  const method = methods.find((m) => m.uuid === methodId)
  const total = r2(open$.reduce((a, r) => a + num(amounts[r.uuid]), 0))

  // Desde una recepción: queda marcada con todo su saldo (se ajusta al llegar el estado de cuenta)
  if (!seeded && st) {
    setSeeded(true)
    const r = receiptId && st.openReceipts.find((x) => x.uuid === receiptId)
    if (r) setAmounts({ [r.uuid]: String(num(r.pending)) })
  }

  const toggle = (r, on) => setAmounts((a) => ({ ...a, [r.uuid]: on ? String(num(r.pending)) : '' }))
  const check = (k) => {
    if (k === 'deuda' && !supplierId) return 'Elige el proveedor.'
    if (k === 'deuda' && !(total > 0)) return 'Marca al menos una factura y el valor a pagar.'
    if (k === 'deuda') {
      const over = open$.find((r) => num(amounts[r.uuid]) > num(r.pending))
      if (over) return `A ${over.number} solo le quedan ${formatMoney(over.pending, { decimals: 2 })} por pagar.`
    }
    if (k === 'medio' && !methodId) return 'Elige el medio de pago.'
    if (k === 'medio' && method?.requiresReference && !reference.trim()) return `${method.name} pide una referencia (número de la transferencia o comprobante).`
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
        branchId,
        supplierId,
        paymentMethodId: methodId,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
        allocations: open$.filter((r) => num(amounts[r.uuid]) > 0).map((r) => ({ receiptId: r.uuid, amount: String(num(amounts[r.uuid])) })),
      })
      // Primero se cierra esta ventana y luego se abre la siguiente (la ficha del documento)
      onOpenChange(false)
      onDone?.(p)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo registrar el pago.')
    }
    return undefined
  }

  const content = {
    deuda: (
      <div className={s.editor}>
        {!presetSupplier && (
          <Combobox
            label="Proveedor"
            required
            options={(payables.data?.suppliers ?? []).map((x) => ({ value: x.supplier.uuid, label: x.supplier.name, description: `Debe ${formatMoney(x.balance)}${num(x.overdue) > 0 ? ` · vencido ${formatMoney(x.overdue)}` : ''}` }))}
            value={supplierId}
            onValueChange={(v) => {
              setSupplierId(v)
              setAmounts({})
            }}
            placeholder="Elige a quién le pagas"
            emptyText="Ningún proveedor tiene saldo pendiente"
          />
        )}
        {supplierId && !st ? (
          <Skeleton height={160} radius={16} />
        ) : (
          st && (
            <>
              {open$.length === 0 ? (
                <p className={s.muted}>{st.supplier.name} no tiene facturas pendientes.</p>
              ) : (
                <>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className={s.muted}>
                      Debe <strong className="nx-num">{formatMoney(st.balance, { decimals: 2 })}</strong>
                      {num(st.overdue) > 0 && <span className={s.overdue}> · vencido {formatMoney(st.overdue)}</span>}
                    </span>
                    <Button variant="ghost" size="sm" onClick={() => setAmounts(Object.fromEntries(open$.map((r) => [r.uuid, String(num(r.pending))])))}>
                      Pagar todo
                    </Button>
                  </div>
                  <div className={s.rows}>
                    {open$.map((r) => {
                      const on = num(amounts[r.uuid]) > 0 || amounts[r.uuid] === '0'
                      return (
                        <div key={r.uuid} className={s.alloc}>
                          <Checkbox aria-label={`Pagar ${r.number}`} checked={on} onCheckedChange={(v) => toggle(r, Boolean(v))} />
                          <span className={s.alloc__text}>
                            <strong>
                              {r.number}
                              {r.invoice && <span className={s.muted} style={{ fontWeight: 400 }}> · factura {r.invoice}</span>}
                            </strong>
                            <small>
                              Debe {formatMoney(r.pending, { decimals: 2 })} de {formatMoney(r.total)}
                              {r.dueDate && (r.overdueDays > 0 ? <span className={s.overdue}> · vencida hace {r.overdueDays} días</span> : ` · vence ${formatDate(r.dueDate)}`)}
                            </small>
                          </span>
                          <MoneyInput aria-label={`Valor para ${r.number}`} size="sm" decimals={2} value={amounts[r.uuid] ?? ''} onValueChange={(v) => setAmounts((a) => ({ ...a, [r.uuid]: v }))} placeholder="0" />
                        </div>
                      )
                    })}
                  </div>
                </>
              )}
            </>
          )
        )}
      </div>
    ),
    medio: (
      <div className={s.editor}>
        <div className={s.grid2}>
          <Select label="Medio de pago" options={methods.map((m) => ({ value: m.uuid, label: m.name }))} value={methodId} onValueChange={setMethodId} placeholder="Elige el medio" />
          <Input label="Referencia" placeholder={method?.requiresReference ? 'Obligatoria' : 'Opcional'} value={reference} onChange={(e) => setReference(e.target.value)} />
        </div>
        <BranchField label="Sucursal que paga" value={branchId} onChange={setBranchId} />
        <Input label="Nota" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        {methods.length === 0 && <p className={s.muted}>No hay medios de pago para proveedores (transferencia, consignación…). Créalos en Configuración → Medios de pago.</p>}
        <div className={s.totals}>
          <div className={s.totals__grand} style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
            <span>Total del pago</span>
            <strong className="nx-num">{formatMoney(total, { decimals: 2 })}</strong>
          </div>
          <small style={{ color: 'var(--nx-silver-300)', fontSize: 12 }}>
            Queda debiendo {formatMoney(Math.max(0, num(st?.balance) - total), { decimals: 2 })} · se registra el asiento contable.
          </small>
        </div>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Pago a proveedor"
      kickerIcon={<HandCoins size={16} />}
      preview={
        <StudioPreview
          media={<HandCoins size={28} />}
          mediaStyle={{ background: GRADIENT.payment, color: '#fff' }}
          title={st?.supplier.name}
          placeholder="Pago a proveedor"
          subtitle={st ? `Debe ${formatMoney(st.balance)}` : 'Elige el proveedor'}
          highlight={{ label: 'Vas a pagar', value: formatMoney(total), badge: method?.name ?? null, tone: 'info' }}
          chips={open$.filter((r) => num(amounts[r.uuid]) > 0).map((r) => ({ key: r.uuid, label: `${r.number} · ${formatMoney(amounts[r.uuid])}` }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ deuda: '¿Qué le vas a pagar?', medio: '¿Cómo le pagas?' }[step]}
      description={{ deuda: 'Marca las facturas; puedes pagar completo o abonar una parte.', medio: 'Transferencia, consignación o tarjeta. El efectivo de caja llega con el módulo de Cajas.' }[step]}
      asideNote="Cada pago queda numerado (PP-) y aplicado a sus facturas."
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
              Registrar pago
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
