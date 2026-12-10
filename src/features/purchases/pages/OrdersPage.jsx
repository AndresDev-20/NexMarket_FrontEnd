import { useState } from 'react'
import { motion } from 'motion/react'
import { ClipboardList, Plus } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useOrders } from '../api/purchases.api'
import { usePurchaseDesk } from '../components/desk'
import { ORDER_STATUS, num, qty } from '../labels'
import { GRADIENT } from '../sections'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'

const PAGE_SIZE = 25

export function OrdersPage() {
  const { can } = useAuth()
  const desk = usePurchaseDesk()
  const [status, setStatus] = useState('open')
  const [page, setPage] = useState(1)
  const query = useOrders({ page, pageSize: PAGE_SIZE, ...(status !== 'all' && { status }) })
  const drafts = useOrders({ page: 1, pageSize: 1, status: 'draft' }).data?.meta.total
  const open = useOrders({ page: 1, pageSize: 1, status: 'open' }).data?.meta.total
  const rows = query.data?.data

  return (
    <SettingsSection
      title="Órdenes de compra"
      description="Lo que le pides a cada proveedor. No mueve inventario: la mercancía entra cuando la recibes."
      action={
        can({ permission: 'purchases.manage' }) && (
          <Button iconLeft={<Plus />} onClick={desk.newOrder}>
            Nueva orden
          </Button>
        )
      }
    >
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <Segmented
            options={[
              { value: 'open', label: 'Por recibir', count: open },
              { value: 'draft', label: 'Borradores', count: drafts },
              { value: 'received', label: 'Recibidas' },
              { value: 'all', label: 'Todas' },
            ]}
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            layoutId="po-status"
            label="Estado"
          />
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<ClipboardList />}
            title={status === 'open' ? 'Nada pendiente por recibir' : 'No hay órdenes aquí'}
            description="Crea una orden para pedirle mercancía a un proveedor; cuando llegue, la recibes desde la misma orden."
            action={can({ permission: 'purchases.manage' }) && <Button iconLeft={<Plus />} onClick={desk.newOrder}>Nueva orden</Button>}
          />
        ) : (
          <div className={inv.docs}>
            {rows.map((o, i) => {
              const st = ORDER_STATUS[o.status]
              const ordered = o.lines.reduce((a, l) => a + num(l.qtyOrdered), 0)
              const received = o.lines.reduce((a, l) => a + Math.min(num(l.qtyReceived), num(l.qtyOrdered)), 0)
              return (
                <motion.button key={o.uuid} type="button" className={inv.docRow} onClick={() => desk.openOrder(o.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={inv.docRow__icon} style={{ background: o.status === 'voided' ? GRADIENT.voided : GRADIENT.order }}>
                    <ClipboardList size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {o.number} · {o.supplier.name}
                    </strong>
                    <small>
                      {o.lines.length} {o.lines.length === 1 ? 'producto' : 'productos'} · {o.branch.name}
                      {o.status === 'partially_received' && ` · llegó ${qty(received)} de ${qty(ordered)}`}
                      {o.expectedDate && ['approved', 'partially_received'].includes(o.status) && ` · entrega ${formatDate(o.expectedDate)}`}
                      {o.status === 'draft' && ` · ${formatDate(o.createdAt)}`}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num">{formatMoney(o.total)}</strong>
                    <Badge size="sm" tone={st.tone} dot>
                      {st.label}
                    </Badge>
                  </span>
                </motion.button>
              )
            })}
          </div>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}
