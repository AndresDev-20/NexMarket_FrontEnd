import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion } from 'motion/react'
import { Building2, Check, Eye, History, SlidersHorizontal, Target, Warehouse } from 'lucide-react'
import { Button, Input, Skeleton, StudioDialog, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useProductStock } from '../../catalog/api/catalog.api'
import { useInventoryActions, useKardex } from '../api/inventory.api'
import { KardexTimeline, Segmented } from './InvUi'
import { STOCK_STATUS, num, qty } from '../labels'
import s from '../pages/inventory.module.css'

/** Mínimo y máximo de una sucursal (alertas de reabastecimiento). */
function LimitsForm({ productUuid, branch, current, onSaved }) {
  const { limits } = useInventoryActions()
  const [min, setMin] = useState(current.minQty === null ? '' : String(num(current.minQty)))
  const [max, setMax] = useState(current.maxQty === null ? '' : String(num(current.maxQty)))
  const [error, setError] = useState(null)
  const save = async () => {
    if (min !== '' && max !== '' && num(min) > num(max)) return setError('El mínimo no puede ser mayor que el máximo.')
    setError(null)
    try {
      await limits.mutateAsync({ branchId: branch.uuid, productId: productUuid, minQty: min === '' ? null : min, maxQty: max === '' ? null : max })
      onSaved?.()
    } catch {
      // el aviso lo muestra la mutación
    }
    return undefined
  }
  return (
    <div className={s.filters}>
      <Input label="Mínimo" inputMode="decimal" inputClassName="nx-num" placeholder="Sin mínimo" value={min} onChange={(e) => setMin(e.target.value)} error={error ?? undefined} />
      <Input label="Máximo" inputMode="decimal" inputClassName="nx-num" placeholder="Sin máximo" value={max} onChange={(e) => setMax(e.target.value)} />
      <div style={{ alignSelf: 'flex-end' }}>
        <Button variant="secondary" iconLeft={<Check />} loading={limits.isPending} onClick={save}>
          Guardar
        </Button>
      </div>
    </div>
  )
}

/** Ficha de existencias de un producto: por sucursal, mínimos/máximos y últimos movimientos. */
export function StockDialog({ row, branchId, onClose, onAdjust }) {
  const navigate = useNavigate()
  const { can, branches } = useAuth()
  const uuid = row?.product.uuid
  const stock = useProductStock(uuid)
  const kardex = useKardex({ productId: uuid, pageSize: 8 })
  const [limitsFor, setLimitsFor] = useState(branchId ?? branches[0]?.uuid)
  const st = row ? STOCK_STATUS[row.status] : null
  const unit = row?.product.unit ?? ''
  const branchRow = stock.data?.branches.find((b) => b.branch.uuid === limitsFor)

  return (
    <StudioDialog
      open={Boolean(row)}
      onOpenChange={(o) => !o && onClose()}
      kicker="Existencias del producto"
      kickerIcon={<Eye size={16} />}
      preview={
        row && (
          <StudioPreview
            media={<Warehouse size={30} />}
            mediaStyle={{ background: 'var(--nx-grad-brand)', color: '#fff' }}
            title={row.product.name}
            subtitle={`${row.product.sku}${row.category ? ` · ${row.category.name}` : ''}`}
            highlight={{ label: 'En tus sucursales', value: stock.data ? `${qty(stock.data.total)} ${unit.toLowerCase()}` : '…', badge: st?.label, tone: row.status === 'out' ? 'loss' : row.status === 'low' ? 'low' : 'good' }}
            chips={(stock.data?.branches ?? []).map((b) => ({ key: b.branch.uuid, icon: <Building2 size={12} />, label: `${b.branch.name}: ${qty(b.quantity)}`, accent: num(b.quantity) > 0 }))}
          />
        )
      }
      step="ver"
      eyebrow={row?.product.sku}
      title={row?.product.name ?? ''}
      description="Existencias por sucursal, mínimo y máximo, y los últimos movimientos."
      asideNote="Las existencias solo cambian con movimientos: compras, ventas, ajustes, tomas y traslados."
      footer={
        <>
          <Button variant="ghost" iconLeft={<History />} onClick={() => navigate(`/inventario/kardex?producto=${uuid}`)}>
            Kardex completo
          </Button>
          <StudioSpacer />
          {can({ permission: 'inventory.adjust' }) && (
            <Button iconLeft={<SlidersHorizontal />} onClick={() => onAdjust(row.product)}>
              Ajustar existencias
            </Button>
          )}
        </>
      }
    >
      {row && (
        <div className={s.stack}>
          <StudioTiles
            items={[
              { key: 'qty', icon: <Warehouse size={16} />, label: 'Existencias', value: stock.data ? qty(stock.data.total) : '…', hint: unit.toLowerCase(), tone: num(stock.data?.total) <= 0 ? 'loss' : undefined },
              { key: 'value', label: 'Valor al costo', value: formatMoney(stock.data ? stock.data.branches.reduce((a, b) => a + num(b.value), 0) : row.value) },
              { key: 'avg', label: 'Costo promedio', value: formatMoney(row.avgCost, { decimals: num(row.avgCost) % 1 ? 2 : 0 }) },
            ]}
          />
          <StudioSection icon={<Building2 size={18} />} title="Por sucursal">
            {!stock.data ? (
              <Skeleton height={80} radius={12} />
            ) : (
              <div className={s.lines}>
                {stock.data.branches.map((b, i) => (
                  <motion.div key={b.branch.uuid} className={s.line} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04, ease: EASE } }} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
                    <span className={s.line__name}>
                      <strong>{b.branch.name}</strong>
                      <small>
                        Mín. {b.minQty === null ? '—' : qty(b.minQty)} · Máx. {b.maxQty === null ? '—' : qty(b.maxQty)} · Promedio {formatMoney(b.avgCost, { decimals: num(b.avgCost) % 1 ? 2 : 0 })}
                      </small>
                    </span>
                    <strong className={cn('nx-num', num(b.quantity) <= 0 && s.out)}>{num(b.quantity) <= 0 ? 'Agotado' : `${qty(b.quantity)} ${unit.toLowerCase()}`}</strong>
                    <span className={cn(s.line__val, 'nx-num')}>{formatMoney(b.value)}</span>
                  </motion.div>
                ))}
              </div>
            )}
          </StudioSection>
          {can({ permission: 'inventory.adjust' }) && stock.data && (
            <StudioSection
              icon={<Target size={18} />}
              title="Mínimo y máximo"
              text="Por debajo del mínimo el producto aparece en «Bajo mínimo» para reabastecerlo."
              actions={stock.data.branches.length > 1 && <Segmented options={stock.data.branches.map((b) => ({ value: b.branch.uuid, label: b.branch.name }))} value={limitsFor} onChange={setLimitsFor} layoutId="limits-branch" label="Sucursal" />}
            >
              {branchRow && <LimitsForm key={limitsFor} productUuid={uuid} branch={branchRow.branch} current={branchRow} onSaved={() => stock.refetch()} />}
            </StudioSection>
          )}
          <StudioSection icon={<History size={18} />} title="Últimos movimientos">
            {!kardex.data ? <Skeleton height={120} radius={12} /> : kardex.data.data.length === 0 ? <p className={s.muted}>Sin movimientos todavía.</p> : <KardexTimeline rows={kardex.data.data} unit={unit} compact />}
          </StudioSection>
        </div>
      )}
    </StudioDialog>
  )
}
