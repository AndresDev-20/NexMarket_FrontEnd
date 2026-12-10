import { useMemo, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, BadgePercent, Check, IdCard, Landmark, Palette, Plus } from 'lucide-react'
import { Button, Input, StudioDialog, StudioSection, StudioSpacer, Switch } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { applyServerErrors } from '../../../lib/mutations'
import { toApiError } from '../../../lib/http'
import { useFinancier, useFinancierActions } from '../api/financiers.api'
import { SWATCHES, financingSummary, pctText } from '../labels'
import { FinancierCard } from './FinancierCard'
import s from '../financiers.module.css'

const pct = (max, msg) =>
  z
    .string()
    .trim()
    .regex(/^\d{1,3}([.,]\d{1,4})?$/, msg)
    .refine((v) => Number(v.replace(',', '.')) <= max, msg)
// Sin cuotas ni cuota inicial mínima (ajuste del usuario 07/12/2026): la cuota inicial se escribe en el POS
const schema = z.object({
  name: z.string().trim().min(2, 'Escribe el nombre (mínimo 2 letras).').max(80),
  nit: z.string().trim().max(20),
  phone: z.string().trim().max(30),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  surchargePct: pct(100, 'Escribe un porcentaje de 0 a 100.'),
  notes: z.string().trim().max(255),
  active: z.boolean(),
})

const toForm = (f) => ({
  name: f?.name ?? '',
  nit: f?.nit ?? '',
  phone: f?.phone ?? '',
  color: f?.color ?? SWATCHES[0],
  surchargePct: f ? String(Number(f.surchargePct)) : '10',
  notes: f?.notes ?? '',
  active: (f?.status ?? 'active') === 'active',
})

const STEPS = [
  { key: 'identity', label: 'Identidad', hint: 'Nombre, NIT y color', icon: IdCard },
  { key: 'terms', label: 'Condiciones', hint: 'Recargo de la financiera', icon: BadgePercent },
]
const QUICK_PCT = ['0', '5', '10', '15', '20']
const EXAMPLE = 1000000
const EXAMPLE_DOWN = 200000

