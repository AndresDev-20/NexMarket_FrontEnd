import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { AlertTriangle, ArrowRight, CheckCircle2, Eye, Percent, RefreshCcw, Sparkles, TrendingDown, TrendingUp } from 'lucide-react'
import { Badge, Button, Card, Combobox, ConfirmDialog, DataTable, EmptyState, Input, MoneyInput, Select, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney, formatNumber } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Notice, SettingsSection } from '../../settings/components/SettingsSection'
import { Segmented } from '../../inventory/components/InvUi'
import { useSuppliers } from '../../suppliers/api/suppliers.api'
import { useBrands, useCategories, usePriceLists } from '../api/catalog.api'
import { useBulkPrices } from '../api/bulk.api'
import { marginTone } from '../visuals'
import cat from './catalog.module.css'
import s from './bulk.module.css'

const ROUNDINGS = [
  { value: '1', label: 'Al peso' },
  { value: '50', label: '$ 50' },
  { value: '100', label: '$ 100' },
  { value: '1000', label: '$ 1.000' },
]
const pct = (v) => `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`

function Margin({ value }) {
  const tone = marginTone(value)
  return <span className={cn(cat.margin, cat[`margin--${tone}`])}>{tone === 'none' ? '—' : pct(value)}</span>
}

/** Frase con la regla tal como se va a aplicar. */
function ruleText({ mode, direction, value, rounding, list, scope }) {
  const n = Number(String(value).replace(',', '.'))
  if (!n) return 'Escribe cuánto quieres subir o bajar los precios.'
  const how = mode === 'percent' ? pct(n) : formatMoney(n)
  const round = rounding === '1' ? 'al peso' : `a ${ROUNDINGS.find((r) => r.value === rounding).label}`
  return `${direction === 'up' ? 'Subir' : 'Bajar'} ${how} el precio ${list ? `«${list}»` : ''} de ${scope}, redondeado ${round}.`
}

/**
 * Actualización masiva de precios (F18): filtro + regla → vista previa con márgenes → aplicar todo o nada con motivo.
 * Si se marcan filas en la vista previa, solo se aplica a esas.
 */
