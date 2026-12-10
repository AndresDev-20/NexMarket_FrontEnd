import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Link2, Plus, Search, Star, Trash2, Truck, X } from 'lucide-react'
import { Badge, Button, EmptyState, Input, MoneyInput, Skeleton, Tooltip } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { searchProducts, searchSuppliers, useProductSuppliers, useSaveLink } from '../api/suppliers.api'
import { termsLabel } from '../labels'
import styles from './LinksPanel.module.css'

/** Buscador con resultados en vivo (productos o proveedores) para crear un enlace. */
function Finder({ by, onPick, excluded }) {
  const [q, setQ] = useState('')
  const [results, setResults] = useState([])
  const [loading, setLoading] = useState(false)
  const seq = useRef(0)

  useEffect(() => {
    const term = q.trim()
    if (term.length < 2) return undefined
    const id = ++seq.current
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const list = by === 'supplier' ? await searchProducts(term) : await searchSuppliers(term)
        if (id === seq.current) setResults(list)
      } catch {
        if (id === seq.current) setResults([])
      } finally {
        if (id === seq.current) setLoading(false)
      }
    }, 220)
    return () => clearTimeout(timer)
  }, [q, by])

  const visible = q.trim().length < 2 ? [] : results.filter((r) => !excluded.has(r.uuid))
  return (
    <div className={styles.finder}>
      <Input
        aria-label={by === 'supplier' ? 'Buscar producto para enlazar' : 'Buscar proveedor para enlazar'}
        iconLeft={<Search size={16} />}
        placeholder={by === 'supplier' ? 'Busca un producto por nombre, SKU o código…' : 'Busca un proveedor por nombre o NIT…'}
        value={q}
        onChange={(e) => setQ(e.target.value)}
      />
      <AnimatePresence>
        {(visible.length > 0 || loading) && (
          <motion.ul className={styles.results} initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -4 }} transition={{ duration: 0.15 }}>
            {loading && visible.length === 0 && <li className={styles.results__loading}>Buscando…</li>}
            {visible.map((r) => (
              <li key={r.uuid}>
                <button
                  type="button"
                  className={styles.result}
                  onClick={() => {
                    onPick(r)
                    setQ('')
                    setResults([])
                  }}
                >
                  <Plus size={15} />
                  <span>
                    <strong>{by === 'supplier' ? r.name : r.displayName}</strong>
                    <small>{by === 'supplier' ? `${r.sku}${r.price ? ` · ${formatMoney(r.price)}` : ''}` : `${r.idFormatted ?? 'Sin documento'} · ${termsLabel(r)}`}</small>
                  </span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </div>
  )
}

/** Fila editable de un enlace: código del proveedor, último costo, principal y quitar. */
function LinkRow({ link, by, canManage, onSave, onRemove, index }) {
  const [sku, setSku] = useState(link.supplierSku ?? '')
  const [cost, setCost] = useState(link.lastCost ? String(Number(link.lastCost)) : '')
  const dirty = sku !== (link.supplierSku ?? '') || cost !== (link.lastCost ? String(Number(link.lastCost)) : '')
  const title = by === 'supplier' ? link.product.name : link.supplier.displayName
  const sub = by === 'supplier' ? `${link.product.sku}${link.product.price ? ` · venta ${formatMoney(link.product.price)}` : ''}` : termsLabel(link.supplier)
  return (
    <motion.li
      layout
      className={cn(styles.row, link.isPrimary && styles['row--primary'])}
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0, transition: { delay: Math.min(index, 10) * 0.03, ease: EASE } }}
      exit={{ opacity: 0, x: 20, transition: { duration: 0.15 } }}
    >
      <Tooltip content={link.isPrimary ? 'Proveedor principal de este producto' : 'Marcar como proveedor principal'}>
        <button type="button" className={cn(styles.star, link.isPrimary && styles['star--on'])} aria-label="Proveedor principal" aria-pressed={link.isPrimary} disabled={!canManage || link.isPrimary} onClick={() => onSave(link, { isPrimary: true })}>
          <Star size={15} />
        </button>
      </Tooltip>
      <span className={styles.row__text}>
        <strong>{title}</strong>
        <small>{sub}</small>
      </span>
      <Input aria-label={`Código del proveedor para ${title}`} className={styles.row__sku} placeholder="Código del proveedor" value={sku} onChange={(e) => setSku(e.target.value)} disabled={!canManage} />
      <MoneyInput aria-label={`Último costo de ${title}`} className={styles.row__cost} value={cost} onValueChange={setCost} decimals={2} placeholder="Último costo" disabled={!canManage} />
      {canManage && (
        <span className={styles.row__actions}>
          <AnimatePresence>
            {dirty && (
              <motion.span initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.6, opacity: 0 }}>
                <Button size="sm" onClick={() => onSave(link, { supplierSku: sku || null, lastCost: cost || null })}>
                  Guardar
                </Button>
              </motion.span>
            )}
          </AnimatePresence>
          <Button variant="ghost" size="sm" iconOnly aria-label={`Quitar ${title}`} onClick={() => onRemove(link)}>
            <Trash2 />
          </Button>
        </span>
      )}
    </motion.li>
  )
}

