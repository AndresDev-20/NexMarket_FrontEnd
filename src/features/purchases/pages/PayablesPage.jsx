import { motion } from 'motion/react'
import { HandCoins, Wallet } from 'lucide-react'
import { Badge, Button, EmptyState, ErrorState, Skeleton } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { formatDate, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { SettingsSection } from '../../settings/components/SettingsSection'
import { usePayables } from '../api/purchases.api'
import { usePurchaseDesk } from '../components/desk'
import { AgingBar } from '../components/StatementDialog'
import { AGING_COLORS, num, termsText } from '../labels'
import { GRADIENT } from '../sections'
import inv from '../../inventory/pages/inventory.module.css'
import s from '../components/purchases.module.css'

export function PayablesPage() {
  const { can } = useAuth()
  const desk = usePurchaseDesk()
  const query = usePayables()
  const d = query.data

  return (
    <SettingsSection
      title="Cuentas por pagar"
      description="Lo que se le debe a cada proveedor, por antigüedad. El saldo sale de las compras y los pagos: no se edita a mano."
      action={
        can({ permission: 'payables.pay' }) &&
        num(d?.total) > 0 && (
          <Button iconLeft={<HandCoins />} onClick={() => desk.pay()}>
            Registrar pago
          </Button>
        )
      }
    >
      {query.isError ? (
        <ErrorState description={toApiError(query.error).message} onRetry={query.refetch} />
      ) : !d ? (
        <Skeleton height={220} radius={16} />
      ) : d.suppliers.length === 0 ? (
        <EmptyState icon={<Wallet />} title="No le debes nada a ningún proveedor" description="Las compras a crédito (o de contado sin pagar) aparecen aquí hasta que se paguen." />
      ) : (
        <div className={inv.stack}>
          <div className={s.row} style={{ gap: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: 8 }}>
              <span className={s.muted}>Deuda total por antigüedad</span>
              <strong className="nx-num" style={{ fontSize: 'var(--nx-text-xl)', fontFamily: 'var(--nx-font-display)' }}>
                {formatMoney(d.total)}
              </strong>
            </div>
            <AgingBar aging={d.aging} buckets={d.buckets} />
          </div>
          <div className={inv.docs}>
            {d.suppliers.map((x, i) => {
              const overdue = num(x.overdue) > 0
              return (
                <motion.button key={x.supplier.uuid} type="button" className={inv.docRow} onClick={() => desk.openStatement(x.supplier.uuid)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: Math.min(i, 10) * 0.03, ease: EASE } }} whileHover={{ y: -2 }}>
                  <span className={inv.docRow__icon} style={{ background: overdue ? 'linear-gradient(135deg,#b91c1c,#f87171)' : GRADIENT.payment }}>
                    <Wallet size={20} />
                  </span>
                  <span className={inv.docRow__text}>
                    <strong>{x.supplier.name}</strong>
                    <small>
                      {x.openReceipts} {x.openReceipts === 1 ? 'factura abierta' : 'facturas abiertas'} · {termsText(x.supplier.paymentTerms, x.supplier.creditDays)}
                      {x.nextDue && ` · próximo vencimiento ${formatDate(x.nextDue)}`}
                    </small>
                    <span className={s.aging} style={{ height: 6, marginTop: 6, maxWidth: 260 }} aria-hidden>
                      {d.buckets.map((b) => (num(x.aging[b.key]) > 0 ? <span key={b.key} style={{ width: `${(num(x.aging[b.key]) / num(x.balance)) * 100}%`, background: AGING_COLORS[b.key] }} /> : null))}
                    </span>
                  </span>
                  <span className={inv.docRow__end}>
                    <strong className="nx-num">{formatMoney(x.balance)}</strong>
                    {overdue ? (
                      <Badge size="sm" tone="danger" dot>
                        Vencido {formatMoney(x.overdue)}
                      </Badge>
                    ) : (
                      <Badge size="sm" tone="success" dot>
                        Al día
                      </Badge>
                    )}
                  </span>
                </motion.button>
              )
            })}
          </div>
        </div>
      )}
    </SettingsSection>
  )
}