export function BulkPricesPage() {
  const { can } = useAuth()
  const canEdit = can({ permission: 'products.price_edit' })
  const lists = usePriceLists()
  const categories = useCategories()
  const brands = useBrands()
  const suppliers = useSuppliers({ page: 1, pageSize: 100, status: 'active' })
  const { preview, apply } = useBulkPrices()
  const [priceListId, setPriceListId] = useState('')
  const [categoryId, setCategoryId] = useState('all')
  const [brandId, setBrandId] = useState('all')
  const [supplierId, setSupplierId] = useState('all')
  const [mode, setMode] = useState('percent')
  const [direction, setDirection] = useState('up')
  const [value, setValue] = useState('')
  const [rounding, setRounding] = useState('100')
  const [result, setResult] = useState(null)
  const [selected, setSelected] = useState([])
  const [onlyBelow, setOnlyBelow] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [done, setDone] = useState(null)
  const [error, setError] = useState(null)

  const activeLists = (lists.data ?? []).filter((l) => l.isActive)
  const listId = priceListId || activeLists.find((l) => l.isDefault)?.uuid || ''
  const list = activeLists.find((l) => l.uuid === listId)
  const amount = Number(String(value).replace(',', '.')) || 0
  const body = {
    priceListId: listId,
    ...(categoryId !== 'all' && { categoryId }),
    ...(brandId !== 'all' && { brandId }),
    ...(supplierId !== 'all' && { supplierId }),
    rule: { mode, value: String(direction === 'down' ? -amount : amount), rounding: Number(rounding) },
  }
  const bodyKey = JSON.stringify(body)
  const stale = result && result.bodyKey !== bodyKey
  const scope = [
    categoryId !== 'all' && categories.data?.find((c) => c.uuid === categoryId)?.fullName,
    brandId !== 'all' && `marca ${brands.data?.find((b) => b.uuid === brandId)?.name}`,
    supplierId !== 'all' && `proveedor ${suppliers.data?.data.find((x) => x.uuid === supplierId)?.displayName}`,
  ]
    .filter(Boolean)
    .join(' · ')

  const run = async () => {
    setError(null)
    setDone(null)
    if (!listId) return setError('Elige la lista de precios.')
    if (!amount) return setError('Escribe cuánto quieres subir o bajar.')
    if (mode === 'percent' && direction === 'down' && amount > 90) return setError('Puedes bajar máximo 90 %.')
    try {
      const r = await preview.mutateAsync(body)
      setResult({ ...r, bodyKey, key: crypto.randomUUID() })
      setSelected([])
      setOnlyBelow(false)
    } catch (err) {
      setError(toApiError(err).message)
    }
    return undefined
  }

  const rows = useMemo(() => (result?.rows ?? []).filter((r) => r.changed && (!onlyBelow || r.belowCost)), [result, onlyBelow])
  const chosen = selected.length ? result.rows.filter((r) => selected.includes(r.uuid)) : rows
  const chosenBelow = chosen.filter((r) => r.belowCost).length
  const invalid = result?.totals.invalid ?? 0

  const doApply = async (reason) => {
    try {
      const r = await apply.mutateAsync({
        ...body,
        ...(selected.length && { productIds: selected }),
        reason,
        confirmBelowCost: chosenBelow > 0,
        idempotencyKey: result.key,
      })
      setConfirming(false)
      setDone(r)
      setResult(null)
      setSelected([])
    } catch {
      setConfirming(false)
    }
  }

  const columns = useMemo(
    () => [
      {
        id: 'product',
        accessorFn: (r) => r.name,
        header: 'Producto',
        cell: ({ row }) => (
          <span className={s.product}>
            <strong>{row.original.name}</strong>
            <small>
              <code>{row.original.sku}</code> · {row.original.category}
              {row.original.brand && ` · ${row.original.brand}`}
            </small>
          </span>
        ),
      },
      { id: 'cost', accessorFn: (r) => Number(r.cost), header: 'Costo', meta: { align: 'right', numeric: true }, cell: ({ row }) => formatMoney(row.original.cost) },
      { id: 'old', accessorFn: (r) => Number(r.oldPrice), header: 'Precio actual', meta: { align: 'right', numeric: true }, cell: ({ row }) => <span className={s.old}>{formatMoney(row.original.oldPrice)}</span> },
      {
        id: 'new',
        accessorFn: (r) => Number(r.newPrice),
        header: 'Precio nuevo',
        meta: { align: 'right', numeric: true },
        cell: ({ row }) => {
          const r = row.original
          const up = Number(r.newPrice) >= Number(r.oldPrice)
          return (
            <span className={cn(s.new, up ? s['new--up'] : s['new--down'])}>
              {up ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
              {formatMoney(r.newPrice)}
            </span>
          )
        },
      },
      {
        id: 'margin',
        accessorFn: (r) => Number(r.newMarginPct ?? -999),
        header: 'Margen',
        meta: { align: 'right' },
        cell: ({ row }) => (
          <span className={s.marginPair}>
            <Margin value={row.original.oldMarginPct} />
            <ArrowRight size={12} />
            <Margin value={row.original.newMarginPct} />
          </span>
        ),
      },
      {
        id: 'flag',
        accessorFn: (r) => (r.belowCost ? 1 : 0),
        header: '',
        enableSorting: false,
        cell: ({ row }) =>
          row.original.belowCost ? (
            <Badge size="sm" tone="danger">
              Bajo el costo
            </Badge>
          ) : null,
      },
    ],
    [],
  )

  const loadingCatalog = lists.isPending || categories.isPending

  return (
    <SettingsSection title="Precios masivos" description="Sube o baja muchos precios a la vez por categoría, marca o proveedor. Revisa los márgenes antes de aplicar: todo queda en la auditoría.">
      <div className={s.layout}>
        <Card className={s.builder}>
          <h3 className={s.title}>
            <Sparkles size={18} /> Qué precios cambiar
          </h3>
          {loadingCatalog ? (
            <Skeleton height={180} radius={14} />
          ) : (
            <>
              <div className={s.filters}>
                <Select label="Lista de precios" options={activeLists.map((l) => ({ value: l.uuid, label: l.name }))} value={listId} onValueChange={setPriceListId} />
                <Combobox
                  label="Categoría"
                  options={[{ value: 'all', label: 'Todas las categorías' }, ...(categories.data ?? []).filter((c) => c.isActive).map((c) => ({ value: c.uuid, label: c.fullName, description: `${c.productCount} productos` }))]}
                  value={categoryId}
                  onValueChange={setCategoryId}
                  searchPlaceholder="Buscar categoría…"
                />
                <Combobox label="Marca" options={[{ value: 'all', label: 'Todas las marcas' }, ...(brands.data ?? []).filter((b) => b.isActive).map((b) => ({ value: b.uuid, label: b.name }))]} value={brandId} onValueChange={setBrandId} searchPlaceholder="Buscar marca…" />
                <Combobox label="Proveedor" options={[{ value: 'all', label: 'Todos los proveedores' }, ...(suppliers.data?.data ?? []).map((x) => ({ value: x.uuid, label: x.displayName }))]} value={supplierId} onValueChange={setSupplierId} searchPlaceholder="Buscar proveedor…" />
              </div>
              <h3 className={s.title}>
                <Percent size={18} /> Regla
              </h3>
              <div className={s.rule}>
                <Segmented
                  label="Dirección"
                  layoutId="bulk-direction"
                  value={direction}
                  onChange={setDirection}
                  options={[
                    { value: 'up', label: 'Subir' },
                    { value: 'down', label: 'Bajar' },
                  ]}
                />
                <Segmented
                  label="Tipo"
                  layoutId="bulk-mode"
                  value={mode}
                  onChange={(m) => {
                    setMode(m)
                    setValue('')
                  }}
                  options={[
                    { value: 'percent', label: 'Porcentaje' },
                    { value: 'amount', label: 'Valor fijo' },
                  ]}
                />
                {mode === 'percent' ? (
                  <Input label="Cuánto" inputMode="decimal" placeholder="10" value={value} onChange={(e) => setValue(e.target.value.replace(/[^\d,.]/g, ''))} trailing={<span className={s.suffix}>%</span>} className={s.value} />
                ) : (
                  <MoneyInput label="Cuánto" value={value} onValueChange={setValue} placeholder="500" className={s.value} />
                )}
                <Segmented label="Redondeo" layoutId="bulk-rounding" value={rounding} onChange={setRounding} options={ROUNDINGS} />
              </div>
              <p className={s.sentence}>{ruleText({ mode, direction, value, rounding, list: list?.name, scope: scope || 'todos los productos activos' })}</p>
              {!canEdit && (
                <Notice icon={<AlertTriangle size={18} />} tone="warning">
                  Tu rol no puede cambiar precios: puedes ver la vista previa, pero aplicarla la hace alguien con permiso de precios.
                </Notice>
              )}
              {error && (
                <Notice icon={<AlertTriangle size={18} />} tone="danger">
                  {error}
                </Notice>
              )}
              <div className={s.builder__actions}>
                <Button iconLeft={stale ? <RefreshCcw /> : <Eye />} loading={preview.isPending} onClick={run}>
                  {stale ? 'Actualizar vista previa' : 'Ver vista previa'}
                </Button>
              </div>
            </>
          )}
        </Card>

        <AnimatePresence mode="wait">
          {done && (
            <motion.div key="done" initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: EASE }}>
              <Notice icon={<CheckCircle2 size={18} />} tone="success">
                <strong>
                  {formatNumber(done.changed)} precios actualizados en «{done.priceList.name}».
                </strong>{' '}
                {done.belowCost > 0 && `${formatNumber(done.belowCost)} quedaron por debajo del costo (confirmado). `}
                Lote de auditoría <code className={cat.code}>{done.batchId.slice(0, 8)}</code>.
              </Notice>
            </motion.div>
          )}
          {result && (
            <motion.section key={result.key} className={cn(s.results, stale && s['results--stale'])} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.32, ease: EASE }} aria-label="Vista previa">
              <div className={s.tiles}>
                {[
                  { key: 'c', label: 'Cambian de precio', value: result.totals.changed, tone: 'brand' },
                  { key: 'b', label: 'Quedan bajo el costo', value: result.totals.belowCost, tone: result.totals.belowCost ? 'danger' : 'muted' },
                  { key: 'i', label: 'Quedan en $ 0 o menos', value: invalid, tone: invalid ? 'danger' : 'muted' },
                  { key: 'w', label: 'Sin precio en esta lista', value: result.totals.withoutPrice, tone: 'muted', hint: 'No se tocan' },
                ].map((t, i) => (
                  <motion.div key={t.key} className={cn(s.tile, s[`tile--${t.tone}`])} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.05, duration: 0.28, ease: EASE } }}>
                    <small>{t.label}</small>
                    <strong className="nx-num">{formatNumber(t.value)}</strong>
                    {t.hint && <span>{t.hint}</span>}
                  </motion.div>
                ))}
              </div>
              {stale && (
                <Notice icon={<RefreshCcw size={18} />} tone="info">
                  Cambiaste el filtro o la regla: actualiza la vista previa antes de aplicar.
                </Notice>
              )}
              {invalid > 0 && (
                <Notice icon={<AlertTriangle size={18} />} tone="danger">
                  Con esta regla {formatNumber(invalid)} precios quedan en cero o negativos: ajusta la regla para poder aplicarla.
                </Notice>
              )}
              {result.totals.changed === 0 ? (
                <EmptyState icon={<Percent />} title="Ningún precio cambia" description="Revisa el filtro: puede que no haya productos con precio en esta lista, o que el redondeo deje los mismos valores." />
              ) : (
                <>
                  <div className={s.tableHead}>
                    <span className={s.muted}>{selected.length ? `${formatNumber(selected.length)} seleccionados: solo a ellos se aplica.` : 'Marca filas para aplicar solo a esas; si no marcas ninguna, se aplica a todas.'}</span>
                    {result.totals.belowCost > 0 && (
                      <Segmented
                        label="Mostrar"
                        layoutId="bulk-show"
                        value={onlyBelow ? 'below' : 'all'}
                        onChange={(v) => setOnlyBelow(v === 'below')}
                        options={[
                          { value: 'all', label: 'Todos' },
                          { value: 'below', label: 'Bajo el costo', count: result.totals.belowCost },
                        ]}
                      />
                    )}
                  </div>
                  <DataTable columns={columns} data={rows} getRowId={(r) => r.uuid} selectable={canEdit} onSelectionChange={setSelected} pageSize={25} searchPlaceholder="Buscar en la vista previa…" aria-label="Precios nuevos" />
                  {canEdit && (
                    <div className={s.applyBar}>
                      <span>
                        Se actualizan <strong className="nx-num">{formatNumber(chosen.length)}</strong> precios
                        {chosenBelow > 0 && (
                          <>
                            {' '}
                            · <strong className={s.danger}>{formatNumber(chosenBelow)} bajo el costo</strong>
                          </>
                        )}
                      </span>
                      <Button iconLeft={<CheckCircle2 />} disabled={stale || invalid > 0 || !chosen.length} onClick={() => setConfirming(true)}>
                        Aplicar precios
                      </Button>
                    </div>
                  )}
                </>
              )}
            </motion.section>
          )}
        </AnimatePresence>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        tone={chosenBelow ? 'danger' : 'primary'}
        title={`Actualizar ${formatNumber(chosen.length)} precios`}
        description={`${ruleText({ mode, direction, value, rounding, list: list?.name, scope: selected.length ? 'los productos seleccionados' : scope || 'todos los productos activos' })}${chosenBelow ? ` Atención: ${formatNumber(chosenBelow)} quedan por debajo del costo y venderías con pérdida.` : ''} Se aplica todo o nada y queda en la auditoría.`}
        confirmLabel={chosenBelow ? 'Aplicar, incluso bajo el costo' : 'Aplicar precios'}
        requireReason
        reasonLabel="Motivo del cambio"
        loading={apply.isPending}
        onConfirm={doApply}
      />
    </SettingsSection>
  )
}
