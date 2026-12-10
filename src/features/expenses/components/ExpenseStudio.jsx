import { useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowLeft, ArrowRight, Check, FileText, Paperclip, Receipt, Wallet, X } from 'lucide-react'
import { Button, Input, MoneyInput, Select, Skeleton, StudioDialog, StudioPreview, StudioSpacer, toast } from '../../../design-system'
import { formatMoney } from '../../../lib/format'
import { Notice } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { BranchField } from '../../purchases/components/PurchaseUi'
import { useAuth } from '../../auth/AuthContext'
import { useExpenseActions, useExpenseCatalog } from '../api/expenses.api'
import { GRADIENT, SOURCE, num } from '../labels'
import s from '../../purchases/components/purchases.module.css'

const STEPS = [
  { key: 'que', label: 'Qué y cuánto', hint: 'Categoría y valor', icon: Receipt },
  { key: 'origen', label: 'De dónde sale', hint: 'Caja o cuenta', icon: Wallet },
]
const MAX_FILE = 5 * 1024 * 1024

/** Registro de un gasto (G-): desde la caja del turno o desde otra cuenta, con soporte opcional. */
export function ExpenseStudio({ open, onOpenChange, presetSource, onDone }) {
  const { branch, branches } = useAuth()
  const cat = useExpenseCatalog({ enabled: open }).data
  const { create, attach } = useExpenseActions()
  const [step, setStep] = useState('que')
  const [dir, setDir] = useState(1)
  const [categoryId, setCategoryId] = useState('')
  const [amount, setAmount] = useState('')
  const [description, setDescription] = useState('')
  const [payee, setPayee] = useState('')
  const [source, setSource] = useState(presetSource ?? '')
  const [methodId, setMethodId] = useState('')
  const [reference, setReference] = useState('')
  const [branchId, setBranchId] = useState(branch?.uuid ?? branches[0]?.uuid)
  const [file, setFile] = useState(null)
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const fileRef = useRef(null)
  const index = STEPS.findIndex((x) => x.key === step)
  const categories = cat?.categories ?? []
  const category = categories.find((c) => c.uuid === categoryId)
  const method = cat?.methods.find((m) => m.uuid === methodId)
  const session = cat?.session
  const value = num(amount)

  // Origen por defecto: la caja si hay turno; si no, otra cuenta cuando se puede
  if (cat && !source) setSource(session || !cat.canUseAccount ? 'cash' : 'account')

  const check = (k) => {
    if (k === 'que' && !categoryId) return 'Elige la categoría del gasto.'
    if (k === 'que' && !(value > 0)) return 'Escribe el valor del gasto.'
    if (k === 'que' && description.trim().length < 3) return 'Describe el gasto (por ejemplo: «Domicilio de mercancía»).'
    if (k === 'origen' && source === 'cash' && !session) return 'Para pagar con efectivo de la caja abre tu turno.'
    if (k === 'origen' && source === 'cash' && value > num(session?.cash)) return `En tu caja solo debería haber ${formatMoney(session.cash)}.`
    if (k === 'origen' && source === 'account' && !methodId) return 'Elige con qué se pagó.'
    if (k === 'origen' && source === 'account' && method?.requiresReference && !reference.trim()) return `${method.name} pide una referencia (número de la transferencia o comprobante).`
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
  const pick = (e) => {
    const f = e.target.files?.[0]
    e.target.value = ''
    if (!f) return
    if (f.size > MAX_FILE) return toast.error('El archivo pesa más de 5 MB.')
    setFile(f)
    return undefined
  }
  const save = async () => {
    const msg = check('que') || check('origen')
    if (msg) return setError(msg)
    try {
      const e = await create.mutateAsync({
        idempotencyKey: key,
        categoryId,
        amount: String(value),
        description: description.trim(),
        payee: payee.trim() || null,
        reference: reference.trim() || null,
        source,
        ...(source === 'account' && { paymentMethodId: methodId, branchId }),
      })
      if (file) {
        try {
          await attach.mutateAsync({ uuid: e.uuid, file })
        } catch {
          // El gasto ya quedó; el soporte se puede adjuntar después desde su ficha
        }
      }
      onOpenChange(false)
      onDone?.(e)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo registrar el gasto.')
    }
    return undefined
  }

  const content = {
    que: !cat ? (
      <Skeleton height={220} radius={16} />
    ) : (
      <div className={s.editor}>
        <div className={s.grid2}>
          <Select label="Categoría" options={categories.map((c) => ({ value: c.uuid, label: c.name }))} value={categoryId} onValueChange={setCategoryId} placeholder="¿En qué se gastó?" />
          <MoneyInput label="Valor" value={amount} onValueChange={setAmount} placeholder="0" />
        </div>
        <Input label="Descripción" placeholder="Ej.: Domicilio de mercancía al cliente" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={255} />
        <Input label="A quién se le pagó" placeholder="Opcional · ej.: Transportes Rápidos" value={payee} onChange={(e) => setPayee(e.target.value)} maxLength={120} />
      </div>
    ),
    origen: (
      <div className={s.editor}>
        {cat?.canUseAccount && (
          <Segmented
            label="De dónde sale el dinero"
            layoutId="expense-source"
            value={source}
            onChange={setSource}
            options={[
              { value: 'cash', label: SOURCE.cash },
              { value: 'account', label: SOURCE.account },
            ]}
          />
        )}
        {source === 'cash' &&
          (session ? (
            <div className={s.row}>
              <span className={s.muted}>
                Sale del efectivo de tu turno <strong>{session.number}</strong>
                {session.branch && ` · ${session.branch}`}. En caja debería haber <strong className="nx-num">{formatMoney(session.cash)}</strong>; queda en{' '}
                <strong className="nx-num">{formatMoney(Math.max(0, num(session.cash) - value))}</strong>.
              </span>
            </div>
          ) : (
            <Notice icon={<AlertTriangle size={18} />} tone="warning">
              No tienes un turno de caja abierto. Ábrelo en Cajas para pagar con el efectivo de la caja{cat?.canUseAccount ? ', o elige «Desde otra cuenta».' : '.'}
            </Notice>
          ))}
        {source === 'account' && (
          <>
            <div className={s.grid2}>
              <Select label="Con qué se pagó" options={(cat?.methods ?? []).map((m) => ({ value: m.uuid, label: m.name }))} value={methodId} onValueChange={setMethodId} placeholder="Transferencia, tarjeta…" />
              <Input label="Referencia" placeholder={method?.requiresReference ? 'Obligatoria' : 'Opcional'} value={reference} onChange={(e) => setReference(e.target.value)} />
            </div>
            <BranchField label="Sucursal del gasto" value={branchId} onChange={setBranchId} />
          </>
        )}
        <div className={s.row} style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
          <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={pick} />
          {file ? (
            <>
              <FileText size={18} />
              <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{file.name}</span>
              <Button variant="ghost" size="sm" iconLeft={<X />} onClick={() => setFile(null)}>
                Quitar
              </Button>
            </>
          ) : (
            <>
              <span className={s.muted} style={{ flex: 1 }}>
                Soporte (factura o recibo): foto o PDF de máximo 5 MB. Opcional.
              </span>
              <Button variant="secondary" size="sm" iconLeft={<Paperclip />} onClick={() => fileRef.current?.click()}>
                Adjuntar
              </Button>
            </>
          )}
        </div>
        <div className={s.totals}>
          <div className={s.totals__grand} style={{ marginTop: 0, paddingTop: 0, borderTop: 0 }}>
            <span>Total del gasto</span>
            <strong className="nx-num">{formatMoney(value)}</strong>
          </div>
          <small style={{ color: 'var(--nx-silver-300)', fontSize: 12 }}>Se registra con su asiento contable · valor total, sin separar IVA.</small>
        </div>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Nuevo gasto"
      kickerIcon={<Receipt size={16} />}
      preview={
        <StudioPreview
          media={<Receipt size={28} />}
          mediaStyle={{ background: source === 'account' ? GRADIENT.account : GRADIENT.cash, color: '#fff' }}
          title={category?.name}
          placeholder="Nuevo gasto"
          subtitle={description.trim() || 'Describe el gasto'}
          highlight={{ label: 'Valor', value: formatMoney(value), badge: source ? (source === 'account' ? method?.name ?? SOURCE.account : SOURCE.cash) : null, tone: 'loss' }}
          chips={[payee.trim() && { key: 'p', label: payee.trim() }, file && { key: 'f', label: 'Con soporte' }].filter(Boolean)}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ que: '¿Qué se pagó?', origen: '¿De dónde sale el dinero?' }[step]}
      description={{ que: 'La categoría decide la cuenta de gasto; la descripción ayuda a reconocerlo después.', origen: 'Desde la caja baja el efectivo de tu turno; desde otra cuenta no toca la caja.' }[step]}
      asideNote="Cada gasto queda numerado (G-) y solo se corrige anulándolo con motivo."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || create.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          ) : (
            <Button iconLeft={<Check />} onClick={save} loading={create.isPending || attach.isPending}>
              Registrar gasto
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
