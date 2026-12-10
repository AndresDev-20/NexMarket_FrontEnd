// Compras y cartera del cliente: lo que debe (saldo del libro), sus últimas ventas y el acceso a su estado de cuenta (F12).
import { Link } from 'react-router-dom'
import { ArrowRight, History, Wallet } from 'lucide-react'
import { Badge, Skeleton, StudioSection, StudioTiles } from '../../../design-system'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useSales } from '../../sales/api/sales.api'
import own from './customers.module.css'
import p from '../../purchases/components/purchases.module.css'

export function CustomerSales({ customer: c }) {
  const { can } = useAuth()
  const canSee = can({ permission: 'sales.view' })
  const sales = useSales({ customerId: c.uuid, page: 1, pageSize: 5 }, { enabled: canSee && !c.isDefault })
  const balance = Number(c.balance || 0)
  const limit = Number(c.creditLimit || 0)
  return (
    <StudioSection icon={<History size={18} />} title="Compras y cartera" text={c.isDefault ? 'El Consumidor final agrupa las ventas sin cliente.' : 'Lo que debe y lo último que compró.'}>
      <div className={p.editor}>
        {!c.isDefault && (
          <StudioTiles
            items={[
              { key: 'bal', icon: <Wallet size={16} />, label: 'Debe', value: formatMoney(balance), tone: balance > 0 ? 'low' : 'good' },
              { key: 'free', label: 'Cupo disponible', value: limit > 0 ? formatMoney(Math.max(0, limit - balance)) : 'Sin crédito' },
              { key: 'sc', label: 'Saldo a favor', value: formatMoney(c.storeCredit ?? 0), tone: Number(c.storeCredit || 0) > 0 ? 'good' : undefined },
            ]}
          />
        )}
        {!c.isDefault && can({ permission: 'receivables.view' }) && (balance > 0 || limit > 0) && (
          <Link to={`/cartera?cliente=${c.uuid}`} className={own.link} style={{ alignSelf: 'flex-start' }}>
            Ver estado de cuenta y abonos <ArrowRight size={14} />
          </Link>
        )}
        {canSee && !c.isDefault && (!sales.data ? <Skeleton height={80} radius={12} /> : sales.data.data.length === 0 ? (
          <p className={p.muted}>Todavía no le ha comprado.</p>
        ) : (
          <div className={p.rows}>
            {sales.data.data.map((x) => (
              <div key={x.uuid} className={p.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
                <span className={p.alloc__text}>
                  <strong>{x.number}</strong>
                  <small>{formatDate(x.businessDate)}</small>
                </span>
                <strong className="nx-num">{formatMoney(x.total)}</strong>
                <Badge size="sm" tone={x.status === 'voided' ? 'danger' : Number(x.creditTotal) > 0 ? 'warning' : 'success'} dot>
                  {x.status === 'voided' ? 'Anulada' : Number(x.creditTotal) > 0 ? 'Crédito' : 'Pagada'}
                </Badge>
              </div>
            ))}
          </div>
        ))}
        {canSee && (
          <Link to="/ventas" className={own.link} style={{ alignSelf: 'flex-start' }}>
            Ver todas las ventas <ArrowRight size={14} />
          </Link>
        )}
        <p className={p.muted}>Los abonos, vencimientos y el estado de cuenta llegan con Cartera (F12).</p>
      </div>
    </StudioSection>
  )
}
