// Pasos de la ficha de producto (ProductStudio). Cada paso recibe el formulario y los catálogos ya cargados.
import { useId, useRef, useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { AnimatePresence, motion } from 'motion/react'
import { Barcode, Boxes, Building2, Calculator, ImagePlus, Lock, PackageCheck, Plus, ScanBarcode, Sparkles, Star, Tag, Trash2, Upload, Wand2, Warehouse, X } from 'lucide-react'
import { Badge, Button, Combobox, Input, Modal, MoneyInput, Select, Skeleton, StudioSection, Switch, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { applyServerErrors } from '../../../lib/mutations'
import { Notice } from '../../settings/components/SettingsSection'
import { keys, useInitialLoad, useProductImage, useProductStock, useSaveSimple } from '../api/catalog.api'
import { estimateMargin, marginTone, productPlaceholder } from '../visuals'
import { breakdown, num, plural, priceKey, qtyFmt, stockTotal, usePacks } from './productForm'
import f from './ProductForm.module.css'
import s from './ProductStudio.module.css'

function MarginPill({ margin }) {
  if (!margin) return <span className={cn(f.margin, f['margin--none'])}>Sin precio</span>
  const tone = marginTone(margin.pct)
  return (
    <motion.span key={tone} className={cn(f.margin, f[`margin--${tone}`])} initial={{ scale: 0.9, opacity: 0.6 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: 'spring', stiffness: 500, damping: 26 }}>
      {margin.pct.toLocaleString('es-CO', { maximumFractionDigits: 1 })} %
    </motion.span>
  )
}

const Block = StudioSection

// ---------------------------------------------------------------------------
// Crear marca al vuelo
// ---------------------------------------------------------------------------
export function QuickBrandModal({ open, onClose, onCreated }) {
  const formId = useId()
  const { create } = useSaveSimple('/brands', keys.brands, 'Marca')
  const { register, handleSubmit, setError, reset, formState: { errors } } = useForm({ defaultValues: { name: '' } })
  const close = () => {
    reset({ name: '' })
    onClose()
  }
  const onSubmit = async (v) => {
    if (!v.name.trim()) return setError('name', { message: 'Escribe el nombre de la marca.' })
    try {
      onCreated(await create.mutateAsync({ name: v.name.trim() }))
      close()
    } catch (err) {
      applyServerErrors(err, setError)
    }
    return undefined
  }
  return (
    <Modal
      open={open}
      onOpenChange={(o) => !o && close()}
      size="sm"
      title="Nueva marca"
      description="Queda creada y seleccionada en el producto."
      icon={<Tag size={20} />}
      footer={
        <>
          <Button variant="secondary" onClick={close}>
            Cancelar
          </Button>
          <Button type="submit" form={formId} loading={create.isPending} iconLeft={<Plus />}>
            Crear marca
          </Button>
        </>
      }
    >
      <form id={formId} onSubmit={(e) => {
        e.stopPropagation()
        handleSubmit(onSubmit)(e)
      }} noValidate>
        <Input label="Nombre" required autoFocus placeholder="Kingston, Faber-Castell…" error={errors.name?.message} {...register('name')} />
      </form>
    </Modal>
  )
}

/** Botón pequeño junto a la etiqueta del campo para crear sin salir del producto. */
function CreateLink({ onClick, children }) {
  return (
    <motion.button type="button" className={s.createLink} onClick={onClick} whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }}>
      <Plus size={13} strokeWidth={2.6} />
      {children}
    </motion.button>
  )
}

