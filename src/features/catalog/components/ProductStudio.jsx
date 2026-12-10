import { useMemo, useState } from 'react'
import { useFieldArray, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Barcode, Boxes, Check, CircleDollarSign, Eye, EyeOff, FileText, ImagePlus, Info, PackagePlus, PartyPopper, Pencil, Plus, RotateCcw, Trash2, Truck, Warehouse } from 'lucide-react'
import { Button, ConfirmDialog, StudioDialog, StudioPreview, StudioSpacer, Tooltip } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { applyServerErrors } from '../../../lib/mutations'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { LinksPanel } from '../../suppliers/components/LinksPanel'
import { useBrands, useCategories, useGenerateBarcode, usePriceLists, useProduct, useProductStock, useSaveProduct, useTaxes, useUnits } from '../api/catalog.api'
import { ProductView } from './ProductView'
import { CategoryModal } from '../pages/CategoriesPage'
import { estimateMargin, marginTone, productPlaceholder } from '../visuals'
import { CategoryGlyph } from './CategoryGlyph'
import { CodigosStep, DatosStep, EmpaqueStep, ExistenciasStep, ImagePanel, PreciosStep, QuickBrandModal, StockPanel } from './ProductSteps'
import { num, priceKey, stockTotal, usePacks } from './productForm'
import s from './ProductStudio.module.css'
import { HistoryButton } from '../../audit/components/HistoryButton'

const BARCODE_RE = /^[A-Za-z0-9.-]{3,50}$/
const QTY_RE = /^\d{0,9}([.,]\d{0,3})?$/
const schema = z
  .object({
    name: z.string().trim().min(1, 'Escribe el nombre del producto.').max(200),
    sku: z.union([z.literal(''), z.string().trim().regex(/^[A-Za-z0-9._-]{1,50}$/, 'Letras, números, punto, guion o guion bajo.')]),
    description: z.string().max(2000).optional(),
    categoryId: z.string().min(1, 'Selecciona una categoría.'),
    brandId: z.string(),
    baseUnitId: z.string().min(1, 'Selecciona la unidad.'),
    taxId: z.string().min(1, 'Selecciona el impuesto.'),
    costUnitId: z.string(),
    costAmount: z.string().regex(/^\d{0,12}(\.\d{0,6})?$/, 'Costo inválido.'),
    tracksInventory: z.boolean(),
    active: z.boolean(),
    barcodes: z.array(z.object({ barcode: z.string().trim().regex(BARCODE_RE, 'Entre 3 y 50 letras, números, punto o guion.'), unitId: z.string(), isPrimary: z.boolean(), isInternal: z.boolean() })),
    presentations: z.array(z.object({ unitId: z.string().min(1, 'Elige la presentación.'), factor: z.string().regex(/^\d{1,8}(\.\d{1,3})?$/, 'Cantidad inválida.').refine((v) => Number(v) > 0, 'Mayor que 0.') })),
    prices: z.record(z.string(), z.string().optional()),
    stock: z.record(z.string(), z.record(z.string(), z.string().regex(QTY_RE, 'Cantidad inválida.').optional())),
  })
  .superRefine((v, ctx) => {
    const seen = new Set()
    v.presentations.forEach((p, i) => {
      if (p.unitId === v.baseUnitId) ctx.addIssue({ code: 'custom', path: ['presentations', i, 'unitId'], message: 'Es la unidad mínima.' })
      if (seen.has(p.unitId)) ctx.addIssue({ code: 'custom', path: ['presentations', i, 'unitId'], message: 'Repetida.' })
      seen.add(p.unitId)
    })
    const codes = new Set()
    v.barcodes.forEach((b, i) => {
      if (codes.has(b.barcode)) ctx.addIssue({ code: 'custom', path: ['barcodes', i, 'barcode'], message: 'Código repetido.' })
      codes.add(b.barcode)
    })
  })


