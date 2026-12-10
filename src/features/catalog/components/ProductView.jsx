// Ficha del producto en modo «ver»: presentación bonita antes de editar (pedido del usuario, 29/11/2026).
import { motion } from 'motion/react'
import { Barcode, Boxes, Building2, CircleDollarSign, PackageCheck, Percent, Star, Truck, Warehouse } from 'lucide-react'
import { Badge, Skeleton, StudioFacts, StudioSection, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useProductSuppliers } from '../../suppliers/api/suppliers.api'
import { termsLabel } from '../../suppliers/labels'
import { useProductStock } from '../api/catalog.api'
import { marginTone } from '../visuals'
import { breakdown, num, plural, qtyFmt } from './productForm'
import s from './ProductView.module.css'

const money = (v) => formatMoney(v, { decimals: num(v) % 1 ? 2 : 0 })
const pct = (v) => `${Number(v).toLocaleString('es-CO', { maximumFractionDigits: 1 })} %`

export function ProductView({ product, canSuppliers }) {
  const stock = useProductStock(product.uuid, { enabled: product.tracksInventory })
  const links = useProductSuppliers('product', product.uuid, { enabled: canSuppliers })
  const base = product.baseUnit
  const packs = [
    { key: 'base', unitId: null, name: base.name, factor: 1 },
    ...product.presentations.map((p) => ({ key: p.unit.uuid, unitId: p.unit.uuid, name: p.unit.name, factor: num(p.factor) })),
  ]
  const tone = product.marginPct === null ? undefined : { good: 'good', ok: 'good', low: 'low', loss: 'loss' }[marginTone(product.marginPct)]

  const tiles = [
    { key: 'price', icon: <CircleDollarSign size={16} />, label: `Precio por ${base.name.toLowerCase()}`, value: product.price ? money(product.price) : 'Sin precio' },
    { key: 'cost', icon: <PackageCheck size={16} />, label: 'Costo por unidad', value: num(product.cost) > 0 ? money(product.cost) : '—', hint: 'Sin IVA' },
    { key: 'margin', icon: <Percent size={16} />, label: 'Margen', value: product.marginPct !== null ? pct(product.marginPct) : '—', tone },
    ...(product.tracksInventory
      ? [{ key: 'stock', icon: <Warehouse size={16} />, label: 'Existencias', value: stock.data ? `${qtyFmt(stock.data.total)}` : '…', hint: stock.data ? breakdown(stock.data.total, packs) ?? plural(base.name) : null, tone: stock.data && num(stock.data.total) <= 0 ? 'loss' : undefined }]
      : []),
  ]

  return (
    <div className={s.view}>
      <div className={s.badges}>
        <Badge tone={product.status === 'active' ? 'success' : 'neutral'} dot>
          {product.status === 'active' ? 'Activo' : 'Inactivo'}
        </Badge>
        {!product.tracksInventory && <Badge tone="neutral">Servicio</Badge>}
        {product.variantValues && <Badge tone="info">{Object.values(product.variantValues).join(' / ')}</Badge>}
        <Badge tone="primary">{product.tax.name}</Badge>
      </div>

      <StudioTiles items={tiles} />

      <StudioSection icon={<Boxes size={18} />} title="Presentaciones y precios" text="Con IVA incluido. Cada presentación tiene su precio y su código.">
        <div className={s.packs}>
          {packs.map((p, i) => {
            const prices = product.prices.filter((x) => (x.unitId ?? null) === p.unitId)
            const codes = product.barcodes.filter((b) => (b.unitId ?? null) === p.unitId)
            return (
              <motion.article key={p.key} className={s.pack} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: 0.05 * i, ease: EASE } }}>
                <header>
                  <span className={s.pack__icon}>{p.factor > 1 ? <Boxes size={16} /> : <PackageCheck size={16} />}</span>
                  <div>
                    <strong>{p.factor > 1 ? `${p.name} × ${qtyFmt(p.factor)}` : `1 ${p.name.toLowerCase()}`}</strong>
                    <small className="nx-num">Costo {num(product.cost) > 0 ? money(num(product.cost) * p.factor) : '—'}</small>
                  </div>
                </header>
                {prices.length === 0 ? (
                  <p className={s.muted}>Sin precio</p>
                ) : (
                  prices.map((x) => (
                    <div key={x.uuid} className={s.priceRow}>
                      <span>{x.priceList.name}</span>
                      <strong className="nx-num">{money(x.price)}</strong>
                      <span className={cn(s.margin, s[`margin--${marginTone(x.marginPct)}`])}>{pct(x.marginPct)}</span>
                      {p.factor > 1 && <small className="nx-num">≈ {money(num(x.price) / p.factor)} c/u</small>}
                    </div>
                  ))
                )}
                {codes.length > 0 && (
                  <div className={s.codes}>
                    {codes.map((c) => (
                      <code key={c.uuid}>
                        <Barcode size={12} /> {c.barcode}
                      </code>
                    ))}
                  </div>
                )}
              </motion.article>
            )
          })}
        </div>
      </StudioSection>

      {product.tracksInventory && (
        <StudioSection icon={<Warehouse size={18} />} title="Existencias por sucursal">
          {!stock.data ? (
            <Skeleton height={60} radius={12} />
          ) : (
            <ul className={s.branches}>
              {stock.data.branches.map((b) => {
                const q = num(b.quantity)
                const max = Math.max(...stock.data.branches.map((x) => num(x.quantity)), 1)
                return (
                  <li key={b.branch.uuid}>
                    <span className={s.branch__name}>
                      <Building2 size={14} /> {b.branch.name}
                    </span>
                    <span className={s.bar} aria-hidden="true">
                      <motion.span className={cn(s.bar__fill, q <= 0 && s['bar__fill--out'])} initial={{ scaleX: 0 }} animate={{ scaleX: q > 0 ? q / max : 1 }} transition={{ duration: 0.6, ease: EASE }} />
                    </span>
                    <strong className={cn('nx-num', q <= 0 && s.out)}>{q <= 0 ? 'Agotado' : `${qtyFmt(q)} ${q === 1 ? base.name.toLowerCase() : plural(base.name)}`}</strong>
                  </li>
                )
              })}
            </ul>
          )}
        </StudioSection>
      )}

      {canSuppliers && (
        <StudioSection icon={<Truck size={18} />} title="Proveedores">
          {!links.data ? (
            <Skeleton height={44} radius={12} />
          ) : links.data.length === 0 ? (
            <p className={s.muted}>Aún no tiene proveedores enlazados.</p>
          ) : (
            <ul className={s.suppliers}>
              {links.data.map((l) => (
                <li key={l.uuid}>
                  {l.isPrimary && <Star size={14} className={s.star} />}
                  <strong>{l.supplier.displayName}</strong>
                  <small>{termsLabel(l.supplier)}</small>
                  {l.lastCost && <span className="nx-num">Último costo {money(l.lastCost)}</span>}
                </li>
              ))}
            </ul>
          )}
        </StudioSection>
      )}

      <StudioFacts
        items={[
          { label: 'SKU', value: <code>{product.sku}</code> },
          { label: 'Categoría', value: product.category.fullName },
          { label: 'Marca', value: product.brand?.name ?? 'Sin marca' },
          { label: 'Unidad mínima', value: `${base.name} (${base.code})` },
          { label: 'Descripción', value: product.description, wide: true },
        ]}
      />
    </div>
  )
}
