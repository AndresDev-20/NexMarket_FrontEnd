import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Calculator, Check, LockOpen, Monitor } from 'lucide-react'
import { Button, Input, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useCashActions, useCashBoard, useCashCatalog, toLines } from '../api/cash.api'
import { countTotal, num } from '../labels'
import { DenominationCounter } from './DenominationCounter'
import s from './cash.module.css'

const STEPS = [
  { key: 'caja', label: 'Caja', hint: 'Dónde trabaja hoy', icon: Monitor },
  { key: 'base', label: 'Base', hint: 'Contar el efectivo', icon: Calculator },
]

/** Abrir turno: se elige la caja y se CUENTA la base por billetes y monedas (no se digita el total). */
export function OpenStudio({ open, onOpenChange, registerId, onDone }) {
  const board = useCashBoard('all').data
  const catalog = useCashCatalog().data
  const { open: openMut } = useCashActions()
  const free = (board?.registers ?? []).filter((r) => !r.session)
  const [reg, setReg] = useState(registerId ?? '')
  const [step, setStep] = useState(registerId ? 'base' : 'caja')
  const [dir, setDir] = useState(1)
  const [counts, setCounts] = useState({})
  const [notes, setNotes] = useState('')
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const register = (board?.registers ?? []).find((r) => r.uuid === reg)
  const total = countTotal(catalog?.denominations, counts)
  const suggested = num(register?.suggestedFloat)
  const index = STEPS.findIndex((x) => x.key === step)

  const go = (to) => {
    if (to === 'base' && !reg) return setError('Elige la caja.')
    setError(null)
    setDir(STEPS.findIndex((x) => x.key === to) > index ? 1 : -1)
    setStep(to)
    return undefined
  }
  const submit = async () => {
    if (!reg) return setError('Elige la caja.')
    try {
      const sess = await openMut.mutateAsync({ idempotencyKey: key, registerId: reg, lines: toLines(counts), notes: notes.trim() || null })
      onOpenChange(false)
      onDone?.(sess)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo abrir el turno.')
    }
    return undefined
  }

  const content = {
    caja: (
      <div className={s.stack}>
        {free.length === 0 ? (
          <p className={s.muted}>No hay cajas libres en tus sucursales. Pide que cierren un turno o que creen otra caja en Configuración.</p>
        ) : (
          <div className={s.choices}>
            {free.map((r) => (
              <button key={r.uuid} type="button" className={cn(s.choice, reg === r.uuid && s['choice--on'])} onClick={() => setReg(r.uuid)}>
                <strong>
                  {r.code} · {r.name}
                </strong>
                <small>
                  {r.branch.name} · base sugerida {formatMoney(r.suggestedFloat)}
                </small>
              </button>
            ))}
          </div>
        )}
      </div>
    ),
    base: (
      <div className={s.stack}>
        <DenominationCounter counts={counts} onChange={setCounts} title="Base contada" />
        {suggested > 0 && total !== suggested && (
          <p className={s.muted}>
            La base sugerida es {formatMoney(suggested)}; contaste {formatMoney(total)}. Abre con lo que de verdad hay en la caja.
          </p>
        )}
        <Input label="Nota" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Abrir turno"
      kickerIcon={<LockOpen size={16} />}
      preview={
        <StudioPreview
          media={<Monitor size={28} />}
          mediaStyle={{ background: 'linear-gradient(135deg,#15803d,#4ade80)', color: '#fff' }}
          title={register ? `${register.code} · ${register.name}` : null}
          placeholder="Elige la caja"
          subtitle={register?.branch.name}
          highlight={{ label: 'Base contada', value: formatMoney(total), badge: suggested ? `Sugerida ${formatMoney(suggested)}` : null, tone: total === suggested || !suggested ? 'good' : 'low' }}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ caja: '¿En qué caja vas a trabajar?', base: 'Cuenta la base' }[step]}
      description={{ caja: 'Solo aparecen las cajas libres de tus sucursales.', base: 'Cuántos billetes y monedas hay de cada uno. El total se calcula solo.' }[step]}
      asideNote="Cada turno queda numerado (CJ-) y en la auditoría."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go('caja')} disabled={index === 0 || openMut.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {step === 'caja' ? (
            <Button onClick={() => go('base')} iconRight={<ArrowRight />} disabled={!reg}>
              Siguiente
            </Button>
          ) : (
            <Button iconLeft={<Check />} onClick={submit} loading={openMut.isPending}>
              Abrir turno con {formatMoney(total)}
            </Button>
          )}
        </>
      }
    >
      {content[step]}
      <AnimatePresence>
        {error && (
          <motion.p className={s.amountOut} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </StudioDialog>
  )
}