function toForm(p, defaults) {
  const prices = {}
  for (const x of p?.prices ?? []) prices[priceKey(x.priceList.uuid, x.unitId)] = String(Number(x.price))
  return {
    name: p?.name ?? '',
    sku: p?.sku ?? '',
    description: p?.description ?? '',
    categoryId: p?.category.uuid ?? '',
    brandId: p?.brand?.uuid ?? 'none',
    baseUnitId: p?.baseUnit.uuid ?? defaults.unitId ?? '',
    taxId: p?.tax.uuid ?? defaults.taxId ?? '',
    costUnitId: 'base',
    costAmount: p ? String(Number(p.cost)) : '',
    tracksInventory: p?.tracksInventory ?? true,
    active: (p?.status ?? 'active') === 'active',
    barcodes: (p?.barcodes ?? []).map((b) => ({ barcode: b.barcode, unitId: b.unitId ?? 'base', isPrimary: b.isPrimary, isInternal: b.isInternal })),
    presentations: (p?.presentations ?? []).map((x) => ({ unitId: x.unit.uuid, factor: String(Number(x.factor)) })),
    prices,
    stock: {},
  }
}

const STEPS = {
  datos: { label: 'Datos', hint: 'Nombre, categoría y marca', icon: FileText, title: 'Datos del producto', text: '¿Qué es y dónde lo encuentras? Si falta la categoría o la marca, créala aquí mismo.', fields: ['name', 'sku', 'categoryId', 'brandId', 'taxId'] },
  empaque: { label: 'Empaque y costo', hint: 'Unidad, cajas, costo', icon: Boxes, title: 'Cómo lo compras y lo vendes', text: 'Define la unidad mínima, las presentaciones (caja × 50) y lo que te cuesta.', fields: ['baseUnitId', 'presentations', 'costAmount'] },
  precios: { label: 'Precios', hint: 'Por unidad y por caja', icon: CircleDollarSign, title: 'Precios de venta', text: 'Un precio para cada presentación y lista. El margen se calcula en vivo.', fields: ['prices'] },
  codigos: { label: 'Códigos', hint: 'Código de barras', icon: Barcode, title: 'Códigos de barras', text: 'El lector del POS encuentra el producto con estos códigos.', fields: ['barcodes'] },
  existencias: { label: 'Existencias', hint: '¿Cuántos tienes hoy?', icon: Warehouse, title: 'Existencias', text: 'Lo que tienes hoy en cada sucursal.', fields: ['stock'] },
  imagen: { label: 'Imagen', hint: 'Foto del producto', icon: ImagePlus, title: 'Imagen', text: 'Una foto ayuda a reconocerlo en el POS y en el catálogo.' },
  proveedores: { label: 'Proveedores', hint: 'Quién te lo vende', icon: Truck, title: 'Proveedores', text: 'Quién te lo vende, con su código y último costo.' },
}
const CREATE_FLOW = ['datos', 'empaque', 'precios', 'codigos', 'existencias']

/** Pantalla final después de crear: foto y proveedor (opcionales). */
function Done({ product, onAnother, onClose, canSuppliers, canManageSuppliers }) {
  const [tab, setTab] = useState('imagen')
  return (
    <div className={s.done}>
      <motion.div className={s.done__badge} initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', stiffness: 420, damping: 18 }}>
        <PartyPopper size={28} />
      </motion.div>
      <motion.h3 initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.1 } }}>
        ¡{product.name} quedó creado!
      </motion.h3>
      <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1, transition: { delay: 0.18 } }}>
        SKU <strong className="nx-num">{product.sku}</strong>
        {product.initialLoads?.length > 0 && <> · existencias registradas en {product.initialLoads.map((l) => `${l.branch.name} (${l.number})`).join(', ')}</>}
      </motion.p>
      <div className={s.done__tabs} role="tablist">
        <button type="button" role="tab" aria-selected={tab === 'imagen'} className={cn(s.done__tab, tab === 'imagen' && s['done__tab--on'])} onClick={() => setTab('imagen')}>
          <ImagePlus size={15} /> Foto
        </button>
        {canSuppliers && (
          <button type="button" role="tab" aria-selected={tab === 'proveedores'} className={cn(s.done__tab, tab === 'proveedores' && s['done__tab--on'])} onClick={() => setTab('proveedores')}>
            <Truck size={15} /> Proveedor
          </button>
        )}
      </div>
      <div className={s.done__panel}>{tab === 'imagen' ? <ImagePanel product={product} /> : <LinksPanel by="product" uuid={product.uuid} canManage={canManageSuppliers} />}</div>
      <div className={s.done__actions}>
        <Button variant="secondary" iconLeft={<Plus />} onClick={onAnother}>
          Crear otro producto
        </Button>
        <Button iconLeft={<Check />} onClick={onClose}>
          Terminar
        </Button>
      </div>
    </div>
  )
}

