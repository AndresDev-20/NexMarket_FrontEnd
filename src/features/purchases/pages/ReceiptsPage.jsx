import { useState } from 'react'
import { motion } from 'motion/react'
import { PackageCheck, Paperclip, Plus } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager, Segmented } from '../../inventory/components/InvUi'
import { useReceipts } from '../api/purchases.api'
import { usePurchaseDesk } from '../components/desk'
import { RECEIPT_STATUS, num } from '../labels'
import { GRADIENT } from '../sections'
import cat from '../../catalog/pages/catalog.module.css'
import inv from '../../inventory/pages/inventory.module.css'

const PAGE_SIZE = 25

export function ReceiptsPage() {
  const { can } = useAuth()
  const desk = usePurchaseDesk()
  const [status, setStatus] = useState('all')
  const [page, setPage] = useState(1)
  const query = useReceipts({ page, pageSize: PAGE_SIZE, ...(status !== 'all' && { status }) })
  const rows = query.data?.data

  return (
    <SettingsSection
      title="Recepciones de mercancía"
      description="Lo que llegó de cada proveedor. Al confirmarla suben las existencias, se recalcula el costo promedio y queda la deuda o el pago."
      action={
        can({ permission: 'purchases.receive' }) && (
          <Button iconLeft={<Plus />} onClick={() => desk.receive()}>
            Recibir mercancía
          </Button>
        )
      }
    >
      <div className={inv.stack}>
        <div className={cat.toolbar}>
          <Segmented
            options={[
              { value: 'all', label: 'Todas' },
              { value: 'confirmed', label: 'Confirmadas' },
              { value: 'voided', label: 'Anuladas' },
            ]}
            value={status}
            onChange={(v) => {
              setStatus(v)
              setPage(1)
            }}
            layoutId="rc-status"
            label="Estado"
          />
        </div>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState
            icon={<PackageCheck />}
            title="Aún no hay recepciones"
            description="Registra la mercancía que te llega, con o sin orden de compra. Escanea los productos y escribe el costo de la factura."
            action={can({ permission: 'purchases.receive' }) && <Button iconLeft={<Plus />} onClick={() => desk.receive()}>Recibir mercancía</Button>}
          />
        ) : (
          <div className={inv.docs}>
            {rows.map((r, i) => {
              const st = RECEIPT_STATUS[r.status]
              const pending = num(r.pending)
              return (
                <motion.button key={r.uuid} type="button" className={inv.docRow} onClick={() => desk.openReceipt(r.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={inv.docRow__icon} style={{ background: r.status === 'voided' ? GRADIENT.voided : GRADIENT.receipt }}>
                    <PackageCheck size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>
                      {r.number} · {r.supplier.name}
                      {r.hasAttachment && <Paperclip size={13} aria-label="Con factura adjunta" style={{ marginLeft: 6, verticalAlign: -1 }} />}
                    </strong>
                    <small>
                      {formatDate(r.date)} · {r.branch.name}
                      {r.supplierInvoiceNumber && ` · factura ${r.supplierInvoiceNumber}`}
                      {r.order && ` · ${r.order.number}`}
                    </small>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num">{formatMoney(r.total)}</strong>
                    {r.status === 'voided' ? (
                      <Badge size="sm" tone={st.tone} dot>
                        {st.label}
                      </Badge>
                    ) : pending > 0 ? (
                      <Badge size="sm" tone="warning" dot>
                        Debe {formatMoney(r.pending)}
                      </Badge>
                    ) : (
                      <Badge size="sm" tone="success" dot>
                        Pagada
                      </Badge>
                    )}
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
