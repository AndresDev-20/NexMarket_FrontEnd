import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { History, PackageSearch, X } from 'lucide-react'
import { Button, EmptyState, ErrorState, Input, Select, Skeleton } from '../../../design-system'
import { toApiError } from '../../../lib/http'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { useKardex } from '../api/inventory.api'
import { BranchSelect, KardexTimeline, Pager } from '../components/InvUi'
import { ProductPicker } from '../components/ProductPicker'
import { MOVEMENT } from '../labels'
import s from './inventory.module.css'

const PAGE_SIZE = 30
const TYPES = [{ value: 'all', label: 'Todos los movimientos' }, ...Object.entries(MOVEMENT).map(([value, m]) => ({ value, label: m.label }))]

/** Kardex: historia de movimientos de un producto, con saldos y documento de origen. */
export function KardexPage() {
  const [params, setParams] = useSearchParams()
  const productId = params.get('producto')
  const [branchId, setBranchId] = useState('all')
  const [type, setType] = useState('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)
  const query = useKardex({ productId, page, pageSize: PAGE_SIZE, ...(branchId !== 'all' && { branchId }), ...(type !== 'all' && { type }), ...(from && { from }), ...(to && { to }) })
  const product = query.data?.meta.product
  const rows = query.data?.data
  const choose = (p) => {
    setParams({ producto: p.uuid })
    setPage(1)
  }
  const resetPage = (fn) => (v) => {
    fn(v)
    setPage(1)
  }

  return (
    <SettingsSection title="Kardex" description="La historia de cada producto: qué entró, qué salió, el saldo después de cada movimiento y el documento que lo originó.">
      <div className={s.stack}>
        <div className={s.kardexHead}>
          <ProductPicker onPick={choose} placeholder="Escanea o busca el producto…" autoFocus={!productId} />
        </div>
        {!productId ? (
          <EmptyState icon={<PackageSearch />} title="Elige un producto" description="Escanea su código o búscalo por nombre para ver todos sus movimientos." />
        ) : (
          <>
            {product && (
              <div className={s.picked}>
                <History size={22} />
                <div>
                  <strong>{product.name}</strong>
                  <small>{product.sku}</small>
                </div>
                <Button variant="ghost" size="sm" iconOnly aria-label="Quitar producto" onClick={() => setParams({})}>
                  <X />
                </Button>
              </div>
            )}
            <div className={s.filters}>
              <BranchSelect value={branchId} onChange={resetPage(setBranchId)} className={s.branchSelect} />
              <Select aria-label="Tipo de movimiento" size="sm" className={s.branchSelect} options={TYPES} value={type} onValueChange={resetPage(setType)} />
              <Input aria-label="Desde" type="date" size="sm" value={from} onChange={(e) => resetPage(setFrom)(e.target.value)} />
              <Input aria-label="Hasta" type="date" size="sm" value={to} onChange={(e) => resetPage(setTo)(e.target.value)} />
            </div>
            {query.isError ? (
              <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
            ) : !rows ? (
              <Skeleton height={300} radius={16} />
            ) : rows.length === 0 ? (
              <EmptyState icon={<History />} title="Sin movimientos" description="No hay movimientos con estos filtros." />
            ) : (
              <KardexTimeline rows={rows} unit="" />
            )}
            <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.meta.total ?? 0} onPage={setPage} />
          </>
        )}
      </div>
    </SettingsSection>
  )
}
