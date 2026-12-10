import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, FileText, PackageCheck, PackageSearch, Plus, Truck, Wallet, X } from 'lucide-react'
import { useQueryClient } from '@tanstack/react-query'
import { Button, Input, MoneyInput, Select, Skeleton, StudioDialog, StudioPreview, StudioSection, StudioSpacer, toast } from '../../../design-system'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { applyPriceUpdates, getProduct, useActiveSuppliers, usePayMethods, usePurchaseActions, useReceiptPreview } from '../api/purchases.api'
import { CHARGE_CONCEPTS, initialEdits, lineFromProduct, num, previewTotals, priceKey, qty, termsText } from '../labels'
import { PriceReview } from './PriceReview'
import { GRADIENT } from '../sections'
import { LinesEditor } from './LinesEditor'
import { BranchField, SupplierSelect, Totals } from './PurchaseUi'
import s from './purchases.module.css'

const STEPS = [
  { key: 'factura', label: 'Factura', hint: 'Proveedor y documento', icon: FileText },
  { key: 'productos', label: 'Productos', hint: 'Qué llegó', icon: PackageSearch },
  { key: 'pago', label: 'Fletes y pago', hint: 'Cargos y cómo se paga', icon: Wallet },
  { key: 'revisar', label: 'Confirmar', hint: 'Entra al inventario', icon: Check },
]

/**
 * Recepción de mercancía por pasos, con o sin orden de compra. Al confirmar, en una sola operación:
 * suben las existencias, se recalcula el costo promedio, se registra la deuda (o el pago) y el asiento.
 */
