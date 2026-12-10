import { useState } from 'react'
import { motion } from 'motion/react'
import { HandCoins } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { Pager } from '../../inventory/components/InvUi'
import { usePayments } from '../api/purchases.api'
import { usePurchaseDesk } from '../components/desk'
import { GRADIENT } from '../sections'
import inv from '../../inventory/pages/inventory.module.css'

const PAGE_SIZE = 25

export function PaymentsPage() {
  const { can } = useAuth()
  const desk = usePurchaseDesk()
  const [page, setPage] = useState(1)
  const query = usePayments({ page, pageSize: PAGE_SIZE })
  const rows = query.data?.data

  return (
    <SettingsSection
      title="Pagos a proveedores"
      description="Cada pago queda numerado y aplicado a las facturas que cancela."
      action={
        can({ permission: 'payables.pay' }) && (
          <Button iconLeft={<HandCoins />} onClick={() => desk.pay()}>
            Registrar pago
          </Button>
        )
      }
    >
      <div className={inv.stack}>
        {query.isError ? (
          <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
        ) : !rows ? (
          <Skeleton height={200} radius={16} />
        ) : rows.length === 0 ? (
          <EmptyState icon={<HandCoins />} title="Aún no hay pagos" description="Los pagos a proveedores (de contado o de cuentas por pagar) aparecen aquí." />
        ) : (
          <div className={inv.docs}>
            {rows.map((p, i) => (
              <motion.button key={p.uuid} type="button" className={inv.docRow} onClick={() => desk.openPayment(p.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                <span className={inv.docRow__icon} style={{ background: GRADIENT.payment }}>
                  <HandCoins size={20} />
                </span>
                <span className={inv.docRow__text}>
                  <strong>
                    {p.number} · {p.supplier.name}
                  </strong>
                  <small>
                    {formatDate(p.date)} · {p.allocations.map((a) => a.receipt.number).join(', ')}
                    {p.reference && ` · ref. ${p.reference}`}
                  </small>
                </span>
                <span className={inv.docRow__end}>
                  <strong className="nx-num">{formatMoney(p.amount)}</strong>
                  <Badge size="sm" tone="info" dot>
                    {p.method?.name ?? 'Pago'}
                  </Badge>
                </span>
              </motion.button>
            ))}
          </div>
        )}
        <Pager page={page} pageSize={PAGE_SIZE} total={query.data?.meta.total ?? 0} onPage={setPage} />
      </div>
    </SettingsSection>
  )
}