/**
 * Productos de un proveedor (by = 'supplier') o proveedores de un producto (by = 'product').
 * @param {{ by: 'supplier'|'product', uuid: string, canManage: boolean }} props
 */
export function LinksPanel({ by, uuid, canManage }) {
  const query = useProductSuppliers(by, uuid)
  const { upsert, remove } = useSaveLink()
  const [error, setError] = useState(null)
  const links = query.data ?? []
  const excluded = new Set(links.map((l) => (by === 'supplier' ? l.product.uuid : l.supplier.uuid)))

  const save = async (link, changes) => {
    setError(null)
    try {
      await upsert.mutateAsync({ supplierId: link.supplier.uuid, productId: link.product.uuid, ...changes })
    } catch (err) {
      setError(toApiError(err).message)
    }
  }
  const add = async (picked) => {
    setError(null)
    try {
      await upsert.mutateAsync(by === 'supplier' ? { supplierId: uuid, productId: picked.uuid } : { supplierId: picked.uuid, productId: uuid })
    } catch (err) {
      setError(toApiError(err).message)
    }
  }

  return (
    <div className={styles.panel}>
      <div className={styles.head}>
        <div>
          <h4>
            <Link2 size={16} /> {by === 'supplier' ? 'Productos que suministra' : 'Proveedores de este producto'}
            <Badge size="sm" tone="primary">
              {links.length}
            </Badge>
          </h4>
          <p>{by === 'supplier' ? 'Con el código que el proveedor usa para cada producto y el último costo que te dio.' : 'La estrella marca el proveedor principal: el que Compras sugerirá primero.'}</p>
        </div>
      </div>
      {canManage && <Finder by={by} onPick={add} excluded={excluded} />}
      {error && (
        <p className={styles.error} role="alert">
          {error}
          <button type="button" onClick={() => setError(null)} aria-label="Cerrar">
            <X size={13} />
          </button>
        </p>
      )}
      {query.isLoading ? (
        <div className={styles.loading}>
          <Skeleton height={56} radius={12} />
          <Skeleton height={56} radius={12} />
        </div>
      ) : links.length === 0 ? (
        <EmptyState compact icon={<Truck />} title={by === 'supplier' ? 'Aún no tiene productos enlazados' : 'Sin proveedores enlazados'} description={canManage ? 'Búscalos arriba y agrégalos con un clic.' : 'Pide a un encargado que los enlace.'} />
      ) : (
        <ul className={styles.list}>
          <AnimatePresence initial={false}>
            {links.map((l, i) => (
              <LinkRow key={l.uuid} link={l} by={by} index={i} canManage={canManage} onSave={save} onRemove={(x) => remove.mutate({ uuid: x.uuid })} />
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  )
}