export function ReceiptStudio({ open, onOpenChange, fromOrder, onDone }) {
  const { branch, branches, can } = useAuth()
  const suppliers = useActiveSuppliers()
  const methods = usePayMethods().data ?? []
  const { receive } = usePurchaseActions()
  const [step, setStep] = useState('factura')
  const [dir, setDir] = useState(1)
  const [supplierId, setSupplierId] = useState(fromOrder?.supplier.uuid ?? '')
  const [branchId, setBranchId] = useState(fromOrder?.branch.uuid ?? branch?.uuid ?? branches[0]?.uuid)
  const [invoice, setInvoice] = useState('')
  const [invoiceDate, setInvoiceDate] = useState('')
  const [terms, setTerms] = useState(fromOrder?.paymentTerms ?? null)
  const [creditDays, setCreditDays] = useState(fromOrder?.paymentTerms === 'credit' ? String(fromOrder.creditDays) : '')
  const [notes, setNotes] = useState('')
  const [lines, setLines] = useState([])
  const [loadingOrder, setLoadingOrder] = useState(Boolean(fromOrder))
  const [charges, setCharges] = useState([])
  const [payNow, setPayNow] = useState('now')
  const [methodId, setMethodId] = useState('')
  const [reference, setReference] = useState('')
  const [error, setError] = useState(null)
  const [key] = useState(() => crypto.randomUUID())
  const index = STEPS.findIndex((x) => x.key === step)
  const supplier = suppliers.find((x) => x.uuid === supplierId)
  const supplierName = fromOrder?.supplier.name ?? supplier?.displayName
  const payTerms = terms ?? supplier?.paymentTerms ?? 'cash'
  const days = creditDays !== '' ? creditDays : String(supplier?.creditDays ?? 30)
  const method = methods.find((m) => m.uuid === methodId)
  const totals = previewTotals(lines, charges)
  const qc = useQueryClient()
  const canPrice = can({ permission: 'products.price_edit' }) && can({ permission: 'products.manage' })
  const previewBody = {
    branchId,
    lines: lines.filter((l) => num(l.quantity) > 0 && num(l.unitCost) > 0).map((l) => ({ productId: l.product.uuid, unitId: l.unitId, quantity: String(num(l.quantity)), unitCost: String(num(l.unitCost)), ...(num(l.discountPct) > 0 && { discountPct: String(num(l.discountPct)) }) })),
    charges: charges.filter((c) => num(c.amount) > 0).map((c) => ({ amount: String(num(c.amount)) })),
  }
  const pv = useReceiptPreview(previewBody, { enabled: step === 'revisar' && previewBody.lines.length > 0 })
  const [edits, setEdits] = useState({})
  const [editsFor, setEditsFor] = useState(null)
  // Al llegar una vista previa nueva se proponen los precios sugeridos (se ajusta en el render, sin efecto)
  if (pv.data && editsFor !== pv.data) {
    setEditsFor(pv.data)
    setEdits(initialEdits(pv.data))
  }
  const branchName = branches.find((b) => b.uuid === branchId)?.name
  const pendingByLine = new Map((fromOrder?.lines ?? []).map((l) => [l.uuid, num(l.qtyPending)]))

  // Desde una orden: se precargan las líneas pendientes con su presentación y costo pactado
  useEffect(() => {
    if (!fromOrder) return undefined
    let alive = true
    const pending = fromOrder.lines.filter((l) => num(l.qtyPending) > 0)
    Promise.all(pending.map((l) => getProduct(l.product.uuid)))
      .then((products) => {
        if (!alive) return
        setLines(pending.map((l, i) => ({ ...lineFromProduct(products[i], { unitId: l.unit.uuid, quantity: num(l.qtyPending), unitCost: l.unitCost, poLineId: l.uuid }), discountPct: num(l.discountPct) ? String(num(l.discountPct)) : '' })))
      })
      .catch(() => alive && setError('No se pudieron cargar los productos de la orden.'))
      .finally(() => alive && setLoadingOrder(false))
    return () => {
      alive = false
    }
  }, [fromOrder])

  const check = (k) => {
    if (k === 'factura' && !supplierId) return 'Elige el proveedor.'
    if (k === 'factura' && payTerms === 'credit' && !(num(days) > 0)) return 'Escribe los días de crédito.'
    if (k === 'productos' && !lines.length) return 'Agrega al menos un producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.quantity) > 0))) return 'Escribe la cantidad de cada producto.'
    if (k === 'productos' && lines.some((l) => !(num(l.unitCost) > 0))) return 'Escribe el costo de cada producto (sin IVA).'
    if (k === 'productos' && lines.some((l) => num(l.discountPct) < 0 || num(l.discountPct) > 100)) return 'El descuento va de 0 a 100 %.'
    if (k === 'productos' && !can({ permission: 'purchases.receive_over' })) {
      const over = lines.find((l) => l.poLineId && num(l.quantity) * l.factor > (pendingByLine.get(l.poLineId) ?? 0) * (fromOrder.lines.find((x) => x.uuid === l.poLineId)?.factor ?? 1) + 1e-9)
      if (over) return `De «${over.product.name}» estás recibiendo más de lo que falta en la orden.`
    }
    if (k === 'pago' && charges.some((c) => !(num(c.amount) > 0))) return 'Escribe el valor de cada cargo o quítalo.'
    if (k === 'pago' && payTerms === 'cash' && payNow === 'now' && !methodId) return 'Elige con qué medio se pagó.'
    if (k === 'pago' && payTerms === 'cash' && payNow === 'now' && method?.requiresReference && !reference.trim()) return `${method.name} pide una referencia (número de la transferencia o comprobante).`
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
  const confirm = async () => {
    for (const st of STEPS) {
      const msg = check(st.key)
      if (msg) return setError(msg)
    }
    try {
      const r = await receive.mutateAsync({
        idempotencyKey: key,
        branchId,
        supplierId,
        ...(fromOrder && { purchaseOrderId: fromOrder.uuid }),
        supplierInvoiceNumber: invoice.trim() || null,
        supplierInvoiceDate: invoiceDate || null,
        paymentTerms: payTerms,
        ...(payTerms === 'credit' && { creditDays: Number(days) }),
        notes: notes.trim() || null,
        lines: lines.map((l) => ({ productId: l.product.uuid, unitId: l.unitId, quantity: String(num(l.quantity)), unitCost: String(num(l.unitCost)), ...(num(l.discountPct) > 0 && { discountPct: String(num(l.discountPct)) }), ...(l.poLineId && { poLineId: l.poLineId }) })),
        charges: charges.map((c) => ({ concept: c.concept, description: c.description.trim() || null, amount: String(num(c.amount)) })),
        ...(payTerms === 'cash' && payNow === 'now' && { payment: { paymentMethodId: methodId, reference: reference.trim() || null } }),
      })
      // Precios de venta elegidos: después de confirmar la recepción (cada producto queda auditado)
      const updates = canPrice && pv.data
        ? pv.data.products.flatMap((x) => x.prices.map((p) => ({ x, p, e: edits[priceKey(x.product.uuid, p.priceList.uuid, p.unit?.uuid)] }))).filter(({ p, e }) => e?.on && num(e.price) > 0 && num(e.price) !== num(p.price)).map(({ x, p, e }) => ({ productId: x.product.uuid, name: x.product.name, priceListId: p.priceList.uuid, unitId: p.unit?.uuid ?? null, price: String(num(e.price)) }))
        : []
      if (updates.length) {
        const failed = await applyPriceUpdates(updates)
        qc.invalidateQueries({ queryKey: ['catalog'] })
        if (failed.length) toast.error(`No se pudo cambiar el precio de: ${failed.join(', ')}. Cámbialo desde Productos.`)
        else toast.success(`Precios de venta actualizados (${new Set(updates.map((u) => u.productId)).size} ${new Set(updates.map((u) => u.productId)).size === 1 ? 'producto' : 'productos'})`)
      }
      // Primero se cierra esta ventana y luego se abre la siguiente (la ficha del documento)
      onOpenChange(false)
      onDone?.(r)
    } catch (err) {
      setError(err?.response?.data?.error?.message ?? 'No se pudo confirmar la recepción.')
    }
    return undefined
  }
  const setCharge = (i, patch) => setCharges((cs) => cs.map((c, j) => (j === i ? { ...c, ...patch } : c)))

  const content = {
    factura: (
      <div className={s.editor}>
        {fromOrder ? (
          <Notice icon={<Truck size={16} />}>
            Recibiendo la orden <strong>{fromOrder.number}</strong> de {fromOrder.supplier.name} en {fromOrder.branch.name}.
          </Notice>
        ) : (
          <>
            <SupplierSelect suppliers={suppliers} value={supplierId} onChange={(v) => { setSupplierId(v); setTerms(null); setCreditDays('') }} />
            <BranchField label="Llega a la sucursal" value={branchId} onChange={setBranchId} />
          </>
        )}
        <div className={s.grid2}>
          <Input label="N.º de factura del proveedor" placeholder="Ej. FE-10234" value={invoice} onChange={(e) => setInvoice(e.target.value)} />
          <Input label="Fecha de la factura" type="date" value={invoiceDate} onChange={(e) => setInvoiceDate(e.target.value)} />
        </div>
        <div className={s.grid2}>
          <div>
            <Segmented
              options={[
                { value: 'cash', label: 'Contado' },
                { value: 'credit', label: 'Crédito' },
              ]}
              value={payTerms}
              onChange={setTerms}
              layoutId="rc-terms"
              label="Forma de pago"
            />
          </div>
          {payTerms === 'credit' && <Input label="Días de crédito" hint="La fecha de vencimiento se calcula desde hoy." inputClassName="nx-num" inputMode="numeric" value={days} onChange={(e) => setCreditDays(e.target.value.replace(/\D/g, ''))} />}
        </div>
        <Input label="Nota" placeholder="Opcional: quién entregó, estado de la mercancía…" value={notes} onChange={(e) => setNotes(e.target.value)} />
      </div>
    ),
    productos: loadingOrder ? <Skeleton height={200} radius={16} /> : <LinesEditor lines={lines} onChange={setLines} showCostChange pendingOf={(l) => (l.poLineId ? pendingByLine.get(l.poLineId) : null)} />,
    pago: (
      <div className={s.editor}>
        <StudioSection icon={<Truck size={18} />} title="Fletes y otros cargos" text="Se reparten entre los productos según su valor y suben su costo.">
          <div className={s.charges}>
            <AnimatePresence initial={false}>
              {charges.map((c, i) => (
                <motion.div key={c.key} className={s.charge} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20 }}>
                  <Select label="Concepto" size="sm" options={CHARGE_CONCEPTS} value={c.concept} onValueChange={(v) => setCharge(i, { concept: v })} />
                  <Input label="Detalle" size="sm" placeholder="Opcional" value={c.description} onChange={(e) => setCharge(i, { description: e.target.value })} />
                  <MoneyInput label="Valor" size="sm" decimals={2} value={c.amount} onValueChange={(v) => setCharge(i, { amount: v })} />
                  <Button variant="ghost" size="sm" iconOnly aria-label="Quitar cargo" onClick={() => setCharges((cs) => cs.filter((_, j) => j !== i))}>
                    <X />
                  </Button>
                </motion.div>
              ))}
            </AnimatePresence>
            <div>
              <Button variant="secondary" size="sm" iconLeft={<Plus />} onClick={() => setCharges((cs) => [...cs, { key: crypto.randomUUID(), concept: 'freight', description: '', amount: '' }])}>
                Agregar flete o cargo
              </Button>
            </div>
          </div>
        </StudioSection>
        <StudioSection icon={<Wallet size={18} />} title="Pago" text={payTerms === 'credit' ? `A crédito: queda como cuenta por pagar a ${days} días.` : 'De contado: puedes registrar el pago ahora o dejarlo pendiente.'}>
          {payTerms === 'credit' ? (
            <p className={s.muted}>Se registra la deuda con {supplierName}. Los pagos se hacen después desde «Cuentas por pagar».</p>
          ) : (
            <div className={s.editor}>
              <Segmented
                options={[
                  { value: 'now', label: 'Ya se pagó' },
                  { value: 'later', label: 'Queda pendiente' },
                ]}
                value={payNow}
                onChange={setPayNow}
                layoutId="rc-paynow"
                label="¿Ya se pagó?"
              />
              {payNow === 'now' ? (
                <div className={s.grid2}>
                  <Select label="Medio de pago" options={methods.map((m) => ({ value: m.uuid, label: m.name }))} value={methodId} onValueChange={setMethodId} placeholder="Elige el medio" />
                  <Input label="Referencia" placeholder={method?.requiresReference ? 'Obligatoria' : 'Opcional'} value={reference} onChange={(e) => setReference(e.target.value)} />
                </div>
              ) : (
                <p className={s.muted}>Queda como cuenta por pagar y la pagas cuando quieras.</p>
              )}
              {payNow === 'now' && methods.length === 0 && <p className={s.muted}>No hay medios de pago para proveedores (transferencia, consignación…). Créalos en Configuración → Medios de pago.</p>}
              <p className={s.muted}>El efectivo de la caja del día se podrá usar cuando llegue el módulo de Cajas.</p>
            </div>
          )}
        </StudioSection>
      </div>
    ),
    revisar: (
      <div className={s.editor}>
        <div className={s.rows}>
          {lines.map((l) => (
            <div key={l.key} className={s.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
              <span className={s.alloc__text}>
                <strong>{l.product.name}</strong>
                <small>
                  {qty(l.quantity)} {packLabel(l)} × {formatMoney(l.unitCost, { decimals: 2 })}
                  {l.factor > 1 && ` = ${qty(num(l.quantity) * l.factor)} ${l.product.baseUnit.code.toLowerCase()}`}
                </small>
              </span>
              <strong className="nx-num">{formatMoney(previewTotals([l]).total, { decimals: 2 })}</strong>
            </div>
          ))}
        </div>
        <PriceReview preview={pv.data} loading={pv.isLoading} edits={edits} onEdit={(k, v) => setEdits((e) => ({ ...e, [k]: v }))} canEdit={canPrice} branchName={branchName} />
        <Totals t={totals} note={payTerms === 'credit' ? `Queda por pagar · ${termsText('credit', days)}` : payNow === 'now' ? `Se paga ya con ${method?.name ?? '—'}` : 'Queda pendiente de pago'} />
        <p className={s.muted}>Al confirmar suben las existencias, se recalcula el costo promedio y queda el asiento contable. No se puede editar: si algo está mal, se anula y se registra de nuevo.</p>
      </div>
    ),
  }

  return (
    <StudioDialog
      open={open}
      onOpenChange={onOpenChange}
      kicker={fromOrder ? `Recibir ${fromOrder.number}` : 'Nueva recepción'}
      kickerIcon={<PackageCheck size={16} />}
      preview={
        <StudioPreview
          media={<PackageCheck size={28} />}
          mediaStyle={{ background: GRADIENT.receipt, color: '#fff' }}
          title={supplierName}
          placeholder="Recepción de mercancía"
          subtitle={invoice ? `Factura ${invoice}` : supplierName ? termsText(payTerms, days) : 'Elige el proveedor'}
          highlight={{ label: 'Total de la compra', value: formatMoney(totals.total), badge: lines.length ? `${lines.length} ${lines.length === 1 ? 'producto' : 'productos'}` : null, tone: 'good' }}
          chips={lines.slice(0, 6).map((l) => ({ key: l.key, label: `${qty(l.quantity || 0)} ${l.product.name}` }))}
        />
      }
      steps={STEPS}
      step={step}
      onStepChange={go}
      wizard
      done={new Set(STEPS.slice(0, index).map((x) => x.key))}
      direction={dir}
      title={{ factura: '¿De quién es la factura?', productos: '¿Qué llegó?', pago: 'Fletes y pago', revisar: 'Confirma la recepción' }[step]}
      description={{ factura: 'Los datos de la factura del proveedor quedan en el documento.', productos: 'Escanea o busca; cambia la presentación si llegó por caja. Costos sin IVA.', pago: 'Los fletes suben el costo de la mercancía.', revisar: 'Revisa cantidades y valores antes de confirmar.' }[step]}
      asideNote="Cada recepción queda numerada (RM-), con su asiento y en la auditoría."
      footer={
        <>
          <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || receive.isPending}>
            Atrás
          </Button>
          <StudioSpacer />
          {index < STEPS.length - 1 ? (
            <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />} disabled={loadingOrder}>
              Siguiente
            </Button>
          ) : (
            <Button iconLeft={<PackageCheck />} onClick={confirm} loading={receive.isPending}>
              {Object.values(edits).some((e) => e.on) && canPrice ? 'Confirmar y actualizar precios' : 'Confirmar e ingresar'}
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

function packLabel(l) {
  if (l.factor === 1) return l.product.baseUnit.name.toLowerCase()
  const p = l.product.presentations?.find((x) => x.unit.uuid === l.unitId)
  return p ? p.unit.name.toLowerCase() : ''
}