// ---------------------------------------------------------------------------
// Paso 1 · Datos
// ---------------------------------------------------------------------------
export function DatosStep({ form, editing, options, canCreate, onCreateCategory, onCreateBrand }) {
  const { register, control, formState: { errors } } = form
  return (
    <div className={s.step}>
      <div className={f.grid2}>
        <Input label="Nombre del producto" required autoFocus={!editing} placeholder="Helicóptero de juguete UH-1" error={errors.name?.message} {...register('name')} />
        <Input label="SKU" placeholder="Automático" hint={editing ? 'Código interno del producto.' : 'Déjalo vacío y se genera solo (P-000124).'} error={errors.sku?.message} {...register('sku')} />
      </div>
      <Controller
        name="categoryId"
        control={control}
        render={({ field }) => (
          <Combobox
            label="Categoría"
            required
            options={options.categories}
            value={field.value}
            onValueChange={field.onChange}
            placeholder="Busca la categoría o subcategoría"
            searchPlaceholder="Buscar categoría…"
            error={errors.categoryId?.message}
            action={canCreate && <CreateLink onClick={onCreateCategory}>Nueva categoría</CreateLink>}
          />
        )}
      />
      <div className={f.grid2}>
        <Controller
          name="brandId"
          control={control}
          render={({ field }) => <Combobox label="Marca" options={options.brands} value={field.value} onValueChange={field.onChange} searchPlaceholder="Buscar marca…" action={canCreate && <CreateLink onClick={onCreateBrand}>Nueva marca</CreateLink>} />}
        />
        <Controller name="taxId" control={control} render={({ field }) => <Select label="Impuesto" required options={options.taxes} value={field.value} onValueChange={field.onChange} error={errors.taxId?.message} />} />
      </div>
      <Input label="Descripción" placeholder="Opcional: material, edad recomendada, características…" {...register('description')} />
      <div className={f.switches}>
        <Controller
          name="tracksInventory"
          control={control}
          render={({ field }) => <Switch label="Controla inventario" description="Apágalo para servicios (no tienen existencias)." checked={field.value} onCheckedChange={field.onChange} />}
        />
        {editing && <Controller name="active" control={control} render={({ field }) => <Switch label="Producto activo" description="Un producto inactivo no se vende ni aparece en el POS." checked={field.value} onCheckedChange={field.onChange} />} />}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Paso 2 · Empaque y costo
// ---------------------------------------------------------------------------
const PACK_IDEAS = [
  { code: 'CAJ', factor: '12' },
  { code: 'DOC', factor: '12' },
  { code: 'PAQ', factor: '6' },
  { code: 'CAJ', factor: '50' },
]

export function EmpaqueStep({ form, presentations, options, unitById, editing }) {
  const { register, control, setValue, formState: { errors } } = form
  const packs = usePacks(control, unitById)
  const [baseUnitId, costUnitId, costAmount, presList] = useWatch({ control, name: ['baseUnitId', 'costUnitId', 'costAmount', 'presentations'] })
  const base = unitById.get(baseUnitId)
  const costPack = packs.find((p) => p.key === costUnitId) ?? packs[0]
  const unitCost = costPack.factor ? num(costAmount) / costPack.factor : 0
  const usedUnits = new Set([baseUnitId, ...(presList ?? []).map((p) => p.unitId)])
  const ideas = PACK_IDEAS.map((i) => ({ ...i, unit: options.unitsRaw.find((u) => u.code === i.code && u.isActive) })).filter((i) => i.unit && !usedUnits.has(i.unit.uuid))

  return (
    <div className={s.step}>
      <Block icon={<PackageCheck size={18} />} title="Unidad mínima de venta" text="La unidad más pequeña que vendes. Por ejemplo, 1 lapicero: así lo cuenta el inventario.">
        <Controller name="baseUnitId" control={control} render={({ field }) => <Select aria-label="Unidad mínima de venta" options={options.units} value={field.value} onValueChange={field.onChange} error={errors.baseUnitId?.message} />} />
      </Block>

      <Block
        icon={<Boxes size={18} />}
        title="Presentaciones"
        text={`Cómo más lo compras o vendes: una caja con 50 ${plural(base?.name ?? 'unidad')}, una docena… Cada una tendrá su precio y su código.`}
        actions={
          <Button variant="subtle" size="sm" iconLeft={<Plus />} onClick={() => presentations.append({ unitId: '', factor: '' })}>
            Agregar
          </Button>
        }
      >
        <AnimatePresence initial={false}>
          {presentations.fields.map((field, i) => (
            <motion.div key={field.id} layout className={s.pack} initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 24, transition: { duration: 0.15 } }} transition={{ duration: 0.22, ease: EASE }}>
              <span className={s.pack__icon}>
                <Boxes size={16} />
              </span>
              <Controller
                name={`presentations.${i}.unitId`}
                control={control}
                render={({ field: u }) => <Select aria-label="Presentación" className={s.pack__unit} options={options.units.filter((o) => o.value !== baseUnitId)} value={u.value} onValueChange={u.onChange} placeholder="Caja, paquete…" error={errors.presentations?.[i]?.unitId?.message} />}
              />
              <span className={s.pack__word}>trae</span>
              <Input aria-label="Unidades que contiene" className={s.pack__factor} inputClassName="nx-num" inputMode="decimal" placeholder="50" error={errors.presentations?.[i]?.factor?.message} {...register(`presentations.${i}.factor`)} />
              <span className={s.pack__word}>{plural(base?.name ?? 'unidad')}</span>
              <Button variant="ghost" size="sm" iconOnly aria-label="Quitar presentación" onClick={() => presentations.remove(i)}>
                <X />
              </Button>
            </motion.div>
          ))}
        </AnimatePresence>
        {presentations.fields.length === 0 && (
          <div className={s.ideas}>
            <span>Ideas rápidas:</span>
            {ideas.slice(0, 4).map((i) => (
              <motion.button key={`${i.code}${i.factor}`} type="button" className={s.idea} whileHover={{ y: -2 }} whileTap={{ scale: 0.95 }} onClick={() => presentations.append({ unitId: i.unit.uuid, factor: i.factor })}>
                <Plus size={13} /> {i.unit.name} × {i.factor}
              </motion.button>
            ))}
          </div>
        )}
      </Block>

      <Block
        icon={<Calculator size={18} />}
        title="Costo"
        text={
          packs.length > 1
            ? 'Lo que te cuesta con el proveedor, sin IVA. Escribe el valor que conozcas (el de la caja o el de cada unidad) y el otro se calcula solo.'
            : editing
              ? 'Costo de referencia sin IVA. Cuando registres compras se actualizará solo.'
              : 'Lo que te cuesta con el proveedor, sin IVA.'
        }
      >
        {/* Un campo por presentación: escribir en cualquiera calcula los demás (se guarda el que escribiste) */}
        <div className={s.costGrid}>
          {[...packs].sort((a, b) => b.factor - a.factor).map((p) => {
            const typed = p.key === costPack.key
            const computed = unitCost > 0 ? String(+(unitCost * p.factor).toFixed(2)) : ''
            return (
              <div key={p.key} className={cn(s.costCell, typed && num(costAmount) > 0 && s['costCell--typed'])}>
                <MoneyInput
                  label={p.factor > 1 ? `Costo de la ${p.name.toLowerCase()} × ${qtyFmt(p.factor)}` : `Costo por ${p.name.toLowerCase()}`}
                  value={typed ? costAmount ?? '' : computed}
                  onValueChange={(v) => {
                    setValue('costUnitId', p.key, { shouldDirty: true })
                    setValue('costAmount', v ?? '', { shouldDirty: true, shouldValidate: true })
                  }}
                  decimals={2}
                  error={typed ? errors.costAmount?.message : undefined}
                />
              </div>
            )
          })}
        </div>
        <AnimatePresence>
          {packs.length > 1 && unitCost > 0 && (
            <motion.p className={s.costHint} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              <Sparkles size={15} />
              {packs
                .filter((p) => p.factor > 1)
                .map((p) => `${p.name} × ${qtyFmt(p.factor)} = ${formatMoney(unitCost * p.factor, { decimals: (unitCost * p.factor) % 1 ? 2 : 0 })}`)
                .join(' · ')}
              {' → '}cada {base?.name?.toLowerCase() ?? 'unidad'} te cuesta <strong className="nx-num">{formatMoney(unitCost, { decimals: unitCost % 1 ? 2 : 0 })}</strong>
            </motion.p>
          )}
        </AnimatePresence>
      </Block>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Paso 3 · Precios
// ---------------------------------------------------------------------------
export function PreciosStep({ form, lists, unitCost, rate, taxName, canPrice, unitById }) {
  const { control, setValue, getValues } = form
  const packs = usePacks(control, unitById)
  const [target, setTarget] = useState('30')
  const general = lists.find((l) => l.isDefault) ?? lists[0]

  // Precio sugerido para un margen sobre el precio sin IVA, redondeado a la centena hacia arriba
  const suggest = (factor) => {
    const m = num(target) / 100
    if (!(unitCost > 0) || m >= 1) return ''
    const price = ((unitCost * factor) / (1 - m)) * (1 + num(rate) / 100)
    return String(Math.ceil(price / 100) * 100)
  }
  const fill = () => {
    if (!general) return
    for (const p of packs) {
      const k = `prices.${priceKey(general.uuid, p.unitId)}`
      if (!getValues(k)) setValue(k, suggest(p.factor), { shouldDirty: true })
    }
  }

  return (
    <div className={s.step}>
      {!canPrice && <Notice icon={<Lock size={16} />}>Puedes ver los precios, pero cambiarlos requiere el permiso de precios.</Notice>}
      {canPrice && unitCost > 0 && (
        <div className={s.suggest}>
          <Sparkles size={16} />
          <span>¿Cuánto quieres ganar?</span>
          <Input aria-label="Margen deseado" className={s.suggest__input} inputClassName="nx-num" inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} trailing={<span className={s.suggest__pct}>%</span>} />
          <Button variant="secondary" size="sm" iconLeft={<Wand2 />} onClick={fill}>
            Llenar precios vacíos
          </Button>
        </div>
      )}
      <p className={s.muted}>Con IVA incluido. El margen se calcula sobre el precio sin impuesto ({taxName}).</p>
      <div className={s.priceCards}>
        {packs.map((p, idx) => (
          <motion.article key={p.key} className={s.priceCard} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.05, duration: 0.25, ease: EASE } }}>
            <header className={s.priceCard__head}>
              <span className={s.priceCard__icon}>{p.factor > 1 ? <Boxes size={17} /> : <PackageCheck size={17} />}</span>
              <div>
                <strong>{p.factor > 1 ? `${p.name} × ${qtyFmt(p.factor)}` : `1 ${p.name.toLowerCase()}`}</strong>
                <small className="nx-num">Costo {unitCost > 0 ? formatMoney(unitCost * p.factor, { decimals: (unitCost * p.factor) % 1 ? 2 : 0 }) : '—'}</small>
              </div>
            </header>
            {lists.map((l) => (
              <Controller
                key={l.uuid}
                name={`prices.${priceKey(l.uuid, p.unitId)}`}
                control={control}
                render={({ field }) => {
                  const m = estimateMargin(field.value, unitCost * p.factor, rate)
                  const each = p.factor > 1 && num(field.value) > 0 ? num(field.value) / p.factor : null
                  return (
                    <div className={s.priceLine}>
                      <span className={s.priceLine__list}>
                        {l.name}
                        {l.isDefault && lists.length > 1 && <Badge size="sm" tone="primary">Principal</Badge>}
                      </span>
                      <MoneyInput aria-label={`Precio ${l.name} ${p.name}`} value={field.value ?? ''} onValueChange={field.onChange} disabled={!canPrice} />
                      <span className={s.priceLine__margin}>
                        <MarginPill margin={m} />
                        {m && <small className={cn('nx-num', m.profit < 0 && s.loss)}>{m.profit < 0 ? 'Pierdes ' : 'Ganas '}{formatMoney(Math.abs(m.profit))}</small>}
                        {each !== null && <small className="nx-num">≈ {formatMoney(each, { decimals: each % 1 ? 2 : 0 })} c/u</small>}
                      </span>
                    </div>
                  )
                }}
              />
            ))}
          </motion.article>
        ))}
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Paso 4 · Códigos de barras (agrupados por presentación)
// ---------------------------------------------------------------------------
export function CodigosStep({ form, barcodes, unitById, onGenerate, generating }) {
  const { register, control, setValue, getValues, formState: { errors } } = form
  const packs = usePacks(control, unitById)
  const rows = useWatch({ control, name: 'barcodes' }) ?? []
  return (
    <div className={s.step}>
      {errors.barcodes?.message && (
        <p className={f.blockError} role="alert">
          {errors.barcodes.message}
        </p>
      )}
      {packs.map((p) => {
        const unitKey = p.unitId || 'base'
        const mine = barcodes.fields.map((fld, i) => ({ fld, i })).filter(({ i }) => (rows[i]?.unitId ?? 'base') === unitKey)
        return (
          <Block
            key={p.key}
            icon={<Barcode size={18} />}
            title={p.factor > 1 ? `${p.name} × ${qtyFmt(p.factor)}` : `1 ${p.name.toLowerCase()}`}
            text={p.factor > 1 ? `Al escanear este código se venden ${qtyFmt(p.factor)} ${plural(packs[0].name)} de una vez.` : 'El código del empaque individual. Escanéalo con el lector o escríbelo.'}
            actions={
              <>
                <Button variant="secondary" size="sm" iconLeft={<Wand2 />} loading={generating === unitKey} onClick={() => onGenerate(unitKey)}>
                  Generar
                </Button>
                <Button variant="subtle" size="sm" iconLeft={<ScanBarcode />} onClick={() => barcodes.append({ barcode: '', unitId: unitKey, isPrimary: barcodes.fields.length === 0, isInternal: false })}>
                  Agregar
                </Button>
              </>
            }
          >
            {mine.length === 0 ? (
              <p className={s.muted}>Sin código. Si el empaque no trae, genera uno interno listo para imprimir.</p>
            ) : (
              <ul className={f.codeList}>
                <AnimatePresence initial={false}>
                  {mine.map(({ fld, i }) => (
                    <motion.li key={fld.id} layout className={f.codeRow} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}>
                      <Controller
                        name={`barcodes.${i}.isPrimary`}
                        control={control}
                        render={({ field }) => (
                          <Tooltip content={field.value ? 'Código principal' : 'Marcar como principal'}>
                            <button type="button" className={cn(f.star, field.value && f['star--on'])} aria-label="Código principal" aria-pressed={field.value} onClick={() => getValues('barcodes').forEach((_, j) => setValue(`barcodes.${j}.isPrimary`, j === i, { shouldDirty: true }))}>
                              <Star size={16} />
                            </button>
                          </Tooltip>
                        )}
                      />
                      <Input aria-label={`Código ${i + 1}`} className={f.codeInput} inputClassName="nx-num" iconLeft={<Barcode size={16} />} placeholder="Escanea o escribe" autoFocus={!fld.barcode && !fld.isInternal} readOnly={getValues(`barcodes.${i}.isInternal`)} error={errors.barcodes?.[i]?.barcode?.message} {...register(`barcodes.${i}.barcode`)} />
                      {fld.isInternal && (
                        <Badge size="sm" tone="info">
                          Interno
                        </Badge>
                      )}
                      <Button variant="ghost" size="sm" iconOnly aria-label={`Quitar código ${i + 1}`} onClick={() => barcodes.remove(i)}>
                        <X />
                      </Button>
                    </motion.li>
                  ))}
                </AnimatePresence>
              </ul>
            )}
          </Block>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Paso 5 · Existencias (al crear: carga inicial por sucursal)
// ---------------------------------------------------------------------------
function StockInputs({ control, register, name, packs, errors }) {
  const entry = useWatch({ control, name })
  const total = stockTotal(entry, packs)
  const ordered = [...packs].sort((a, b) => b.factor - a.factor)
  return (
    <div className={s.stockInputs}>
      {ordered.map((p, i) => (
        <div key={p.key} className={s.stockInputs__cell}>
          {i > 0 && <span className={s.stockInputs__plus}>+</span>}
          <Input aria-label={p.factor > 1 ? `${p.name} (× ${p.factor})` : p.name} label={p.factor > 1 ? `${plural(p.name).replace(/^./, (c) => c.toUpperCase())} × ${qtyFmt(p.factor)}` : `${plural(p.name).replace(/^./, (c) => c.toUpperCase())} sueltas`} inputClassName="nx-num" inputMode="decimal" placeholder="0" error={errors?.[p.key]?.message} {...register(`${name}.${p.key}`)} />
        </div>
      ))}
      <motion.span key={total} className={s.stockInputs__total} initial={{ scale: 0.9, opacity: 0.5 }} animate={{ scale: 1, opacity: 1 }}>
        <small>Total</small>
        <strong className="nx-num">{qtyFmt(total)}</strong>
        <small>{plural(packs[0].name)}</small>
      </motion.span>
    </div>
  )
}

export function ExistenciasStep({ form, branches, unitById, unitCost, tracksInventory, canStock }) {
  const { control, register, formState: { errors } } = form
  const packs = usePacks(control, unitById)
  const stock = useWatch({ control, name: 'stock' }) ?? {}
  if (!tracksInventory) return <Notice icon={<Warehouse size={16} />}>Este producto no controla inventario (servicio): no tiene existencias.</Notice>
  if (!canStock) return <Notice icon={<Lock size={16} />}>Registrar existencias requiere el permiso de ajustes de inventario. Puedes crear el producto y pedirle a un encargado que las cargue.</Notice>
  const grand = branches.reduce((acc, b) => acc + stockTotal(stock[b.uuid], packs), 0)
  return (
    <div className={s.step}>
      <p className={s.muted}>¿Cuántos tienes hoy? Cuenta como te quede más fácil: cajas completas y sueltos. Se guarda como <strong>carga inicial</strong> (documento AJ- con auditoría); después solo cambia con compras, ventas y ajustes.</p>
      {branches.map((b, idx) => (
        <motion.div key={b.uuid} className={s.branchCard} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: idx * 0.05 } }}>
          <header>
            <Building2 size={16} />
            <strong>{b.name}</strong>
            <small>{b.code}</small>
          </header>
          <StockInputs control={control} register={register} name={`stock.${b.uuid}`} packs={packs} errors={errors.stock?.[b.uuid]} />
        </motion.div>
      ))}
      {grand > 0 && (
        <motion.div className={s.stockSummary} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
          <Warehouse size={18} />
          <span>
            <strong className="nx-num">{qtyFmt(grand)}</strong> {plural(packs[0].name)} en total
            {unitCost > 0 && (
              <>
                {' '}· valorizadas en <strong className="nx-num">{formatMoney(grand * unitCost)}</strong>
              </>
            )}
          </span>
        </motion.div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Existencias de un producto ya creado (al editar)
// ---------------------------------------------------------------------------
export function StockPanel({ uuid, packs, canStock, cost }) {
  const stock = useProductStock(uuid)
  const load = useInitialLoad(uuid)
  const [openFor, setOpenFor] = useState(null)
  const [loadKey, setLoadKey] = useState(null)
  const { control, register, handleSubmit, reset } = useForm({ defaultValues: { qty: {} } })
  if (!stock.data) return <Skeleton height={140} radius={16} />
  if (!stock.data.tracksInventory) return <Notice icon={<Warehouse size={16} />}>Este producto no controla inventario (servicio).</Notice>

  const start = (branchUuid) => {
    setLoadKey(crypto.randomUUID())
    reset({ qty: {} })
    setOpenFor(branchUuid)
  }
  const save = handleSubmit(async (v) => {
    const quantity = stockTotal(v.qty, packs)
    if (!(quantity > 0)) return
    try {
      await load.mutateAsync({ idempotencyKey: loadKey, branchId: openFor, lines: [{ productId: uuid, quantity: String(+quantity.toFixed(3)) }] })
      setOpenFor(null)
    } catch {
      // el toast ya muestra el motivo
    }
  })

  return (
    <div className={s.step}>
      <div className={s.stockHero}>
        <Warehouse size={20} />
        <div>
          <small>Existencias en tus sucursales</small>
          <strong className="nx-num">{qtyFmt(stock.data.total)}</strong>
        </div>
        {breakdown(stock.data.total, packs) && <span className={s.stockHero__pack}>{breakdown(stock.data.total, packs)}</span>}
      </div>
      {stock.data.branches.map((b) => (
        <div key={b.branch.uuid} className={s.branchCard}>
          <header>
            <Building2 size={16} />
            <strong>{b.branch.name}</strong>
            <small>{b.branch.code}</small>
            <span className={cn(s.qtyChip, num(b.quantity) <= 0 && s['qtyChip--out'])}>{num(b.quantity) <= 0 ? 'Agotado' : `${qtyFmt(b.quantity)} ${num(b.quantity) === 1 ? packs[0].name.toLowerCase() : plural(packs[0].name)}`}</span>
          </header>
          {b.hasMovements ? (
            <p className={s.muted}>
              Costo promedio <strong className="nx-num">{formatMoney(b.avgCost, { decimals: num(b.avgCost) % 1 ? 2 : 0 })}</strong> · valor <strong className="nx-num">{formatMoney(b.value)}</strong>. Para corregirlas se usará un ajuste de inventario (llega con el módulo Inventario).
            </p>
          ) : canStock ? (
            openFor === b.branch.uuid ? (
              <form onSubmit={save} className={s.loadForm}>
                <StockInputs control={control} register={register} name="qty" packs={packs} />
                <p className={s.muted}>Al costo de referencia {formatMoney(cost)} por unidad.</p>
                <div className={s.loadForm__actions}>
                  <Button variant="secondary" size="sm" onClick={() => setOpenFor(null)}>
                    Cancelar
                  </Button>
                  <Button type="submit" size="sm" loading={load.isPending} iconLeft={<PackageCheck />}>
                    Registrar existencias
                  </Button>
                </div>
              </form>
            ) : (
              <Button variant="subtle" size="sm" iconLeft={<Plus />} onClick={() => start(b.branch.uuid)}>
                Registrar existencia inicial
              </Button>
            )
          ) : (
            <p className={s.muted}>Sin existencias registradas.</p>
          )}
        </div>
      ))}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Imagen (necesita el producto creado)
// ---------------------------------------------------------------------------
export function ImagePanel({ product }) {
  const inputRef = useRef(null)
  const [drag, setDrag] = useState(false)
  const { upload, remove } = useProductImage(product?.uuid)
  if (!product) {
    return (
      <div className={f.imageEmpty}>
        <ImagePlus size={28} />
        <p>Guarda el producto y luego agrega su foto desde aquí.</p>
      </div>
    )
  }
  const pick = (file) => file && upload.mutate(file)
  return (
    <div className={f.imageTab}>
      <motion.button
        type="button"
        className={cn(f.drop, drag && f['drop--over'])}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault()
          setDrag(true)
        }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault()
          setDrag(false)
          pick(e.dataTransfer.files?.[0])
        }}
        whileHover={{ scale: 1.01 }}
        aria-label="Elegir imagen del producto"
      >
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} className={f.drop__img} />
        ) : (
          <span className={f.drop__empty} style={productPlaceholder(product.category.name)}>
            <Upload size={26} />
          </span>
        )}
        <span className={f.drop__text}>
          <strong>{upload.isPending ? 'Subiendo…' : product.imageUrl ? 'Cambiar imagen' : 'Arrastra una foto o haz clic'}</strong>
          <small>JPG, PNG o WEBP · máximo 2 MB</small>
        </span>
      </motion.button>
      <input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
      {product.imageUrl && (
        <Button variant="ghost" size="sm" iconLeft={<Trash2 />} loading={remove.isPending} onClick={() => remove.mutate()}>
          Quitar imagen
        </Button>
      )}
    </div>
  )
}

