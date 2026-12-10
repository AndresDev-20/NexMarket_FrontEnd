import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ClipboardList, PackageSearch, ShieldAlert, SlidersHorizontal, X } from 'lucide-react'
import { Button, Input, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { Notice } from '../../settings/components/SettingsSection'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { usePolicies } from '../../settings/api/settings.api'
import { useInventoryActions } from '../api/inventory.api'
import { BranchSelect } from './InvUi'
import { ProductPicker } from './ProductPicker'
import { REASONS, num, qty } from '../labels'
import s from '../pages/inventory.module.css'

const STEPS = [
  { key: 'motivo', label: 'Motivo', hint: 'Sucursal y razón', icon: ClipboardList },
  { key: 'productos', label: 'Productos', hint: 'Qué entra o sale', icon: PackageSearch },
  { key: 'revisar', label: 'Revisar', hint: 'Confirmar', icon: Check },
]

/** Nuevo ajuste de inventario por pasos (avería, pérdida, sobrante, vencido…). */
export function AdjustmentStudio({ open, onOpenChange, initialProduct }) {
  const { branch, branches, can } = useAuth()
  const policies = usePolicies()
  const { createAdjustment } = useInventoryActions()
  const [step, setStep] = useState('motivo')
  const [dir, setDir] = useState(1)
  const [branchId, setBranchId] = useState(branch?.uuid)
  const [reason, setReason] = useState(null)
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState(() => (initialProduct ? [{ product: { ...initialProduct, stock: null, cost: null }, direction: 'out', quantity: '' }] : []))
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())

  const index = STEPS.findIndex((x) => x.key === step)
  const defaultDir = REASONS.find((r) => r.value === reason)?.direction ?? 'out'
  const total = lines.reduce((acc, l) => acc + num(l.quantity) * num(l.product.cost), 0)
  const threshold = num(policies.data?.adjustmentApprovalThreshold ?? 200000)
  const needsApproval = !can({ permission: 'inventory.adjust_approve' }) || total > threshold
  const exclude = useMemo(() => new Set(lines.map((l) => l.product.uuid)), [lines])

  const check = (k) => {
    if (k === 'motivo' && (!branchId || !reason)) return 'Elige la sucursal y el motivo.'
    if (k === 'productos' && !lines.length) return 'Agrega al menos un producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.quantity) > 0))) return 'Escribe la cantidad de cada producto.'
    return null
  }
  const go = (to) => {
    const target = STEPS.findIndex((x) => x.key === to)
    if (target < 0 || target === index) return
    for (let i = index; i < target; i += 1) {
      const msg = check(STEPS[i].key)
      if (msg) return setError(msg)
    }
    setError(null)
    setDir(target > index ? 1 : -1)
    setStep(to)
    return undefined
  }
  const pickReason = (r) => {
    setReason(r.value)
    if (r.direction) setLines((ls) => ls.map((l) => ({ ...l, direction: r.direction })))
  }
  const update = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const submit = async () => {
    const msg = check('motivo') || check('productos')
    if (msg) return setError(msg)
    try {
      await createAdjustment.mutateAsync({
        idempotencyKey: key,
        branchId,
        reasonCode: reason,
        notes: notes.trim() || null,
        lines: lines.map((l) => ({ productId: l.product.uuid, direction: l.direction, quantity: String(num(l.quantity)), ...(l.direction === 'in' && num(l.product.cost) > 0 && { unitCost: String(num(l.product.cost)) }) })),
      })
      onOpenChange(false)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo registrar el ajuste.')
    }
    return undefined
  }

  const content = {
    motivo: (
      <div className={s.stack}>
        <BranchSelect value={branchId} onChange={setBranchId} includeAll={false} />
        <div className={s.reasons} role="radiogroup" aria-label="Motivo del ajuste">
          {REASONS.map((r) => (
            <motion.button key={r.value} type="button" role="radio" aria-checked={reason === r.value} className={cn(s.reason, reason === r.value && s['reason--on'])} onClick={() => pickReason(r)} whileHover={{ y: -2 }} whileTap={{ scale: 0.97 }}>
              <strong>{r.label}</strong>
              <small>{r.hint}</small>
            </motion.button>
          ))}
        </div>
        <Input label="Detalle" placeholder="Opcional: qué pasó, quién lo encontró…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    ),
    productos: (
      <div className={s.stack}>
        <ProductPicker autoFocus exclude={exclude} onPick={(p) => setLines((ls) => [...ls, { product: p, direction: defaultDir, quantity: '1' }])} />
        {lines.length === 0 ? (
          <p className={s.muted}>Escanea o busca los productos que entran o salen.</p>
        ) : (
          <div className={s.lines}>
            <AnimatePresence initial={false}>
              {lines.map((l, i) => (
                <motion.div key={l.product.uuid} layout className={s.line} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2, ease: EASE }}>
                  <span className={s.line__name}>
                    <strong>{l.product.name}</strong>
                    <small>
                      {l.product.sku}
                      {l.product.stock !== null && l.product.stock !== undefined ? ` · hay ${qty(l.product.stock)} ${l.product.unit.toLowerCase()}` : ''}
                    </small>
                  </span>
                  <span className={s.dirToggle} role="radiogroup" aria-label="Entra o sale">
                    <button type="button" role="radio" aria-checked={l.direction === 'in'} className={cn(l.direction === 'in' && s['dir--in'])} onClick={() => update(i, { direction: 'in' })}>
                      Entra
                    </button>
                    <button type="button" role="radio" aria-checked={l.direction === 'out'} className={cn(l.direction === 'out' && s['dir--out'])} onClick={() => update(i, { direction: 'out' })}>
                      Sale
                    </button>
                  </span>
                  <Input aria-label={`Cantidad de ${l.product.name}`} className={s.line__qty} inputClassName="nx-num" inputMode="decimal" value={l.quantity} onChange={(e) => update(i, { quantity: e.target.value })} />
                  <Button variant="ghost" size="sm" iconOnly aria-label={`Quitar ${l.product.name}`} onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </motion.div>
              ))}
            </AnimatePresence>
          </div>
        )}
      </div>
    ),
    revisar: (
      <div className={s.stack}>
        <div className={s.lines}>
          {lines.map((l) => (
            <div key={l.product.uuid} className={s.line} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
              <span className={s.line__name}>
                <strong>{l.product.name}</strong>
                <small>{l.product.sku}</small>
              </span>
              <strong className={cn('nx-num', l.direction === 'in' ? s.in : s.out)}>
                {l.direction === 'in' ? '+' : '−'}
                {qty(l.quantity)} {l.product.unit.toLowerCase()}
              </strong>
              <span className={cn(s.line__val, 'nx-num')}>{num(l.product.cost) > 0 ? formatMoney(num(l.quantity) * num(l.product.cost)) : '—'}</span>
            </div>
          ))}
        </div>
        <div className={cn(s.summaryBar, needsApproval && s.warnBar)}>
          <span>{needsApproval ? 'Quedará pendiente hasta que un supervisor lo apruebe.' : 'Se aplicará de inmediato.'}</span>
          <span>
            Valor estimado <strong className="nx-num">{formatMoney(total)}</strong>
          </span>
        </div>
        {needsApproval && (
          <Notice icon={<ShieldAlert size={16} />}>
            {can({ permission: 'inventory.adjust_approve' }) ? `Supera el valor que se aplica sin aprobación (${formatMoney(threshold)}).` : 'Tu rol registra ajustes, pero otro usuario con permiso de aprobar debe confirmarlo.'} Mientras tanto no cambian las existencias.
          </Notice>
        )}
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Nuevo ajuste"
      kickerIcon={<SlidersHorizontal size={16} />}
      preview={
        <StudioPreview
          media={<SlidersHorizontal size={28} />}
          mediaStyle={{ background: 'var(--nx-grad-brand)', color: '#fff' }}
          title={REASONS.find((r) => r.value === reason)?.label}
          placeholder="Ajuste de inventario"
          subtitle={branches.find((b) => b.uuid === branchId)?.name ?? 'Elige la sucursal'}
          highlight={{ label: 'Valor estimado', value: formatMoney(total), badge: lines.length ? (needsApproval ? 'Requiere aprobación' : 'Se aplica al guardar') : null, tone: needsApproval ? 'low' : 'good' }}
          chips={lines.slice(0, 6).map((l) => ({ key: l.product.uuid, label: `${l.direction === 'in' ? '+' : '−'}${qty(l.quantity || 0)} ${l.product.name}`, accent: l.direction === 'in' }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ motivo: '¿Por qué ajustas?', productos: '¿Qué entra o sale?', revisar: 'Revisa y confirma' }[step]}
      description={{ motivo: 'El motivo queda en el documento y en la auditoría.', productos: 'Escanea o busca. «Sale» descuenta existencias; «Entra» las suma.', revisar: 'Las salidas se valoran al costo promedio de la sucursal.' }[step]}
      asideNote="Cada ajuste queda numerado (AJ-) y en la auditoría."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || createAdjustment.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          ) : (
            <Button onClick={submit} loading={createAdjustment.isPending} iconLeft={<Check />}>
              {needsApproval ? 'Enviar a aprobación' : 'Aplicar ajuste'}
            </Button>
          )}
        </>
      }
    >
      {content[step]}
      <AnimatePresence>
        {error && (
          <motion.p className={s.out} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </StudioDialog>
  )
}
