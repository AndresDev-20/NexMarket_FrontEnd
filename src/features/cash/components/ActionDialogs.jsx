import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowDownLeft, ArrowUpRight, Calculator, Check, FilePlus2 } from 'lucide-react'
import { Button, Input, MoneyInput, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SupervisorAuthorizationDialog } from '../../access/components/SupervisorAuthorizationDialog'
import { useCashActions, useCashCatalog, toLines } from '../api/cash.api'
import { MOVEMENT_TYPES, countTotal, num } from '../labels'
import { DenominationCounter } from './DenominationCounter'
import s from './cash.module.css'

function ErrorLine({ error }) {
  return (
    <AnimatePresence>
      {error && (
        <motion.p className={s.amountOut} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
          {error}
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/**
 * Ingreso, retiro o corrección. Pide el PIN de un supervisor cuando corresponde (BR-CAJ-013):
 * retiros si quien opera no tiene cash.withdraw; correcciones manuales siempre.
 */
export function MovementDialog({ session, initialType = 'income', onClose }) {
  const { can } = useAuth()
  const { movement } = useCashActions()
  const [type, setType] = useState(initialType)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const [pin, setPin] = useState(false)
  const [key] = useState(() => crypto.randomUUID())
  const def = MOVEMENT_TYPES[type]
  const pinAction = type.startsWith('manual') ? 'cash.manual' : type === 'withdrawal' && !can({ permission: 'cash.withdraw' }) ? 'cash.withdraw' : null

  const send = async (authorizationToken) => {
    try {
      await movement.mutateAsync({ uuid: session.uuid, idempotencyKey: key, type, amount: String(num(amount)), reason: reason.trim(), ...(authorizationToken && { authorizationToken }) })
      onClose()
    } catch (err) {
      const e = toApiError(err)
      if (e.code === 'AUTHORIZATION_REQUIRED') setPin(true)
      else setError(e.message)
    }
  }
  const submit = () => {
    if (!(num(amount) > 0)) return setError('Escribe el valor.')
    if (reason.trim().length < 3) return setError('Escribe el motivo.')
    setError(null)
    if (pinAction) return setPin(true)
    send()
    return undefined
  }

  return (
    <>
      <StudioDialog
        open={Boolean(session)}
        onOpenChange={(v) => !v && onClose()}
        kicker={`Turno ${session?.number ?? ''}`}
        kickerIcon={def.direction > 0 ? <ArrowDownLeft size={16} /> : <ArrowUpRight size={16} />}
        preview={
          <StudioPreview
            media={def.direction > 0 ? <ArrowDownLeft size={28} /> : <ArrowUpRight size={28} />}
            mediaStyle={{ background: def.direction > 0 ? 'linear-gradient(135deg,#15803d,#4ade80)' : 'linear-gradient(135deg,#b91c1c,#f87171)', color: '#fff' }}
            title={def.label}
            subtitle={session ? `${session.register.code} · ${session.register.name}` : null}
            highlight={{ label: def.direction > 0 ? 'Entra' : 'Sale', value: formatMoney(num(amount)), badge: pinAction ? 'Pide PIN de supervisor' : null, tone: def.direction > 0 ? 'good' : 'loss' }}
          />
        }
        step="mov"
        title="¿Qué movimiento es?"
        description="Queda con su motivo, su asiento y en la auditoría."
        footer={
          <>
            <Button variant="ghost" onClick={onClose} disabled={movement.isPending}>
              Cancelar
            </Button>
            <StudioSpacer />
            <Button iconLeft={<Check />} onClick={submit} loading={movement.isPending}>
              Registrar {formatMoney(num(amount))}
            </Button>
          </>
        }
      >
        <div className={s.stack}>
          <div className={s.choices}>
            {Object.entries(MOVEMENT_TYPES).map(([k, t]) => (
              <button key={k} type="button" className={cn(s.choice, type === k && s['choice--on'])} onClick={() => setType(k)}>
                <strong>{t.label}</strong>
                <small>{t.hint}</small>
              </button>
            ))}
          </div>
          <div className={s.grid2}>
            <MoneyInput label="Valor" value={amount} onValueChange={setAmount} autoFocus />
            <Input label="Motivo" placeholder={type === 'withdrawal' ? 'Ej.: sangría de mediodía' : 'Ej.: sencillo para el cambio'} value={reason} onChange={(e) => setReason(e.target.value)} />
          </div>
          <ErrorLine error={error} />
        </div>
      </StudioDialog>
      {pinAction && (
        <SupervisorAuthorizationDialog
          open={pin}
          onOpenChange={setPin}
          action={pinAction}
          amount={String(num(amount))}
          summary={`${def.label} de ${formatMoney(num(amount))} · ${reason}`}
          onAuthorized={(r) => send(r.token)}
        />
      )}
    </>
  )
}

/** Arqueo parcial: se cuenta sin cerrar. Arqueo ciego: el cajero no ve la diferencia hasta el cierre. */
export function CountDialog({ session, onClose }) {
  const { count } = useCashActions()
  const catalog = useCashCatalog().data
  const [counts, setCounts] = useState({})
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const total = countTotal(catalog?.denominations, counts)
  const submit = async () => {
    try {
      await count.mutateAsync({ uuid: session.uuid, lines: toLines(counts), notes: notes.trim() || null })
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
  }
  return (
    <StudioDialog
      open={Boolean(session)}
      onOpenChange={(v) => !v && onClose()}
      kicker={`Arqueo · ${session?.number ?? ''}`}
      kickerIcon={<Calculator size={16} />}
      preview={<StudioPreview media={<Calculator size={28} />} mediaStyle={{ background: 'linear-gradient(135deg,#0b3fd9,#5fa8ff)', color: '#fff' }} title="Arqueo parcial" subtitle="El turno sigue abierto" highlight={{ label: 'Contado', value: formatMoney(total), tone: 'info' }} />}
      step="count"
      title="Cuenta el efectivo"
      description="Sirve para verificar a mitad del turno. No cierra la caja."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={count.isPending}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button iconLeft={<Check />} onClick={submit} loading={count.isPending}>
            Guardar arqueo
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <DenominationCounter counts={counts} onChange={setCounts} />
        <Input label="Nota" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <ErrorLine error={error} />
      </div>
    </StudioDialog>
  )
}

/** Ajuste sobre un cierre (BR-CAJ-008): se pide con motivo y lo aprueba otra persona. */
export function AdjustmentDialog({ session, onClose }) {
  const { adjust } = useCashActions()
  const [sign, setSign] = useState(1)
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState(null)
  const submit = async () => {
    if (!(num(amount) > 0)) return setError('Escribe el valor.')
    if (reason.trim().length < 3) return setError('Explica qué pasó.')
    try {
      await adjust.mutateAsync({ uuid: session.uuid, amount: String(sign * num(amount)), reason: reason.trim() })
      onClose()
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }
  return (
    <StudioDialog
      open={Boolean(session)}
      onOpenChange={(v) => !v && onClose()}
      kicker={`Ajuste · ${session?.number ?? ''}`}
      kickerIcon={<FilePlus2 size={16} />}
      preview={<StudioPreview media={<FilePlus2 size={28} />} mediaStyle={{ background: 'linear-gradient(135deg,#7c3aed,#c084fc)', color: '#fff' }} title="Ajuste sobre el cierre" subtitle="Lo aprueba otra persona" highlight={{ label: sign > 0 ? 'Apareció' : 'Faltó', value: formatMoney(num(amount)), tone: sign > 0 ? 'good' : 'loss' }} />}
      step="adj"
      title="¿Qué hay que corregir?"
      description="El cierre no se edita: el ajuste queda aparte, con su motivo y su aprobación."
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={adjust.isPending}>
            Cancelar
          </Button>
          <StudioSpacer />
          <Button iconLeft={<Check />} onClick={submit} loading={adjust.isPending}>
            Enviar para aprobación
          </Button>
        </>
      }
    >
      <div className={s.stack}>
        <div className={s.choices}>
          <button type="button" className={cn(s.choice, sign > 0 && s['choice--on'])} onClick={() => setSign(1)}>
            <strong>Apareció dinero</strong>
            <small>Se encontró efectivo que no se contó</small>
          </button>
          <button type="button" className={cn(s.choice, sign < 0 && s['choice--on'])} onClick={() => setSign(-1)}>
            <strong>Faltó dinero</strong>
            <small>Se contó de más o salió algo sin registrar</small>
          </button>
        </div>
        <div className={s.grid2}>
          <MoneyInput label="Valor" value={amount} onValueChange={setAmount} />
          <Input label="Motivo" placeholder="Ej.: billete debajo del cajón" value={reason} onChange={(e) => setReason(e.target.value)} />
        </div>
        <ErrorLine error={error} />
      </div>
    </StudioDialog>
  )
}
