import { motion } from 'motion/react'
import { BookText, HandCoins, Receipt, Wallet } from 'lucide-react'
import { Button, Skeleton, StudioDialog, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { EASE } from '../../../design-system/motion'
import { cn } from '../../../lib/cn'
import { formatDate, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { useStatement } from '../api/purchases.api'
import { AGING_COLORS, num, termsText } from '../labels'
import { GRADIENT } from '../sections'
import s from './purchases.module.css'

const ENTRY = { receipt: 'Compra', payment: 'Pago', void: 'Anulación de compra', credit_note: 'Nota crédito (garantía)' }

/** Barra de cartera por edades (por vencer → más de 90 días). */
export function AgingBar({ aging, buckets, colors = AGING_COLORS }) {
  const total = buckets.reduce((a, b) => a + num(aging[b.key]), 0)
  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <div className={s.aging} role="img" aria-label="Deuda por antigüedad">
        {buckets.map((b, i) =>
          num(aging[b.key]) > 0 ? (
            <motion.span key={b.key} style={{ width: `${(num(aging[b.key]) / total) * 100}%`, background: colors[b.key] }} initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.1 + i * 0.06, duration: 0.45, ease: EASE }} />
          ) : null,
        )}
      </div>
      <div className={s.aging__legend}>
        {buckets.map((b) => (
          <span key={b.key}>
            <i style={{ background: colors[b.key] }} />
            {b.label} <strong className="nx-num">{formatMoney(aging[b.key])}</strong>
          </span>
        ))}
      </div>
    </div>
  )
}

/** Estado de cuenta de un proveedor: saldo, edades, facturas abiertas y movimientos del libro. */
export function StatementDialog({ supplierId, onClose, onPay, onOpenReceipt, onOpenPayment }) {
  const { can } = useAuth()
  const q = useStatement(supplierId)
  const st = q.data

  return (
    <StudioDialog
      open={Boolean(supplierId)}
      onOpenChange={(v) => !v && onClose()}
      kicker="Estado de cuenta"
      kickerIcon={<BookText size={16} />}
      preview={
        st && (
          <StudioPreview
            media={<Wallet size={28} />}
            mediaStyle={{ background: GRADIENT.payment, color: '#fff' }}
            title={st.supplier.name}
            subtitle={termsText(st.supplier.paymentTerms, st.supplier.creditDays)}
            highlight={{ label: 'Le debemos', value: formatMoney(st.balance), badge: num(st.overdue) > 0 ? `Vencido ${formatMoney(st.overdue)}` : 'Al día', tone: num(st.overdue) > 0 ? 'loss' : 'good' }}
          />
        )
      }
      step="ver"
      eyebrow="Cuentas por pagar"
      title={st?.supplier.name ?? 'Estado de cuenta'}
      description="Lo que se le debe, desde cuándo y cada movimiento con su saldo."
      loading={!st}
      asideNote="El saldo es la suma de los movimientos: nunca se edita a mano."
      footer={
        st && (
          <>
            <StudioSpacer />
            {num(st.balance) > 0 && can({ permission: 'payables.pay' }) ? (
              <Button iconLeft={<HandCoins />} onClick={() => onPay(st.supplier.uuid)}>
                Registrar pago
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
              { key: 'over', label: 'Vencido', value: formatMoney(st.overdue), tone: num(st.overdue) > 0 ? 'loss' : 'good' },
              { key: 'open', label: 'Facturas abiertas', value: String(st.openReceipts.length) },
            ]}
          />
          {num(st.balance) > 0 && <AgingBar aging={st.aging} buckets={st.buckets} />}
          {st.openReceipts.length > 0 && (
            <StudioSection icon={<Receipt size={18} />} title="Facturas pendientes" text="De la que vence primero a la última.">
              <div className={s.rows}>
                {st.openReceipts.map((r) => (
                  <button key={r.uuid} type="button" className={cn(s.alloc, s.docButton)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => onOpenReceipt(r.uuid)}>
                    <span className={s.alloc__text}>
                      <strong>
                        {r.number}
                        {r.invoice && <span style={{ fontWeight: 400, color: 'var(--nx-text-muted)' }}> · factura {r.invoice}</span>}
                      </strong>
                      <small>
                        {formatDate(r.date)}
                        {r.dueDate && (r.overdueDays > 0 ? <span className={s.overdue}> · vencida hace {r.overdueDays} días</span> : ` · vence ${formatDate(r.dueDate)}`)}
                      </small>
                    </span>
                    <span style={{ textAlign: 'right' }}>
                      <strong className="nx-num">{formatMoney(r.pending)}</strong>
                      <small style={{ display: 'block', fontSize: 12, color: 'var(--nx-text-muted)' }} className="nx-num">
                        de {formatMoney(r.total)}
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
                      <th>Aumenta</th>
                      <th>Disminuye</th>
                      <th>Saldo</th>
                    </tr>
                  </thead>
                  <tbody>
                    {st.entries.map((e, i) => {
                      const doc = e.document
                      const isPay = e.type === 'payment' || e.type === 'credit_note'
                      return (
                        <tr key={i}>
                          <td>
                            {doc ? (
                              <button type="button" className={s.linkChip} onClick={() => (isPay ? onOpenPayment(doc.uuid) : onOpenReceipt(doc.uuid))}>
                                {doc.number}
                              </button>
                            ) : null}{' '}
                            {ENTRY[e.type] ?? e.description} <span className={s.journal__dim}>· {formatDate(e.date)}</span>
                          </td>
                          <td className="nx-num">{num(e.credit) > 0 ? formatMoney(e.credit) : ''}</td>
                          <td className="nx-num">{num(e.debit) > 0 ? formatMoney(e.debit) : ''}</td>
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