/** Crear o editar una financiera: la tarjeta se arma en vivo y abajo se simula una venta de $1.000.000. */
export function FinancierStudio({ open, onOpenChange, uuid }) {
  const editing = Boolean(uuid)
  const one = useFinancier(uuid)
  const { create, update } = useFinancierActions()
  const [step, setStep] = useState('identity')
  const [dir, setDir] = useState(1)
  const loading = editing && !one.data
  const values = useMemo(() => (loading ? undefined : toForm(editing ? one.data : null)), [loading, editing, one.data])
  const {
    register,
    control,
    handleSubmit,
    setError,
    setValue,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema), values })
  const w = useWatch({ control })
  const live = { ...w, status: w.active === false ? 'inactive' : 'active' }
  const sim = financingSummary({ total: EXAMPLE, down: EXAMPLE_DOWN, pct: String(w.surchargePct ?? '').replace(',', '.') })
  const go = async (key) => {
    const forward = STEPS.findIndex((x) => x.key === key) > STEPS.findIndex((x) => x.key === step)
    if (forward && !(await trigger(['name', 'nit', 'phone']))) return
    setDir(forward ? 1 : -1)
    setStep(key)
  }

  const onSubmit = async (v) => {
    const body = {
      name: v.name,
      nit: v.nit || null,
      phone: v.phone || null,
      color: v.color,
      surchargePct: v.surchargePct.replace(',', '.'),
      installmentOptions: null,
      requiresDownPayment: false,
      minDownPaymentPct: '0',
      notes: v.notes || null,
    }
    try {
      if (editing) await update.mutateAsync({ uuid, version: one.data.version, ...body, status: v.active ? 'active' : 'inactive' })
      else await create.mutateAsync(body)
      onOpenChange(false)
    } catch (err) {
      const e = toApiError(err)
      if (applyServerErrors(err, setError)) setStep(['name', 'nit', 'phone'].some((f) => e.details?.some((d) => d.field === f)) ? 'identity' : 'terms')
    }
  }

  const last = step === 'terms'
  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={editing ? 'Editar financiera' : 'Nueva financiera'}
      kickerIcon={<Landmark size={16} />}
      preview={
        <div className={s.studioPreview}>
          <FinancierCard financier={live} />
          <div className={s.sim}>
            <small>
              Ejemplo: venta de {formatMoney(EXAMPLE)} con {formatMoney(EXAMPLE_DOWN)} de cuota inicial
            </small>
            <span>
              Recargo {pctText(w.surchargePct)} <strong className="nx-num">+ {formatMoney(sim.surcharge)}</strong>
            </span>
            <span>
              Total con financiera <strong className="nx-num">{formatMoney(sim.totalWith)}</strong>
            </span>
            <span>
              El cliente le queda debiendo <strong className="nx-num">{formatMoney(sim.owes)}</strong>
            </span>
            <span>
              Te paga la financiera <strong className="nx-num">{formatMoney(sim.financed)}</strong>
            </span>
          </div>
        </div>
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard={!editing}
      done={new Set(['identity'])}
      direction={dir}
      title={editing ? one.data?.name : 'Nueva financiera'}
      description="Aparecerá como opción del medio de pago «Financiera» en el punto de venta."
      loading={loading}
      footer={
        <>
          {step !== 'identity' && (
            <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go('identity')}>
              Atrás
            </Button>
          )}
          <StudioSpacer />
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          {!last && !editing ? (
            <Button iconRight={<ArrowRight />} onClick={() => go('terms')}>
              Siguiente
            </Button>
          ) : (
            <Button iconLeft={<Check />} loading={isSubmitting} onClick={handleSubmit(onSubmit)}>
              {editing ? 'Guardar cambios' : 'Crear financiera'}
            </Button>
          )}
        </>
      }
    >
      <form className={s.form} onSubmit={handleSubmit(onSubmit)} noValidate>
        {step === 'identity' ? (
          <>
            <Input label="Nombre" required placeholder="ADDI, Sistecrédito…" error={errors.name?.message} {...register('name')} autoComplete="off" />
            <div className={s.form__row}>
              <Input label="NIT" placeholder="Opcional" error={errors.nit?.message} {...register('nit')} />
              <Input label="Teléfono" placeholder="Opcional" error={errors.phone?.message} {...register('phone')} />
            </div>
            <StudioSection icon={<Palette size={18} />} title="Color de la tarjeta" text="Así la reconocen rápido en el POS.">
              <Controller
                control={control}
                name="color"
                render={({ field }) => (
                  <div className={s.swatches} role="radiogroup" aria-label="Color">
                    {SWATCHES.map((c) => (
                      <motion.button
                        key={c}
                        type="button"
                        role="radio"
                        aria-checked={field.value === c}
                        aria-label={c}
                        className={cn(s.swatch, field.value === c && s['swatch--on'])}
                        style={{ '--sw': c }}
                        onClick={() => field.onChange(c)}
                        whileTap={{ scale: 0.86 }}
                        whileHover={{ y: -2 }}
                      >
                        <AnimatePresence>
                          {field.value === c && (
                            <motion.span initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>
                              <Check size={14} strokeWidth={3} />
                            </motion.span>
                          )}
                        </AnimatePresence>
                      </motion.button>
                    ))}
                    <label className={cn(s.swatch, s['swatch--custom'], !SWATCHES.includes(field.value) && s['swatch--on'])} style={{ '--sw': field.value }} title="Otro color">
                      <Plus size={14} />
                      <input type="color" value={field.value} onChange={(e) => field.onChange(e.target.value.toUpperCase())} aria-label="Otro color" />
                    </label>
                  </div>
                )}
              />
            </StudioSection>
            {editing && (
              <Controller
                control={control}
                name="active"
                render={({ field }) => <Switch label="Activa" description="Inactiva: deja de aparecer en el POS, pero conserva su saldo y sus pagos." checked={field.value} onCheckedChange={field.onChange} />}
              />
            )}
          </>
        ) : (
          <>
            <StudioSection icon={<BadgePercent size={18} />} title="Recargo de la financiera" text="Porcentaje sobre todo el precio. Lo cobra la financiera al cliente: sale en el recibo, pero no es venta ni ganancia tuya.">
              <div className={s.pctRow}>
                <Input label="Recargo" required inputMode="decimal" trailing={<span className={s.suffix}>%</span>} error={errors.surchargePct?.message} {...register('surchargePct')} />
                <div className={s.quick} role="group" aria-label="Recargos rápidos">
                  {QUICK_PCT.map((p) => (
                    <button key={p} type="button" className={cn(String(w.surchargePct) === p && s['quick--on'])} onClick={() => setValue('surchargePct', p, { shouldValidate: true })}>
                      {p} %
                    </button>
                  ))}
                </div>
              </div>
            </StudioSection>

            <Input label="Notas" placeholder={`Ej.: consigna los viernes · recargo ${pctText(w.surchargePct)}`} error={errors.notes?.message} {...register('notes')} />
          </>
        )}
      </form>
    </StudioDialog>
  )
}
