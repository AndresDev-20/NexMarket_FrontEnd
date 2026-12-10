import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowLeftRight, ArrowRight, Check, PackageSearch, Route, Send, X } from 'lucide-react'
import { Button, Input, Select, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useInventoryActions, useInventoryBranches } from '../api/inventory.api'
import { BranchSelect } from './InvUi'
import { ProductPicker } from './ProductPicker'
import { num, qty } from '../labels'
import s from '../pages/inventory.module.css'

const STEPS = [
  { key: 'ruta', label: 'Ruta', hint: 'De dónde a dónde', icon: Route },
  { key: 'productos', label: 'Productos', hint: 'Qué se envía', icon: PackageSearch },
  { key: 'revisar', label: 'Revisar', hint: 'Guardar o enviar', icon: Check },
]

/** Nuevo traslado entre sucursales por pasos. Se puede guardar como borrador o enviar de una vez. */
export function TransferStudio({ open, onOpenChange, onDone }) {
  const { branch, branches } = useAuth()
  const all = useInventoryBranches()
  const { createTransfer, sendTransfer } = useInventoryActions()
  const [step, setStep] = useState('ruta')
  const [dir, setDir] = useState(1)
  const [from, setFrom] = useState(branch?.uuid)
  const [to, setTo] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([])
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const index = STEPS.findIndex((x) => x.key === step)
  const exclude = useMemo(() => new Set(lines.map((l) => l.product.uuid)), [lines])
  const destinations = (all.data ?? branches.map((b) => ({ ...b, operates: true }))).filter((b) => b.uuid !== from)
  const fromName = branches.find((b) => b.uuid === from)?.name
  const toName = destinations.find((b) => b.uuid === to)?.name
  const total = lines.reduce((acc, l) => acc + num(l.quantity) * num(l.product.cost), 0)
  const pending = createTransfer.isPending || sendTransfer.isPending

  const check = (k) => {
    if (k === 'ruta' && (!from || !to)) return 'Elige el origen y el destino.'
    if (k === 'productos' && !lines.length) return 'Agrega al menos un producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.quantity) > 0))) return 'Escribe la cantidad de cada producto.'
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
  const save = async (andSend) => {
    const msg = check('ruta') || check('productos')
    if (msg) return setError(msg)
    try {
      const tr = await createTransfer.mutateAsync({ fromBranchId: from, toBranchId: to, notes: notes.trim() || null, lines: lines.map((l) => ({ productId: l.product.uuid, quantity: String(num(l.quantity)) })) })
      if (andSend) await sendTransfer.mutateAsync({ uuid: tr.uuid, idempotencyKey: key })
      onDone?.(tr)
      onOpenChange(false)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo guardar el traslado.')
    }
    return undefined
  }
  const update = (i, patch) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const content = {
    ruta: (
      <div className={s.stack}>
        <BranchSelect label="Sale de" value={from} onChange={setFrom} includeAll={false} />
        <div className={s.summaryBar} style={{ justifyContent: 'center' }}>
          <ArrowLeftRight size={18} />
        </div>
        <Select label="Llega a" options={destinations.map((b) => ({ value: b.uuid, label: b.name, description: b.operates ? undefined : 'La recibe el personal de esa sucursal' }))} value={to} onValueChange={setTo} placeholder="Elige la sucursal de destino" />
        <Input label="Nota" placeholder="Opcional: motivo, quién lo lleva…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    ),
    productos: (
      <div className={s.stack}>
        <ProductPicker autoFocus exclude={exclude} onPick={(p) => setLines((ls) => [...ls, { product: p, quantity: '1' }])} />
        {lines.length === 0 ? (
          <p className={s.muted}>Escanea o busca los productos que vas a enviar.</p>
        ) : (
          <div className={s.lines}>
            <AnimatePresence initial={false}>
              {lines.map((l, i) => (
                <motion.div key={l.product.uuid} layout className={s.line} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }} transition={{ duration: 0.2, ease: EASE }}>
                  <span className={s.line__name}>
                    <strong>{l.product.name}</strong>
                    <small>
                      {l.product.sku} · disponibles en total {qty(l.product.stock)}
                    </small>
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
        <div className={s.summaryBar}>
          <span className={s.route}>
            {fromName} <ArrowRight size={16} /> {toName}
          </span>
          <span>
            Valor aprox. <strong className="nx-num">{formatMoney(total)}</strong>
          </span>
        </div>
        <div className={s.lines}>
          {lines.map((l) => (
            <div key={l.product.uuid} className={s.line} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span className={s.line__name}>
                <strong>{l.product.name}</strong>
                <small>{l.product.sku}</small>
              </span>
              <strong className="nx-num">
                {qty(l.quantity)} {l.product.unit.toLowerCase()}
              </strong>
            </div>
          ))}
        </div>
        <p className={s.muted}>«Enviar» descuenta ya las existencias de {fromName} al costo promedio; la sucursal de destino las suma cuando confirme lo recibido.</p>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Nuevo traslado"
      kickerIcon={<ArrowLeftRight size={16} />}
      preview={
        <StudioPreview
          media={<ArrowLeftRight size={28} />}
          mediaStyle={{ background: 'linear-gradient(135deg,#d97706,#fbbf24)', color: '#fff' }}
          title={toName ? `${fromName} → ${toName}` : fromName}
          placeholder="Traslado"
          subtitle={toName ? 'Entre sucursales' : 'Elige el destino'}
          highlight={{ label: 'Productos', value: `${lines.length}`, badge: lines.length ? `${qty(lines.reduce((a, l) => a + num(l.quantity), 0))} unidades` : null, tone: 'info' }}
          chips={lines.slice(0, 6).map((l) => ({ key: l.product.uuid, label: `${qty(l.quantity || 0)} ${l.product.name}` }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ ruta: '¿De dónde a dónde?', productos: '¿Qué se envía?', revisar: 'Revisa el traslado' }[step]}
      description={{ ruta: 'El destino puede ser cualquier sucursal de la empresa.', productos: 'Escanea o busca los productos y escribe la cantidad.', revisar: 'Guárdalo como borrador o envíalo de una vez.' }[step]}
      asideNote="Cada traslado queda numerado (TR-) y en la auditoría."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || pending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => save(false)} loading={createTransfer.isPending && !sendTransfer.isPending} disabled={pending}>
                Guardar borrador
              </Button>
              <Button iconLeft={<Send />} onClick={() => save(true)} loading={pending}>
                Enviar ahora
              </Button>
            </>
          )}
        </>
      }
    >
      {content[step]}
      <AnimatePresence>
        {error && (
          <motion.p className={cn(s.out)} role="alert" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} style={{ marginTop: 12 }}>
            {error}
          </motion.p>
        )}
      </AnimatePresence>
    </StudioDialog>
  )
}
