import { useCallback, useState } from 'react'
import { Ban, BookText, HandCoins, Printer, Receipt } from 'lucide-react'
import { Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { DocTicket, TicketBox, TicketMeta, TicketRow, TicketSection, TicketTotal } from '../../documents/components/Ticket'
import { PdfButton } from '../../documents/components/PdfButton'
import { useCustomerPayment, useReceivableActions } from '../api/receivables.api'
import { GRADIENT, today } from '../labels'
import s from '../../purchases/components/purchases.module.css'

/** Recibo de caja del abono en tirilla con la plantilla (documento interno). */
function PaymentTicket({ p, onDone }) {
  return (
    <DocTicket onDone={onDone} title="Recibo de caja · abono" number={p.number} date={p.createdAt} branch={p.branch} voided={p.status === 'voided'} thanks="¡Gracias por su pago!">
      <TicketMeta
        rows={[
          ['Cliente', p.customer.name],
          ['Documento', p.customer.idNumber ? `${p.customer.idType} ${p.customer.idNumber}` : null],
          ['Recibió', p.receivedBy],
        ]}
      />
      <TicketSection title="Abonos">
        {p.allocations.map((a) => (
          <TicketRow key={a.sale.uuid} a={`Venta ${a.sale.number}`} b={formatMoney(a.amount)} />
        ))}
      </TicketSection>
      <TicketTotal label="TOTAL ABONO" value={formatMoney(p.amount)} />
      <TicketRow a={p.method.name} b={p.reference ? `Ref. ${p.reference}` : ''} />
      <TicketBox>
        <TicketRow a="Saldo pendiente" b={formatMoney(p.balanceAfter)} strong />
      </TicketBox>
    </DocTicket>
  )
}


/** Recibo de un abono: ventas que paga, saldo después, impresión y anulación del mismo día. */
export function PaymentDialog({ uuid, autoPrint = false, onClose, onOpenSale, onOpenStatement }) {
  const { can } = useAuth()
  const p = useCustomerPayment(uuid).data
  const { voidPayment } = useReceivableActions()
  const [printing, setPrinting] = useState(autoPrint)
  const stopPrint = useCallback(() => setPrinting(false), [])
  const [confirm, setConfirm] = useState(false)
  const [voidKey] = useState(() => crypto.randomUUID())
  const voided = p?.status === 'voided'
  const canVoid = p && !voided && p.date === today() && can({ permission: 'receivables.collect' })

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Recibo de caja"
        kickerIcon={<HandCoins size={16} />}
        preview={
          p && (
            <StudioPreview
              media={<HandCoins size={28} />}
              mediaStyle={{ background: voided ? GRADIENT.voided : GRADIENT.payment, color: '#fff' }}
              title={p.number}
              subtitle={p.customer.name}
              highlight={{ label: voided ? 'Abono anulado' : 'Valor abonado', value: formatMoney(p.amount), badge: voided ? 'Anulado' : p.method.name, tone: voided ? 'loss' : 'good' }}
            />
          )
        }
        step="ver"
        eyebrow={p?.number}
        title={p?.customer.name ?? 'Abono'}
        description={p ? `${formatDate(p.date)} · ${p.method.name}${p.reference ? ` · ref. ${p.reference}` : ''}` : null}
        loading={!p}
        asideNote="El abono disminuye la deuda del cliente y queda su asiento contable."
        footer={
          p && (
            <>
              <Button variant="ghost" iconLeft={<BookText />} onClick={() => onOpenStatement(p.customer.uuid)}>
                Estado de cuenta
              </Button>
              {canVoid && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <PdfButton type="payment" uuid={p.uuid} />
              <Button iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir recibo
              </Button>
            </>
          )
        }
      >
        {!p ? (
          <Skeleton height={200} radius={16} />
        ) : (
          <div className={s.editor}>
            {voided && (
              <Notice icon={<Ban size={18} />} tone="warning">
                Anulado por {p.voidedBy} el {formatDateTime(p.voidedAt)}. Motivo: {p.voidReason}
              </Notice>
            )}
            <StudioSection icon={<Receipt size={18} />} title="Ventas que abona" text="A qué ventas a crédito se aplicó.">
              <div className={s.rows}>
                {p.allocations.map((a) => (
                  <button key={a.sale.uuid} type="button" className={cn(s.alloc, s.docButton)} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }} onClick={() => onOpenSale(a.sale.uuid)}>
                    <span className={s.alloc__text}>
                      <strong>{a.sale.number}</strong>
                      <small>{a.sale.dueDate ? `Vence ${formatDate(a.sale.dueDate)}` : 'Venta a crédito'}</small>
                    </span>
                    <strong className="nx-num">{formatMoney(a.amount, { decimals: 2 })}</strong>
                  </button>
                ))}
              </div>
            </StudioSection>
            <StudioFacts
              items={[
                { label: 'Recibió', value: p.receivedBy ? `${p.receivedBy} · ${formatDateTime(p.createdAt)}` : null },
                { label: 'Sucursal', value: p.branch?.name },
                { label: 'Saldo después del abono', value: formatMoney(p.balanceAfter) },
                { label: 'Referencia', value: p.reference },
                { label: 'Nota', value: p.notes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Anular ${p?.number}?`}
        description="La deuda del cliente vuelve a quedar como estaba, si fue en efectivo sale de la caja y se reversa el asiento. El número queda anulado y no se reutiliza."
        confirmLabel="Anular abono"
        requireReason
        loading={voidPayment.isPending}
        onConfirm={async (reason) => {
          try {
            await voidPayment.mutateAsync({ uuid: p.uuid, idempotencyKey: voidKey, reason })
            setConfirm(false)
          } catch {
            // El aviso del error ya lo muestra la mutación
          }
        }}
      />
      {printing && p && <PaymentTicket p={p} onDone={stopPrint} />}
    </>
  )
}
