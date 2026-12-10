import { BookText, HandCoins, Receipt, UserRound } from 'lucide-react'
import { Button, Skeleton, StudioDialog, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { AgingBar } from '../../purchases/components/StatementDialog'
import { useCustomerStatement } from '../api/receivables.api'
import { AGING_COLORS, ENTRY, GRADIENT, num } from '../labels'
import s from '../../purchases/components/purchases.module.css'

/** Estado de cuenta de un cliente: saldo, cupo, edades, ventas pendientes y movimientos del libro. */
export function StatementDialog({ customerId, onClose, onCollect, onOpenSale, onOpenPayment }) {
  const { can } = useAuth()
  const st = useCustomerStatement(customerId).data
  const overdue = num(st?.overdue) > 0
  const limit = num(st?.customer.creditLimit)

  return (
    <StudioDialog
      open={Boolean(customerId)}
      onOpenChange={(v) => !v && onClose()}
      kicker="Estado de cuenta"
      kickerIcon={<BookText size={16} />}
      preview={
        st && (
          <StudioPreview
            media={<UserRound size={28} />}
            mediaStyle={{ background: overdue ? GRADIENT.overdue : GRADIENT.customer, color: '#fff' }}
            title={st.customer.name}
            subtitle={[st.customer.idNumber && `${st.customer.idType} ${st.customer.idNumber}`, st.customer.mobile].filter(Boolean).join(' · ') || 'Cliente'}
            highlight={{ label: 'Nos debe', value: formatMoney(st.balance), badge: overdue ? `Vencido ${formatMoney(st.overdue)}` : 'Al día', tone: overdue ? 'loss' : 'good' }}
          />
        )
      }
      step="ver"
      eyebrow="Cartera"
      title={st?.customer.name ?? 'Estado de cuenta'}
      description="Lo que debe, desde cuándo, y cada venta y abono con su saldo."
      loading={!st}
      asideNote="El saldo es la suma de los movimientos: nunca se edita a mano."
      footer={
        st && (
          <>
            <StudioSpacer />
            {num(st.balance) > 0 && can({ permission: 'receivables.collect' }) ? (
              <Button iconLeft={<HandCoins />} onClick={() => onCollect(st.customer.uuid)}>
                Recibir abono
              </Button>
            ) : (
              <Button variant="secondary" onClick={onClose}>
                Cerrar
              </Button>
            )}
          </>
        )
      }
    >
      {!st ? (
        <Skeleton height={260} radius={16} />
      ) : (
        <div className={s.editor}>
          <StudioTiles
            items={[
              { key: 'bal', label: 'Saldo', value: formatMoney(st.balance) },
              { key: 'over', label: 'Vencido', value: formatMoney(st.overdue), tone: overdue ? 'loss' : 'good' },
              { key: 'free', label: 'Cupo disponible', value: limit > 0 ? formatMoney(st.available) : 'Sin cupo' },
              { key: 'sc', label: 'Saldo a favor', value: formatMoney(st.storeCredit ?? 0), tone: num(st.storeCredit) > 0 ? 'good' : undefined },
            ]}
          />
          {num(st.balance) > 0 && <AgingBar aging={st.aging} buckets={st.buckets} colors={AGING_COLORS} />}
          {st.openSales.length > 0 && (
            <StudioSection icon={<Receipt size={18} />} title="Ventas pendientes" text="De la más antigua a la más reciente.">
              <div className={s.rows}>
                {st.openSales.map((x) => (
                  <button key={x.uuid} type="button" className={cn(s.alloc, s.docButton)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => onOpenSale(x.uuid)}>
                    <span className={s.alloc__text}>
                      <strong>{x.number}</strong>
                      <small>
                        {formatDate(x.date)}
                        {x.dueDate && (x.overdueDays > 0 ? <span className={s.overdue}> · vencida hace {x.overdueDays} días</span> : ` · vence ${formatDate(x.dueDate)}`)}
                      </small>
                    </span>
                    <span style={{ textAlign: 'right' }}>
                      <strong className="nx-num">{formatMoney(x.pending)}</strong>
                      <small style={{ display: 'block', fontSize: 12, color: 'var(--nx-text-muted)' }} className="nx-num">
                        de {formatMoney(x.credit)}
                      </small>
                    </span>
                  </button>
                ))}
              </div>
            </StudioSection>
          )}
          <StudioSection icon={<BookText size={18} />} title="Movimientos" text="Del más reciente al más antiguo.">
            {st.entries.length === 0 ? (
              <p className={s.muted}>Sin movimientos todavía.</p>
            ) : (
              <div className={s.journal}>
                <table>
                  <thead>
                    <tr>
                      <th>Movimiento</th>
                      <th>Cargo</th>
                      <th>Abono</th>
                      <th>Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.entries.map((e, i) => {
                      const doc = e.document
                      return (
                        <tr key={i}>
                          <td>
                            {doc && (
                              <button type="button" className={s.linkChip} onClick={() => (doc.kind === 'sale' ? onOpenSale(doc.uuid) : onOpenPayment(doc.uuid))}>
                                {doc.number}
                              </button>
                            )}{' '}
                            {ENTRY[e.type] ?? e.description} <span className={s.journal__dim}>· {formatDate(e.date)}</span>
                          </td>
                          <td className="nx-num">{num(e.debit) > 0 ? formatMoney(e.debit) : ''}</td>
                          <td className="nx-num">{num(e.credit) > 0 ? formatMoney(e.credit) : ''}</td>
                          <td className="nx-num">
                            <strong>{formatMoney(e.balanceAfter)}</strong>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </StudioSection>
        </div>
      )}
    </StudioDialog>
  )
}
