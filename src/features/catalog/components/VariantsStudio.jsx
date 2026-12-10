import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { ArrowLeft, ArrowRight, Grid3x3, Layers, Plus, Sparkles, Tag, X } from 'lucide-react'
import { Badge, Button, Combobox, Input, MoneyInput, StudioDialog, StudioPreview, StudioSection, StudioSpacer, Switch } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { useBrands, useCategories, useSaveProduct } from '../api/catalog.api'
import { CategoryModal } from '../pages/CategoriesPage'
import { productPlaceholder } from '../visuals'
import { CategoryGlyph } from './CategoryGlyph'
import { QuickBrandModal } from './ProductSteps'
import styles from './VariantsForm.module.css'
import s from './ProductStudio.module.css'

const MAX_COMBOS = 100
const STEPS = [
  { key: 'base', label: 'Producto base', hint: 'Nombre, categoría, precio', icon: Tag, title: 'El producto base', text: 'Lo que comparten todas las variantes: nombre, categoría, marca, costo y precio.' },
  { key: 'atributos', label: 'Atributos', hint: 'Talla, color…', icon: Layers, title: 'Atributos y valores', text: 'Escribe los valores separados por coma o con Enter: S, M, L · Rojo, Azul.' },
  { key: 'combinaciones', label: 'Combinaciones', hint: 'Revisa y ajusta precios', icon: Grid3x3, title: 'Combinaciones', text: 'Cada combinación queda como un producto con su SKU, código y precio.' },
]

/** Atributo (Talla, Color…) con sus valores como chips: Enter o coma agregan uno. */
function AttributeRow({ index, attr, onChange, onRemove }) {
  const [draft, setDraft] = useState('')
  const addValues = (text) => {
    const parts = text
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean)
    if (parts.length) onChange({ ...attr, values: [...new Set([...attr.values, ...parts])].slice(0, 30) })
  }
  const add = () => {
    addValues(draft)
    setDraft('')
  }
  // Al escribir una coma, lo anterior se vuelve chip y se sigue escribiendo el siguiente valor
  const typing = (text) => {
    if (!text.includes(',')) return setDraft(text)
    const pieces = text.split(',')
    addValues(pieces.slice(0, -1).join(','))
    setDraft(pieces.at(-1))
  }
  return (
    <motion.div layout className={styles.attr} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, height: 0 }}>
      <div className={styles.attr__head}>
        <Input aria-label={`Nombre del atributo ${index + 1}`} placeholder={index === 0 ? 'Talla' : 'Color'} value={attr.name} onChange={(e) => onChange({ ...attr, name: e.target.value })} />
        {onRemove && (
          <Button variant="ghost" size="sm" iconOnly aria-label="Quitar atributo" onClick={onRemove}>
            <X />
          </Button>
        )}
      </div>
      <div className={styles.chips}>
        <AnimatePresence initial={false}>
          {attr.values.map((v) => (
            <motion.span key={v} className={styles.chip} layout initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }} transition={{ type: 'spring', stiffness: 520, damping: 26 }}>
              {v}
              <button type="button" aria-label={`Quitar ${v}`} onClick={() => onChange({ ...attr, values: attr.values.filter((x) => x !== v) })}>
                <X size={12} />
              </button>
            </motion.span>
          ))}
        </AnimatePresence>
        <input
          className={styles.chipInput}
          aria-label={`Valores de ${attr.name || `atributo ${index + 1}`}`}
          placeholder={attr.values.length ? 'Agregar otro…' : index === 0 ? 'S, M, L, XL' : 'Rojo, Azul, Negro'}
          value={draft}
          onChange={(e) => typing(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              add()
            }
          }}
          onBlur={add}
        />
      </div>
    </motion.div>
  )
}


