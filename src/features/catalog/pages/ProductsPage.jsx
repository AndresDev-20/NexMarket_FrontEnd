import { useDeferredValue, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Barcode, ChevronLeft, ChevronRight, FileDown, FileUp, Layers, LayoutGrid, List, Package, PackagePlus, Search, Warehouse, X } from 'lucide-react'
import { Badge, Button, Combobox, DataTable, EmptyState, ErrorState, Skeleton, Tooltip, toast } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney, formatNumber } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { prefs } from '../../../lib/session'
import { useElementWidth } from '../../../lib/useElementWidth'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useCategories, useProducts } from '../api/catalog.api'
import { downloadCatalog } from '../api/bulk.api'
import { ImportStudio } from '../components/ImportStudio'
import { ProductStudio } from '../components/ProductStudio'
import { VariantsStudio } from '../components/VariantsStudio'
import { marginTone, productPlaceholder } from '../visuals'
import { CategoryGlyph } from '../components/CategoryGlyph'
import styles from './catalog.module.css'

const PAGE_SIZE = 24
const STATUS = [
  { value: 'active', label: 'Activos' },
  { value: 'inactive', label: 'Inactivos' },
  { value: 'all', label: 'Todos' },
]

function Margin({ pct }) {
  const tone = marginTone(pct)
  if (tone === 'none') return <span className={cn(styles.margin, styles['margin--none'])}>Sin precio</span>
  return (
    <Tooltip content="Margen sobre el precio sin IVA">
      <span className={cn(styles.margin, styles[`margin--${tone}`])}>{Number(pct).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %</span>
    </Tooltip>
  )
}

function Thumb({ product, category, size }) {
  if (product.imageUrl) return <img src={product.imageUrl} alt="" loading="lazy" className={styles.thumb__img} />
  return (
    <span
      className={styles.thumb__ph}
      style={category?.color ? { background: `linear-gradient(135deg, ${category.color}14, ${category.color}38)`, color: category.color } : productPlaceholder(category?.name ?? product.category.name)}
    >
      <CategoryGlyph name={category?.icon} size={size} />
    </span>
  )
}

/** Existencias en las sucursales del usuario: agotado, cantidad o nada (servicios). */
function Stock({ product }) {
  if (!product.tracksInventory || product.stock === null) return null
  const qty = Number(product.stock)
  return (
    <span className={cn(styles.stock, qty <= 0 && styles['stock--out'])}>
      <Warehouse size={12} />
      {qty <= 0 ? 'Agotado' : `${qty.toLocaleString('es-CO', { maximumFractionDigits: 3 })} ${product.unit.toLowerCase()}`}
    </span>
  )
}

function ProductCard({ product, category, onOpen, index }) {
  const off = product.status !== 'active'
  return (
    <motion.button
      type="button"
      layout
      className={cn(styles.card, off && styles['card--off'])}
      onClick={() => onOpen(product.uuid)}
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.32, ease: EASE, delay: Math.min(index, 11) * 0.03 } }}
      exit={{ opacity: 0, scale: 0.96, transition: { duration: 0.15 } }}
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.985 }}
      aria-label={`${product.name}, ${product.sku}`}
    >
      <span className={styles.card__media}>
        <Thumb product={product} category={category} size={34} />
        <span className={styles.card__badges}>
          {off && <Badge size="sm">Inactivo</Badge>}
          {product.variantValues && (
            <Badge size="sm" tone="info">
              {Object.values(product.variantValues).join(' / ')}
            </Badge>
          )}
          {!product.tracksInventory && (
            <Badge size="sm" tone="neutral">
              Servicio
            </Badge>
          )}
        </span>
      </span>
      <span className={styles.card__body}>
        <span className={styles.card__cat} style={category?.color ? { color: category.color } : undefined}>
          {product.category.name}
          {product.brand && <span className={styles.card__brand}> · {product.brand}</span>}
        </span>
        <strong className={styles.card__name}>{product.name}</strong>
        <span className={styles.card__codes}>
          <code>{product.sku}</code>
          {product.barcode && (
            <span>
              <Barcode size={12} /> {product.barcode}
            </span>
          )}
        </span>
      </span>
      <span className={styles.card__foot}>
        <span className={styles.card__price}>
          <strong className="nx-num">{product.price ? formatMoney(product.price) : '—'}</strong>
          <small>por {product.unit.toLowerCase()}</small>
        </span>
        <span className={styles.card__end}>
          <Stock product={product} />
          <Margin pct={product.marginPct} />
        </span>
      </span>
    </motion.button>
  )
}

