import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, ClipboardList, PackageSearch, Truck } from 'lucide-react'
import { Button, Input, StudioDialog, StudioPreview, StudioSpacer } from '../../../design-system'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Segmented } from '../../inventory/components/InvUi'
import { useActiveSuppliers, usePurchaseActions } from '../api/purchases.api'
import { num, previewTotals, qty, termsText } from '../labels'
import { GRADIENT } from '../sections'
import { LinesEditor } from './LinesEditor'
import { BranchField, SupplierSelect, Totals } from './PurchaseUi'
import s from './purchases.module.css'

const STEPS = [
  { key: 'proveedor', label: 'Proveedor', hint: 'A quién y dónde', icon: Truck },
  { key: 'productos', label: 'Productos', hint: 'Qué se pide', icon: PackageSearch },
  { key: 'revisar', label: 'Revisar', hint: 'Guardar o aprobar', icon: Check },
]

/** Nueva orden de compra por pasos. No mueve inventario: solo deja el pedido listo para recibir. */
export function OrderStudio({ open, onOpenChange, onDone }) {
  const { branch, branches, can } = useAuth()
  const suppliers = useActiveSuppliers()
  const { createOrder } = usePurchaseActions()
  const [step, setStep] = useState('proveedor')
  const [dir, setDir] = useState(1)
  const [supplierId, setSupplierId] = useState('')
  const [branchId, setBranchId] = useState(branch?.uuid ?? branches[0]?.uuid)
  const [terms, setTerms] = useState(null)
  const [creditDays, setCreditDays] = useState('')
  const [expectedDate, setExpectedDate] = useState('')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([])
  const [error, setError] = useState(null)
  const index = STEPS.findIndex((x) => x.key === step)
  const supplier = suppliers.find((x) => x.uuid === supplierId)
  const payTerms = terms ?? supplier?.paymentTerms ?? 'cash'
  const days = creditDays !== '' ? creditDays : String(supplier?.creditDays ?? 30)
  const totals = previewTotals(lines)

  const check = (k) => {
    if (k === 'proveedor' && !supplierId) return 'Elige el proveedor.'
    if (k === 'proveedor' && payTerms === 'credit' && !(num(days) > 0)) return 'Escribe los días de crédito.'
    if (k === 'productos' && !lines.length) return 'Agrega al menos un producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.quantity) > 0))) return 'Escribe la cantidad de cada producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.unitCost) > 0))) return 'Escribe el costo de cada producto.'
    if (k === 'productos' && lines.some((l) => num(l.discountPct) < 0 || num(l.discountPct) > 100)) return 'El descuento va de 0 a 100 %.'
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
  const save = async (approve) => {
    const msg = check('proveedor') || check('productos')
    if (msg) return setError(msg)
    try {
      const o = await createOrder.mutateAsync({
        branchId,
        supplierId,
        approve,
        paymentTerms: payTerms,
        ...(payTerms === 'credit' && { creditDays: Number(days) }),
        expectedDate: expectedDate || null,
        notes: notes.trim() || null,
        lines: lines.map((l) => ({ productId: l.product.uuid, unitId: l.unitId, quantity: String(num(l.quantity)), unitCost: String(num(l.unitCost)), ...(num(l.discountPct) > 0 && { discountPct: String(num(l.discountPct)) }) })),
      })
      // Primero se cierra esta ventana y luego se abre la siguiente (la ficha del documento)
      onOpenChange(false)
      onDone?.(o)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo guardar la orden.')
    }
    return undefined
  }

  const content = {
    proveedor: (
      <div className={s.editor}>
        <SupplierSelect suppliers={suppliers} value={supplierId} onChange={(v) => { setSupplierId(v); setTerms(null); setCreditDays('') }} />
        <BranchField label="Llega a la sucursal" value={branchId} onChange={setBranchId} />
        <div className={s.grid2}>
          <div>
            <Segmented
              options={[
                { value: 'cash', label: 'Contado' },
                { value: 'credit', label: 'Crédito' },
              ]}
              value={payTerms}
              onChange={setTerms}
              layoutId="po-terms"
              label="Forma de pago"
            />
          </div>
          {payTerms === 'credit' && <Input label="Días de crédito" inputClassName="nx-num" inputMode="numeric" value={days} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, ''))} />}
        </div>
        <div className={s.grid2}>
          <Input label="Fecha esperada de entrega" type="date" value={expectedDate} onChange={(e) => setExpectedDate(e.target.value)} />
          <Input label="Nota" placeholder="Opcional" value={notes} onChange={(e) => setNotes(e.target.value)} />
        </div>
      </div>
    ),
    productos: <LinesEditor lines={lines} onChange={setLines} />,
    revisar: (
      <div className={s.editor}>
        <div className={s.rows}>
          {lines.map((l) => (
            <div key={l.key} className={s.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span className={s.alloc__text}>
                <strong>{l.product.name}</strong>
                <small>
                  {qty(l.quantity)} × {formatMoney(l.unitCost, { decimals: 2 })} {num(l.discountPct) > 0 && `· desc. ${num(l.discountPct)} %`}
                </small>
              </span>
              <strong className="nx-num">{formatMoney(previewTotals([l]).total, { decimals: 2 })}</strong>
            </div>
          ))}
        </div>
        <Totals t={totals} note="Valores de referencia: los costos reales quedan en la recepción, con la factura del proveedor." />
        <p className={s.muted}>La orden no mueve inventario. Cuando llegue la mercancía, la recibes desde la orden y ahí se suman las existencias.</p>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker="Nueva orden de compra"
      kickerIcon={<ClipboardList size={16} />}
      preview={
        <StudioPreview
          media={<ClipboardList size={28} />}
          mediaStyle={{ background: GRADIENT.order, color: '#fff' }}
          title={supplier?.displayName}
          placeholder="Orden de compra"
          subtitle={supplier ? termsText(payTerms, days) : 'Elige el proveedor'}
          highlight={{ label: 'Total estimado', value: formatMoney(totals.total), badge: lines.length ? `${lines.length} ${lines.length === 1 ? 'producto' : 'productos'}` : null, tone: 'info' }}
          chips={lines.slice(0, 6).map((l) => ({ key: l.key, label: `${qty(l.quantity || 0)} ${l.product.name}` }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ proveedor: '¿A quién le pides?', productos: '¿Qué vas a pedir?', revisar: 'Revisa la orden' }[step]}
      description={{ proveedor: 'Las condiciones de pago se toman del proveedor; puedes cambiarlas para esta orden.', productos: 'Por unidad o por caja, con el costo que te cotizó el proveedor (sin IVA).', revisar: 'Guárdala como borrador o apruébala para poder recibirla.' }[step]}
      asideNote="Cada orden queda numerada (OC-) y en la auditoría."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || createOrder.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
              Siguiente
            </Button>
          ) : (
            <>
              <Button variant={can({ permission: 'purchases.approve' }) ? 'secondary' : 'primary'} onClick={() => save(false)} disabled={createOrder.isPending}>
                Guardar borrador
              </Button>
              {can({ permission: 'purchases.approve' }) && (
                <Button iconLeft={<Check />} onClick={() => save(true)} loading={createOrder.isPending}>
                  Crear aprobada
                </Button>
              )}
            </>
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