/** Producto con variantes (talla/color) en ventana central, por pasos. */
export function VariantsStudio({ open, onOpenChange }) {
  const { can } = useAuth()
  const categories = useCategories()
  const brands = useBrands()
  const { variants } = useSaveProduct()
  const [step, setStep] = useState('base')
  const [dir, setDir] = useState(1)
  const [quick, setQuick] = useState(null)
  const [name, setName] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [brandId, setBrandId] = useState('none')
  const [cost, setCost] = useState('')
  const [basePrice, setBasePrice] = useState('')
  const [generate, setGenerate] = useState(true)
  const [attrs, setAttrs] = useState([{ name: 'Talla', values: [] }])
  const [prices, setPrices] = useState({})
  const [error, setError] = useState(null)

  const combos = useMemo(() => {
    const valid = attrs.filter((a) => a.name.trim() && a.values.length)
    if (!valid.length) return []
    return valid.reduce((acc, a) => acc.flatMap((c) => a.values.map((v) => ({ ...c, [a.name.trim()]: v }))), [{}])
  }, [attrs])
  const keyOf = (c) => Object.values(c).join(' / ')
  const category = categories.data?.find((c) => c.uuid === categoryId)
  const index = STEPS.findIndex((x) => x.key === step)
  const meta = STEPS[index]

  const reset = () => {
    setStep('base')
    setName('')
    setCategoryId('')
    setBrandId('none')
    setCost('')
    setBasePrice('')
    setGenerate(true)
    setAttrs([{ name: 'Talla', values: [] }])
    setPrices({})
    setError(null)
  }
  const close = (o) => {
    if (!o) reset()
    onOpenChange(o)
  }

  const check = (key) => {
    if (key === 'base' && (!name.trim() || !categoryId)) return 'Escribe el nombre base y elige la categoría.'
    if (key === 'atributos' && !combos.length) return 'Agrega al menos un atributo con valores (por ejemplo Talla: S, M, L).'
    if (key === 'atributos' && combos.length > MAX_COMBOS) return `Máximo ${MAX_COMBOS} combinaciones por vez.`
    return null
  }
  const go = (to) => {
    const target = STEPS.findIndex((x) => x.key === to)
    if (target < 0 || target === index) return
    if (target > index) {
      for (let i = index; i < target; i += 1) {
        const msg = check(STEPS[i].key)
        if (msg) {
          setError(msg)
          return
        }
      }
    }
    setError(null)
    setDir(target > index ? 1 : -1)
    setStep(to)
  }

  const submit = async () => {
    const msg = check('base') || check('atributos')
    if (msg) return setError(msg)
    setError(null)
    try {
      await variants.mutateAsync({
        name: name.trim(),
        attributes: attrs.filter((a) => a.name.trim() && a.values.length).map((a) => a.name.trim()),
        base: { categoryId, ...(brandId !== 'none' && { brandId }), ...(cost && { cost }) },
        items: combos.map((c) => {
          const price = prices[keyOf(c)] ?? basePrice
          return { values: c, generateBarcode: generate, ...(price && { price }) }
        }),
      })
      close(false)
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }

  const canCreate = can({ permission: 'products.manage' })
  const content = {
    base: (
      <div className={s.step}>
        <Input label="Nombre base" required autoFocus placeholder="Camiseta básica" value={name} onChange={(e) => setName(e.target.value)} />
        <Combobox
          label="Categoría"
          required
          options={(categories.data ?? []).filter((c) => c.isActive).map((c) => ({ value: c.uuid, label: c.fullName }))}
          value={categoryId}
          onValueChange={setCategoryId}
          placeholder="Busca la categoría"
          action={canCreate && <CreateChip onClick={() => setQuick('category')}>Nueva categoría</CreateChip>}
        />
        <Combobox
          label="Marca"
          options={[{ value: 'none', label: 'Sin marca' }, ...(brands.data ?? []).filter((b) => b.isActive).map((b) => ({ value: b.uuid, label: b.name }))]}
          value={brandId}
          onValueChange={setBrandId}
          action={canCreate && <CreateChip onClick={() => setQuick('brand')}>Nueva marca</CreateChip>}
        />
        <div className={styles.grid2}>
          <MoneyInput label="Costo por unidad" value={cost} onValueChange={setCost} decimals={2} hint="Sin IVA." />
          <MoneyInput label="Precio para todas" value={basePrice} onValueChange={setBasePrice} hint="Puedes cambiarlo por variante." />
        </div>
      </div>
    ),
    atributos: (
      <div className={s.step}>
        <StudioSection
          icon={<Layers size={18} />}
          title="Atributos"
          text="Hasta 2 atributos, por ejemplo Talla y Color."
          actions={
            attrs.length < 2 && (
              <Button variant="subtle" size="sm" iconLeft={<Plus />} onClick={() => setAttrs((a) => [...a, { name: 'Color', values: [] }])}>
                Agregar atributo
              </Button>
            )
          }
        >
          <AnimatePresence initial={false}>
            {attrs.map((a, i) => (
              <AttributeRow key={i} index={i} attr={a} onChange={(next) => setAttrs((all) => all.map((x, j) => (j === i ? next : x)))} onRemove={attrs.length > 1 ? () => setAttrs((all) => all.filter((_, j) => j !== i)) : null} />
            ))}
          </AnimatePresence>
        </StudioSection>
      </div>
    ),
    combinaciones: (
      <div className={s.step}>
        <Switch label="Generar código de barras interno para cada variante" checked={generate} onCheckedChange={setGenerate} />
        {combos.length === 0 ? (
          <p className={styles.hint}>Escribe los valores de cada atributo y aquí verás todas las combinaciones.</p>
        ) : (
          <motion.ul className={styles.combos} layout>
            <AnimatePresence initial={false}>
              {combos.slice(0, MAX_COMBOS).map((c, i) => {
                const k = keyOf(c)
                return (
                  <motion.li key={k} layout className={styles.combo} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0, transition: { delay: Math.min(i, 12) * 0.02, ease: EASE } }} exit={{ opacity: 0, x: 8 }}>
                    <span className={styles.combo__name}>
                      <strong>{name || 'Producto'}</strong> {k}
                    </span>
                    <MoneyInput aria-label={`Precio ${k}`} value={prices[k] ?? basePrice} onValueChange={(v) => setPrices((p) => ({ ...p, [k]: v }))} placeholder={basePrice ? formatMoney(basePrice) : 'Precio'} />
                  </motion.li>
                )
              })}
            </AnimatePresence>
          </motion.ul>
        )}
      </div>
    ),
  }

  const chips = attrs
    .filter((a) => a.name.trim() && a.values.length)
    .map((a) => ({ key: a.name, label: `${a.name}: ${a.values.slice(0, 4).join(', ')}${a.values.length > 4 ? '…' : ''}` }))

  return (
    <>
      <StudioDialog
        open={open}
        onOpenChange={close}
        kicker="Producto con variantes"
        kickerIcon={<Layers size={16} />}
        preview={
          <StudioPreview
            media={<CategoryGlyph name={category?.icon} size={30} />}
            mediaStyle={productPlaceholder(category?.name ?? name)}
            title={name}
            placeholder="Camiseta básica"
            subtitle={category?.fullName ?? 'Sin categoría'}
            highlight={{ label: 'Se crearán', value: `${combos.length} ${combos.length === 1 ? 'variante' : 'variantes'}`, badge: basePrice ? `Desde ${formatMoney(basePrice)}` : null, tone: combos.length > MAX_COMBOS ? 'loss' : 'ok' }}
            chips={chips}
          />
        }
        steps={STEPS}
        step={step}
        onStepChange={go}
        wizard
        done={new Set(STEPS.slice(0, index).map((x) => x.key))}
        direction={dir}
        title={meta.title}
        description={meta.text}
        asideNote="Cada variante queda como un producto con su SKU y código propios."
        footer={
          <>
            <Button variant="ghost" iconLeft={<ArrowLeft />} onClick={() => go(STEPS[index - 1]?.key)} disabled={index === 0 || variants.isPending}>
              Atrás
            </Button>
            <StudioSpacer />
            {index < STEPS.length - 1 ? (
              <Button onClick={() => go(STEPS[index + 1].key)} iconRight={<ArrowRight />}>
                Siguiente
              </Button>
            ) : (
              <Button onClick={submit} loading={variants.isPending} iconLeft={<Sparkles />} disabled={!combos.length}>
                Crear {combos.length || ''} {combos.length === 1 ? 'variante' : 'variantes'}
              </Button>
            )}
          </>
        }
      >
        {content[step]}
        <AnimatePresence>
          {error && (
            <motion.p className={styles.error} role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {error}
            </motion.p>
          )}
        </AnimatePresence>
      </StudioDialog>
      <CategoryModal state={quick === 'category' ? { parentId: null } : null} categories={categories.data ?? []} onClose={() => setQuick(null)} onCreated={(c) => setCategoryId(c.uuid)} />
      <QuickBrandModal open={quick === 'brand'} onClose={() => setQuick(null)} onCreated={(b) => setBrandId(b.uuid)} />
    </>
  )
}

function CreateChip({ onClick, children }) {
  return (
    <motion.button type="button" className={s.createLink} onClick={onClick} whileHover={{ y: -1 }} whileTap={{ scale: 0.95 }}>
      <Plus size={13} strokeWidth={2.6} />
      {children}
    </motion.button>
  )
}