/**
 * Ficha de producto en una ventana central.
 * Crear: asistente por pasos con vista previa en vivo. Editar: las mismas secciones, libres, con Existencias, Imagen y Proveedores.
 * @param {{ open, onOpenChange, uuid?: string, onCreateAnother?: () => void }} props
 */
export function ProductStudio({ open, onOpenChange, uuid, onCreateAnother }) {
  const editing = Boolean(uuid)
  const { can, branches } = useAuth()
  const canPrice = can({ permission: 'products.price_edit' })
  const canStock = can({ permission: 'inventory.adjust' })
  const canSuppliers = can({ permission: 'suppliers.view' })
  const canManageSuppliers = can({ permission: 'suppliers.manage' })
  const product = useProduct(uuid)
  const categories = useCategories()
  const brands = useBrands()
  const units = useUnits()
  const taxes = useTaxes()
  const lists = usePriceLists()
  const { create, update } = useSaveProduct()
  const generate = useGenerateBarcode()
  const [step, setStep] = useState('datos')
  const [dir, setDir] = useState(1)
  const [visited, setVisited] = useState(() => new Set(['datos']))
  const [created, setCreated] = useState(null)
  const [quick, setQuick] = useState(null) // 'category' | 'brand'
  const [generating, setGenerating] = useState(null)
  // Una clave por intención de crear (se reutiliza en reintentos; CLAUDE.md §7.5)
  const [idemKey] = useState(() => crypto.randomUUID())
  // Un producto existente abre primero su ficha (modo ver); «Editar» pasa a las secciones editables
  const [viewing, setViewing] = useState(Boolean(uuid))
  const [confirm, setConfirm] = useState(null) // 'status' | 'delete'
  const canManage = can({ permission: 'products.manage' })
  const { remove } = useSaveProduct()
  const stockInfo = useProductStock(uuid, { enabled: Boolean(uuid) && viewing })

  const defaults = useMemo(() => ({ unitId: units.data?.find((u) => u.code === 'UND')?.uuid, taxId: taxes.data?.find((t) => t.isDefault)?.uuid }), [units.data, taxes.data])
  const loading = (editing && !product.data) || !units.data || !taxes.data || !lists.data || !categories.data || !brands.data
  const values = useMemo(() => (loading ? undefined : toForm(editing ? product.data : null, defaults)), [loading, editing, product.data, defaults])
  const form = useForm({ resolver: zodResolver(schema), values, resetOptions: { keepDirtyValues: true } })
  const { control, handleSubmit, setError, setValue, trigger, formState } = form
  const barcodes = useFieldArray({ control, name: 'barcodes' })
  const presentations = useFieldArray({ control, name: 'presentations' })
  const [name, categoryId, taxId, costUnitId, costAmount, tracksInventory, prices, stock] = useWatch({ control, name: ['name', 'categoryId', 'taxId', 'costUnitId', 'costAmount', 'tracksInventory', 'prices', 'stock'] })

  const unitById = useMemo(() => new Map((units.data ?? []).map((u) => [u.uuid, u])), [units.data])
  const packs = usePacks(control, unitById)
  const tax = taxes.data?.find((t) => t.uuid === taxId)
  const rate = tax?.kind === 'taxed' ? tax.rate : '0'
  const category = categories.data?.find((c) => c.uuid === categoryId)
  const costPack = packs.find((p) => p.key === costUnitId) ?? packs[0]
  const unitCost = costPack.factor ? num(costAmount) / costPack.factor : 0
  const activeLists = (lists.data ?? []).filter((l) => l.isActive || Object.keys(values?.prices ?? {}).some((k) => k.startsWith(l.uuid)))
  const general = activeLists.find((l) => l.isDefault)
  const mainPrice = general ? prices?.[priceKey(general.uuid, '')] : null
  const margin = estimateMargin(mainPrice, unitCost, rate)
  const stockSum = (branches ?? []).reduce((acc, b) => acc + stockTotal(stock?.[b.uuid], packs), 0)

  const options = {
    categories: (categories.data ?? []).filter((c) => c.isActive || c.uuid === values?.categoryId).map((c) => ({ value: c.uuid, label: c.fullName })),
    brands: [{ value: 'none', label: 'Sin marca' }, ...(brands.data ?? []).filter((b) => b.isActive || b.uuid === values?.brandId).map((b) => ({ value: b.uuid, label: b.name }))],
    units: (units.data ?? []).filter((u) => u.isActive).map((u) => ({ value: u.uuid, label: `${u.name} (${u.code})` })),
    unitsRaw: units.data ?? [],
    taxes: (taxes.data ?? []).filter((t) => t.isActive).map((t) => ({ value: t.uuid, label: t.name, description: t.kind === 'taxed' ? `Tarifa ${Number(t.rate)} %` : t.kind === 'exempt' ? 'Exento' : 'Excluido' })),
  }

  const flow = editing ? ['datos', 'empaque', 'precios', 'codigos', 'existencias', 'imagen', ...(canSuppliers ? ['proveedores'] : [])] : CREATE_FLOW
  const index = flow.indexOf(step)
  const last = index === flow.length - 1
  const meta = STEPS[step]

  const errorIn = (key) => (STEPS[key].fields ?? []).some((fld) => formState.errors[fld])
  const go = async (to) => {
    const target = flow.indexOf(to)
    if (target === index) return
    // Al crear, para avanzar el paso actual debe estar bien
    if (!editing && target > index && !(await trigger(STEPS[step].fields))) return
    setDir(target > index ? 1 : -1)
    setStep(to)
    setVisited((v) => new Set(v).add(to))
  }

  const addGenerated = async (unitKey) => {
    setGenerating(unitKey)
    try {
      const { barcode } = await generate.mutateAsync()
      barcodes.append({ barcode, unitId: unitKey, isPrimary: barcodes.fields.length === 0, isInternal: true })
    } catch (err) {
      setError('barcodes', { message: toApiError(err).message })
    } finally {
      setGenerating(null)
    }
  }

  const jumpToError = (field) => {
    const key = Object.keys(STEPS).find((k) => (STEPS[k].fields ?? []).includes(field))
    if (key && flow.includes(key)) {
      setDir(flow.indexOf(key) > index ? 1 : -1)
      setStep(key)
    }
  }

  const onSubmit = async (v) => {
    const base = unitById.get(v.baseUnitId)
    const initialStock = []
    if (!editing && v.tracksInventory && canStock) {
      for (const b of branches ?? []) {
        const qty = stockTotal(v.stock?.[b.uuid], packs)
        if (qty <= 0) continue
        if (!base?.allowsDecimals && !Number.isInteger(+qty.toFixed(3))) {
          setError(`stock.${b.uuid}`, { message: `${base?.name ?? 'La unidad'} no admite decimales.` })
          jumpToError('stock')
          return
        }
        initialStock.push({ branchId: b.uuid, quantity: String(+qty.toFixed(3)) })
      }
    }
    const pack = packs.find((p) => p.key === v.costUnitId) ?? packs[0]
    const body = {
      name: v.name,
      sku: v.sku || '',
      description: v.description || null,
      categoryId: v.categoryId,
      brandId: v.brandId === 'none' ? null : v.brandId,
      baseUnitId: v.baseUnitId,
      taxId: v.taxId,
      cost: String(+(num(v.costAmount) / (pack.factor || 1)).toFixed(6)),
      tracksInventory: v.tracksInventory,
      status: v.active ? 'active' : 'inactive',
      presentations: v.presentations,
      barcodes: v.barcodes.map((b) => ({ barcode: b.barcode, unitId: b.unitId === 'base' ? null : b.unitId, isPrimary: b.isPrimary, isInternal: b.isInternal })),
    }
    if (canPrice) {
      body.prices = Object.entries(v.prices)
        .filter(([, price]) => price !== '' && price !== undefined)
        .map(([key, price]) => {
          const [priceListId, unit] = key.split('__')
          return { priceListId, unitId: unit === 'base' ? null : unit, price }
        })
        .filter((x) => !x.unitId || v.presentations.some((p) => p.unitId === x.unitId))
    }
    try {
      if (editing) {
        await update.mutateAsync({ uuid, version: product.data.version, ...body })
        // Guardado: vuelve a la ficha con los datos nuevos
        setDir(-1)
        setViewing(true)
      } else {
        const p = await create.mutateAsync(initialStock.length ? { ...body, initialStock, idempotencyKey: idemKey } : body)
        setCreated(p)
      }
    } catch (err) {
      const e = toApiError(err)
      applyServerErrors(err, (field, msg) => {
        setError(field, msg)
        jumpToError(field)
      })
      if (e.code === 'BARCODE_INVALID') {
        setError('barcodes', { message: e.message })
        jumpToError('barcodes')
      }
      if (['STOCK_INSUFFICIENT', 'QUANTITY_NOT_INTEGER', 'INITIAL_LOAD_EXISTS'].includes(e.code)) jumpToError('stock')
    }
  }
  const submit = handleSubmit(onSubmit, (errs) => jumpToError(Object.keys(errs)[0]))
  const pending = create.isPending || update.isPending

  const product0 = editing ? product.data : created
  const body = (() => {
    switch (step) {
      case 'datos':
        return <DatosStep form={form} editing={editing} options={options} canCreate={can({ permission: 'products.manage' })} onCreateCategory={() => setQuick('category')} onCreateBrand={() => setQuick('brand')} />
      case 'empaque':
        return <EmpaqueStep form={form} presentations={presentations} options={options} unitById={unitById} editing={editing} />
      case 'precios':
        return <PreciosStep form={form} lists={activeLists} unitCost={unitCost} rate={rate} taxName={tax?.name ?? 'impuesto'} canPrice={canPrice} unitById={unitById} />
      case 'codigos':
        return <CodigosStep form={form} barcodes={barcodes} unitById={unitById} onGenerate={addGenerated} generating={generating} />
      case 'existencias':
        return editing ? <StockPanel uuid={uuid} packs={packs} canStock={canStock} cost={product.data?.cost} /> : <ExistenciasStep form={form} branches={branches ?? []} unitById={unitById} unitCost={unitCost} tracksInventory={tracksInventory} canStock={canStock} />
      case 'imagen':
        return <ImagePanel product={product0} />
      case 'proveedores':
        return <LinksPanel by="product" uuid={uuid} canManage={canManageSuppliers} />
      default:
        return null
    }
  })()

  const title = editing ? product.data?.name ?? 'Producto' : 'Nuevo producto'
  const tone = margin ? marginTone(margin.pct) : 'info'
  const chips = [
    ...packs.map((p) => ({ key: p.key, label: p.factor > 1 ? `${p.name} × ${p.factor.toLocaleString('es-CO')}` : `Por ${p.name.toLowerCase()}` })),
    ...(!editing && stockSum > 0 ? [{ key: 'stock', accent: true, icon: <Warehouse size={12} />, label: `${stockSum.toLocaleString('es-CO', { maximumFractionDigits: 3 })} en existencia` }] : []),
  ]
  const preview = (
    <StudioPreview
      media={product0?.imageUrl ? <img src={product0.imageUrl} alt="" /> : <CategoryGlyph name={category?.icon} size={30} />}
      mediaStyle={product0?.imageUrl ? undefined : productPlaceholder(category?.name ?? name)}
      title={name}
      placeholder="Nombre del producto"
      subtitle={category?.fullName ?? 'Sin categoría'}
      highlight={{ label: 'Precio de venta', value: mainPrice ? formatMoney(mainPrice) : '$ —', badge: margin ? `Margen ${margin.pct.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %` : null, tone }}
      chips={chips}
    />
  )
  const steps = created ? [] : flow.map((k) => ({ key: k, label: STEPS[k].label, hint: STEPS[k].hint, icon: STEPS[k].icon }))
  const doneSet = new Set(flow.filter((k, i) => visited.has(k) && i < index))
  const errorSet = new Set(flow.filter(errorIn))

  const footer = created ? null : editing ? (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => { form.reset(toForm(product.data, defaults)); setDir(-1); setViewing(true) }} disabled={pending}>
        Volver a la ficha
      </Button>
      <StudioSpacer />
      {['datos', 'empaque', 'precios', 'codigos'].includes(step) && (
        <Button onClick={submit} loading={pending} iconLeft={<Check />} disabled={loading}>
          Guardar cambios
        </Button>
      )}
    </>
  ) : (
    <>
      <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(flow[index - 1])} disabled={index === 0 || pending}>
        Atrás
      </Button>
      <StudioSpacer />
      {!last && index >= 2 && (
        <Button variant="secondary" onClick={submit} loading={pending} disabled={loading}>
          Crear ya
        </Button>
      )}
      {last ? (
        <Button onClick={submit} loading={pending} iconLeft={<PackagePlus />} disabled={loading}>
          Crear producto
        </Button>
      ) : (
        <Button onClick={() => go(flow[index + 1])} iconRight={<ArrowRight />} disabled={loading}>
          Siguiente
        </Button>
      )}
    </>
  )

  // ---------------------------------------------------------------- modo ver
  const p = product.data
  const blockedDelete = !p
    ? 'Cargando…'
    : p.status === 'active'
      ? 'Primero inhabilítalo: solo se eliminan productos inactivos.'
      : p.tracksInventory && !stockInfo.data
        ? 'Revisando existencias…'
        : stockInfo.data?.hasHistory
        ? 'Tiene movimientos de inventario: se conserva inactivo para no perder su historial.'
        : null
  const toggleStatus = async () => {
    try {
      await update.mutateAsync({ uuid, version: p.version, status: p.status === 'active' ? 'inactive' : 'active' })
      setConfirm(null)
    } catch {
      setConfirm(null)
    }
  }
  const doDelete = async () => {
    try {
      await remove.mutateAsync({ uuid })
      setConfirm(null)
      onOpenChange(false)
    } catch {
      setConfirm(null)
    }
  }
  const startEdit = () => {
    form.reset(toForm(p, defaults))
    setDir(1)
    setStep('datos')
    setViewing(false)
  }

  if (editing && viewing) {
    return (
      <>
        <StudioDialog
          open={open}
          onOpenChange={onOpenChange}
          kicker="Ficha del producto"
          kickerIcon={<Eye size={16} />}
          preview={preview}
          step="ver"
          direction={dir}
          eyebrow={p ? `SKU ${p.sku}` : null}
          title={p?.name ?? 'Producto'}
          description={p?.category.fullName}
          asideNote="Los cambios de precio y existencias quedan en la auditoría."
          loading={!p}
          footer={
            canManage ? (
              <>
                <Tooltip content={blockedDelete ?? 'Eliminar definitivamente'}>
                  <span>
                    <Button variant="ghost" className={s.dangerBtn} iconLeft={<Trash2 />} disabled={Boolean(blockedDelete)} onClick={() => setConfirm('delete')}>
                      Eliminar
                    </Button>
                  </span>
                </Tooltip>
                <Button variant="secondary" iconLeft={p?.status === 'active' ? <EyeOff /> : <RotateCcw />} disabled={!p} onClick={() => setConfirm('status')}>
                  {p?.status === 'active' ? 'Inhabilitar' : 'Activar'}
                </Button>
                <HistoryButton entityType="product" entityId={p?.uuid} label={p?.name} onBeforeNavigate={() => onOpenChange(false)} />
                <StudioSpacer />
                <Button iconLeft={<Pencil />} onClick={startEdit} disabled={!p || loading}>
                  Editar
                </Button>
              </>
            ) : (
              <>
                <HistoryButton entityType="product" entityId={p?.uuid} label={p?.name} onBeforeNavigate={() => onOpenChange(false)} />
                <StudioSpacer />
                <Button variant="secondary" onClick={() => onOpenChange(false)}>
                  Cerrar
                </Button>
              </>
            )
          }
        >
          {p && <ProductView product={p} canSuppliers={canSuppliers} />}
        </StudioDialog>
        <ConfirmDialog
          open={confirm === 'status'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={p?.status === 'active' ? `¿Inhabilitar «${p?.name}»?` : `¿Activar «${p?.name}»?`}
          description={p?.status === 'active' ? 'No se podrá vender ni aparecerá en el punto de venta. Su historial y existencias se conservan; puedes activarlo cuando quieras.' : 'Volverá a aparecer en el catálogo y en el punto de venta.'}
          confirmLabel={p?.status === 'active' ? 'Inhabilitar' : 'Activar'}
          tone={p?.status === 'active' ? 'danger' : 'primary'}
          loading={update.isPending}
          onConfirm={toggleStatus}
        />
        <ConfirmDialog
          open={confirm === 'delete'}
          onOpenChange={(o) => !o && setConfirm(null)}
          title={`¿Eliminar «${p?.name}»?`}
          description="Se borra definitivamente junto con sus códigos, precios y enlaces con proveedores. Esta acción no se puede deshacer."
          confirmLabel="Eliminar definitivamente"
          tone="danger"
          loading={remove.isPending}
          onConfirm={doDelete}
        />
      </>
    )
  }

  return (
    <>
      <StudioDialog
        open={open}
        onOpenChange={onOpenChange}
        kicker={editing ? 'Editar producto' : 'Nuevo producto'}
        kickerIcon={<PackagePlus size={16} />}
        preview={preview}
        steps={steps}
        step={created ? 'done' : step}
        onStepChange={go}
        wizard={!editing}
        done={doneSet}
        errors={errorSet}
        direction={dir}
        eyebrow={created ? null : editing ? meta.label : undefined}
        title={created ? 'Producto creado' : editing ? title : meta.title}
        description={created ? null : meta.text}
        asideNote="Los cambios de precio y existencias quedan en la auditoría."
        loading={loading}
        footer={footer}
      >
        {created ? (
          <Done product={created} canSuppliers={canSuppliers} canManageSuppliers={canManageSuppliers} onClose={() => onOpenChange(false)} onAnother={() => onCreateAnother?.()} />
        ) : (
          <>
            {editing && product.data?.variants?.length > 0 && step === 'datos' && (
              <Notice icon={<Info size={16} />}>
                Variante de «{product.data.variantGroup?.name}»: {product.data.variants.map((x) => Object.values(x.variantValues ?? {}).join(' / ')).join(' · ')}
              </Notice>
            )}
            {body}
          </>
        )}
      </StudioDialog>

      <CategoryModal
        state={quick === 'category' ? { parentId: null } : null}
        categories={categories.data ?? []}
        onClose={() => setQuick(null)}
        onCreated={(c) => setValue('categoryId', c.uuid, { shouldValidate: true, shouldDirty: true })}
      />
      <QuickBrandModal open={quick === 'brand'} onClose={() => setQuick(null)} onCreated={(b) => setValue('brandId', b.uuid, { shouldDirty: true })} />
    </>
  )
}