export function ProductsPage() {
  const { can } = useAuth()
  const canManage = can({ permission: 'products.manage' })
  const canImport = can({ permission: 'products.import' })
  const canExport = can({ permission: 'reports.export' })
  const [importer, setImporter] = useState({ open: false, n: 0 })
  const [exporting, setExporting] = useState(false)
  const categories = useCategories()
  const [q, setQ] = useState('')
  const search = useDeferredValue(q.trim())
  const [categoryId, setCategoryId] = useState('all')
  const [status, setStatus] = useState('active')
  const [page, setPage] = useState(1)
  const [view, setView] = useState(() => prefs.get('products.view', 'cards'))
  const [drawer, setDrawer] = useState({ open: false, uuid: null, n: 0 })
  const [variantsOpen, setVariantsOpen] = useState(false)
  const [boxRef, width] = useElementWidth()

  const params = { page, pageSize: PAGE_SIZE, status, ...(search && { q: search }), ...(categoryId !== 'all' && { categoryId }) }
  const query = useProducts(params)
  const products = query.data?.data
  const total = query.data?.meta.total ?? 0
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const narrow = width !== null && width < 720
  const showCards = narrow || view === 'cards'

  const catById = useMemo(() => new Map((categories.data ?? []).map((c) => [c.uuid, c])), [categories.data])
  const catOptions = [{ value: 'all', label: 'Todas las categorías' }, ...(categories.data ?? []).filter((c) => c.isActive).map((c) => ({ value: c.uuid, label: c.fullName, description: `${c.productCount} productos` }))]
  const open = (uuid) => setDrawer((d) => ({ open: true, uuid, n: d.n + 1 }))
  const exportExcel = async () => {
    setExporting(true)
    try {
      await downloadCatalog({ status, q: search, categoryId })
      toast.success('Catálogo descargado en Excel')
    } catch (err) {
      toast.error(toApiError(err).message)
    } finally {
      setExporting(false)
    }
  }
  const resetPage = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  const columns = useMemo(
    () => [
      {
        id: 'product',
        accessorFn: (p) => p.name,
        header: 'Producto',
        cell: ({ row }) => (
          <span className={styles.rowProduct}>
            <span className={styles.rowThumb}>
              <Thumb product={row.original} category={catById.get(row.original.category.uuid)} size={18} />
            </span>
            <span>
              <strong>{row.original.name}</strong>
              <small>
                <code>{row.original.sku}</code> · {row.original.category.name}
              </small>
            </span>
          </span>
        ),
      },
      { id: 'barcode', accessorFn: (p) => p.barcode ?? '', header: 'Código', cell: ({ getValue }) => <span className="nx-num">{getValue() || '—'}</span> },
      { id: 'price', accessorFn: (p) => Number(p.price ?? 0), header: 'Precio', meta: { align: 'right', numeric: true }, cell: ({ row }) => (row.original.price ? formatMoney(row.original.price) : '—') },
      { id: 'stock', accessorFn: (p) => Number(p.stock ?? -1), header: 'Existencias', meta: { align: 'right' }, cell: ({ row }) => <Stock product={row.original} /> },
      { id: 'margin', accessorFn: (p) => Number(p.marginPct ?? -999), header: 'Margen', meta: { align: 'right' }, cell: ({ row }) => <Margin pct={row.original.marginPct} /> },
      { id: 'status', accessorFn: (p) => p.status, header: 'Estado', cell: ({ getValue }) => (getValue() === 'active' ? <Badge size="sm" tone="success" dot>Activo</Badge> : <Badge size="sm">Inactivo</Badge>) },
    ],
    [catById],
  )

  const viewToggle = !narrow && (
    <div className={styles.segmented} role="radiogroup" aria-label="Vista">
      {[
        { value: 'cards', label: 'Tarjetas', icon: LayoutGrid },
        { value: 'table', label: 'Tabla', icon: List },
      ].map((v) => (
        <button
          key={v.value}
          type="button"
          role="radio"
          aria-checked={view === v.value}
          aria-label={`Vista de ${v.label.toLowerCase()}`}
          className={cn(styles.segmented__item, styles['segmented__item--icon'], view === v.value && styles['segmented__item--active'])}
          onClick={() => {
            setView(v.value)
            prefs.set('products.view', v.value)
          }}
        >
          {view === v.value && <motion.span layoutId="products-view" className={styles.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
          <v.icon size={15} />
        </button>
      ))}
    </div>
  )

  return (
    <SettingsSection
      title="Productos"
      description={total ? `${formatNumber(total)} ${total === 1 ? 'producto' : 'productos'}${status === 'all' ? ' en total' : ` ${status === 'active' ? 'activo' : 'inactivo'}${total === 1 ? '' : 's'}`}.` : 'Tu catálogo de productos.'}
      action={
        (canManage || canImport || canExport) && (
          <div className={styles.actions}>
            {canExport && (
              <Tooltip content="Descarga en Excel los productos del filtro actual">
                <Button variant="ghost" iconLeft={<FileDown />} loading={exporting} onClick={exportExcel}>
                  Exportar
                </Button>
              </Tooltip>
            )}
            {canImport && (
              <Button variant="secondary" iconLeft={<FileUp />} onClick={() => setImporter((x) => ({ open: true, n: x.n + 1 }))}>
                Importar
              </Button>
            )}
            {canManage && (
              <Button variant="secondary" iconLeft={<Layers />} onClick={() => setVariantsOpen(true)}>
                Con variantes
              </Button>
            )}
            {canManage && (
              <Button iconLeft={<PackagePlus />} onClick={() => open(null)}>
                Nuevo producto
              </Button>
            )}
          </div>
        )
      }
    >
      <div ref={boxRef} className={styles.panel}>
        <div className={styles.toolbar}>
          <label className={styles.search}>
            <Search size={17} />
            <input type="search" value={q} onChange={(e) => resetPage(setQ)(e.target.value)} placeholder="Buscar por nombre, SKU o código de barras…" aria-label="Buscar productos" />
            {q && (
              <button type="button" className={styles.search__clear} onClick={() => resetPage(setQ)('')} aria-label="Limpiar búsqueda">
                <X size={14} />
              </button>
            )}
          </label>
          <Combobox className={styles.catFilter} options={catOptions} value={categoryId} onValueChange={resetPage(setCategoryId)} searchPlaceholder="Buscar categoría…" placeholder="Todas las categorías" />
          <div className={styles.toolbar__right}>
            <div className={styles.segmented} role="radiogroup" aria-label="Estado">
              {STATUS.map((s) => (
                <button
                  key={s.value}
                  type="button"
                  role="radio"
                  aria-checked={status === s.value}
                  className={cn(styles.segmented__item, status === s.value && styles['segmented__item--active'])}
                  onClick={() => resetPage(setStatus)(s.value)}
                >
                  {status === s.value && <motion.span layoutId="products-status" className={styles.segmented__bg} transition={{ type: 'spring', stiffness: 500, damping: 38 }} />}
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
            {viewToggle}
          </div>
        </div>

        {query.isError ? (
          <ErrorState message={toApiError(query.error).message} onRetry={() => query.refetch()} />
        ) : !products ? (
          <div className={styles.grid} aria-busy="true">
            {Array.from({ length: 8 }, (_, i) => (
              <Skeleton key={i} height={300} radius={18} />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState
            icon={<Package />}
            title={search || categoryId !== 'all' ? 'Ningún producto coincide' : 'Aún no hay productos'}
            description={search || categoryId !== 'all' ? 'Prueba con otra palabra, el código de barras o quita el filtro de categoría.' : 'Crea tu primer producto: nombre, categoría, código de barras y precio.'}
            action={
              canManage &&
              !search && (
                <Button iconLeft={<PackagePlus />} onClick={() => open(null)}>
                  Nuevo producto
                </Button>
              )
            }
          />
        ) : showCards ? (
          <motion.div className={cn(styles.grid, query.isPlaceholderData && styles['grid--loading'])} role="list" aria-label="Productos" layout>
            <AnimatePresence mode="popLayout">
              {products.map((p, i) => (
                <div key={p.uuid} role="listitem" className={styles.grid__item}>
                  <ProductCard product={p} category={catById.get(p.category.uuid)} onOpen={open} index={i} />
                </div>
              ))}
            </AnimatePresence>
          </motion.div>
        ) : (
          <DataTable columns={columns} data={products} getRowId={(p) => p.uuid} searchable={false} pageSize={PAGE_SIZE} aria-label="Productos" onRowClick={(p) => open(p.uuid)} />
        )}

        {pages > 1 && (
          <nav className={styles.pager} aria-label="Paginación">
            <span className="nx-num">
              {(page - 1) * PAGE_SIZE + 1}–{Math.min(page * PAGE_SIZE, total)} de {formatNumber(total)}
            </span>
            <div>
              <Button variant="secondary" size="sm" iconLeft={<ChevronLeft />} disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                Anterior
              </Button>
              <Button variant="secondary" size="sm" iconRight={<ChevronRight />} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>
                Siguiente
              </Button>
            </div>
          </nav>
        )}
      </div>
      <ProductStudio key={drawer.n} open={drawer.open} uuid={drawer.uuid} onOpenChange={(o) => setDrawer((d) => ({ ...d, open: o }))} onCreateAnother={() => open(null)} />
      <VariantsStudio open={variantsOpen} onOpenChange={setVariantsOpen} />
      {canImport && <ImportStudio key={`import-${importer.n}`} open={importer.open} onOpenChange={(o) => setImporter((x) => ({ ...x, open: o }))} />}
    </SettingsSection>
  )
}
