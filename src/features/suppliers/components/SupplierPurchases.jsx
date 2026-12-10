import { Link } from 'react-router-dom'
import { ArrowRight, Truck } from 'lucide-react'
import { Badge, Skeleton, StudioSection, StudioTiles } from '../../../design-system'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useReceipts, useStatement } from '../../purchases/api/purchases.api'
import { AgingBar } from '../../purchases/components/StatementDialog'
import { num } from '../../purchases/labels'
import p from '../../purchases/components/purchases.module.css'

/** Compras y saldo del proveedor dentro de su ficha (F8): lo que se le debe y sus últimas recepciones. */
export function SupplierPurchases({ supplierId }) {
  const { can } = useAuth()
  const canPay = can({ permission: 'payables.view' })
  const canBuy = can({ permission: 'purchases.view' })
  const st = useStatement(supplierId, { enabled: canPay }).data
  const receipts = useReceipts({ supplierId, page: 1, pageSize: 5 }, { enabled: canBuy }).data
  if (!canPay && !canBuy) return null
  return (
    <StudioSection icon={<Truck size={18} />} title="Compras y saldo" text="Lo que se le debe y lo último que le compraste.">
      <div className={p.editor}>
        {canPay &&
          (!st ? (
            <Skeleton height={90} radius={14} />
          ) : (
            <>
              <StudioTiles
                items={[
                  { key: 'bal', label: 'Le debemos', value: formatMoney(st.balance) },
                  { key: 'over', label: 'Vencido', value: formatMoney(st.overdue), tone: num(st.overdue) > 0 ? 'loss' : 'good' },
                  { key: 'open', label: 'Facturas abiertas', value: String(st.openReceipts.length) },
                ]}
              />
              {num(st.balance) > 0 && <AgingBar aging={st.aging} buckets={st.buckets} />}
            </>
          ))}
        {canBuy &&
          (!receipts ? (
            <Skeleton height={90} radius={14} />
          ) : receipts.data.length === 0 ? (
            <p className={p.muted}>Todavía no le has comprado.</p>
          ) : (
            <div className={p.rows}>
              {receipts.data.map((r) => (
                <div key={r.uuid} className={p.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto auto' }}>
                  <span className={p.alloc__text}>
                    <strong>{r.number}</strong>
                    <small>
                      {formatDate(r.date)}
                      {r.supplierInvoiceNumber && ` · factura ${r.supplierInvoiceNumber}`}
                    </small>
                  </span>
                  <strong className="nx-num">{formatMoney(r.total)}</strong>
                  {r.status === 'voided' ? (
                    <Badge size="sm" tone="danger" dot>
                      Anulada
                    </Badge>
                  ) : num(r.pending) > 0 ? (
                    <Badge size="sm" tone="warning" dot>
                      Debe
                    </Badge>
                  ) : (
                    <Badge size="sm" tone="success" dot>
                      Pagada
                    </Badge>
                  )}
                </div>
              ))}
            </div>
          ))}
        <Link to={canPay ? '/compras/cuentas-por-pagar' : '/compras/recepciones'} className={p.linkChip} style={{ alignSelf: 'flex-start', display: 'inline-flex', alignItems: 'center', gap: 4, textDecoration: 'none' }}>
          Ver en Compras <ArrowRight size={13} />
        </Link>
      </div>
    </StudioSection>
  )
}
