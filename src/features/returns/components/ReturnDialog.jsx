import { useCallback, useState } from 'react'
import { Ban, Printer, ShieldCheck, ShoppingBag, Undo2 } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles } from '../../../design-system'
import { cn } from '../../../lib/cn'
import { formatDateTime, formatMoney } from '../../../lib/format'
import { Notice } from '../../settings/components/SettingsSection'
import { DocTicket, TicketItem, TicketMeta, TicketNote, TicketRow, TicketSection, TicketSign, TicketTotal } from '../../documents/components/Ticket'
import tk from '../../documents/components/ticket.module.css'
import { PdfButton } from '../../documents/components/PdfButton'
import { useReturn, useReturnActions } from '../api/returns.api'
import { CONDITION, GRADIENT, REFUND, WARRANTY_STATUS, num, qty } from '../labels'
import p from '../../purchases/components/purchases.module.css'

/** Nota de devolución en tirilla con la plantilla (documento interno, no es nota crédito electrónica). */
function ReturnTicket({ r, onDone }) {
  return (
    <DocTicket onDone={onDone} title="Nota de devolución" number={r.number} date={r.createdAt} branch={r.branch} voided={r.status === 'voided'}>
      <TicketMeta
        rows={[
          ['Venta', r.sale.number],
          ['Cliente', r.customer.name],
          ['Documento', r.customer.idNumber ? `${r.customer.idType} ${r.customer.idNumber}` : null],
          ['Atendió', r.createdBy],
          ['Autorizó', r.authorizedBy],
        ]}
      />
      <TicketSection title="Productos devueltos">
        {r.lines.map((l) => (
          <TicketItem key={l.uuid} name={l.product.name} code={l.product.sku} detail={`${qty(l.quantity)} ${l.unit.code} · ${CONDITION[l.condition].label}`} value={formatMoney(l.lineTotal)} />
        ))}
      </TicketSection>
      <div className={tk.sums}>
        <TicketRow a="Subtotal" b={formatMoney(r.subtotal)} />
        <TicketRow a="IVA" b={formatMoney(r.taxTotal)} />
        {num(r.roundingAdjustment) !== 0 && <TicketRow a="Redondeo" b={formatMoney(r.roundingAdjustment)} />}
      </div>
      <TicketTotal label="TOTAL DEVUELTO" value={formatMoney(r.total)} />
      <TicketSection title="Cómo se devolvió">
        {num(r.receivableAmount) > 0 && <TicketRow a="Abono a la deuda" b={formatMoney(r.receivableAmount)} />}
        {num(r.financingAmount) > 0 && <TicketRow a={`Rebaja a ${r.financier?.name ?? 'la financiera'}`} b={formatMoney(r.financingAmount)} />}
        {num(r.cashAmount) > 0 && <TicketRow a="Efectivo entregado" b={formatMoney(r.cashAmount)} />}
        {num(r.storeCreditAmount) > 0 && <TicketRow a="Saldo a favor" b={formatMoney(r.storeCreditAmount)} />}
        {r.customer.storeCredit !== null && num(r.storeCreditAmount) > 0 && <TicketRow a="Saldo disponible" b={formatMoney(r.customer.storeCredit)} strong />}
      </TicketSection>
      <TicketNote>Motivo: {r.reason}</TicketNote>
      <TicketSign label="Firma del cliente" />
    </DocTicket>
  )
}


/** Ficha de la devolución: productos y su estado, cómo se reembolsó, garantías, reimpresión y anulación. */
export function ReturnDialog({ uuid, onClose, onOpenSale, autoPrint = false }) {
  const r = useReturn(uuid).data
  const { voidReturn } = useReturnActions()
  const [confirm, setConfirm] = useState(false)
  const [printing, setPrinting] = useState(autoPrint)
  const [voidKey] = useState(() => crypto.randomUUID())
  const stopPrint = useCallback(() => setPrinting(false), [])
  const voided = r?.status === 'voided'

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Nota de devolución"
        kickerIcon={<Undo2 size={16} />}
        preview={
          r && (
            <StudioPreview
              media={<Undo2 size={28} />}
              mediaStyle={{ background: voided ? GRADIENT.voided : GRADIENT[r.refundMethod], color: '#fff' }}
              title={r.number}
              subtitle={r.customer.name}
              highlight={{ label: voided ? 'Anulada' : 'Devuelto', value: formatMoney(r.total), badge: voided ? 'Anulada' : REFUND[r.refundMethod], tone: voided ? 'neutral' : 'loss' }}
              chips={[{ key: 's', icon: <ShoppingBag size={12} />, label: `Venta ${r.sale.number}` }, r.authorizedBy && { key: 'a', icon: <ShieldCheck size={12} />, label: `Autorizó ${r.authorizedBy}` }].filter(Boolean)}
            />
          )
        }
        step="ver"
        eyebrow={r?.number}
        title={r ? `${formatMoney(r.total)} · ${r.customer.name}` : 'Devolución'}
        description={r ? `${formatDateTime(r.createdAt)} · ${r.branch.name} · ${r.createdBy}` : null}
        loading={!r}
        asideNote="Documento interno ligado a la venta original: no es nota crédito electrónica."
        footer={
          r && (
            <>
              {r.canVoid && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <PdfButton type="return" uuid={r.uuid} />
              <Button variant="secondary" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir
              </Button>
              <Button onClick={onClose}>Cerrar</Button>
            </>
          )
        }
      >
        {!r ? (
          <Skeleton height={260} radius={16} />
        ) : (
          <div className={p.editor}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={voided ? 'danger' : 'success'} dot>
                {voided ? 'Anulada' : 'Registrada'}
              </Badge>
              <Badge tone="info">{REFUND[r.refundMethod]}</Badge>
              {onOpenSale && (
                <button type="button" className={p.linkChip} onClick={() => onOpenSale(r.sale.uuid)}>
                  Ver venta {r.sale.number}
                </button>
              )}
            </div>
            {voided && (
              <Notice icon={<Ban size={16} />}>
                Anulada por {r.voidedBy} el {formatDateTime(r.voidedAt)}: {r.voidReason}. Se reversaron inventario, dinero y asiento.
              </Notice>
            )}
            <StudioTiles
              items={[
                { key: 'sub', label: 'Subtotal', value: formatMoney(r.subtotal) },
                { key: 'tax', label: 'IVA', value: formatMoney(r.taxTotal) },
                num(r.financingAmount) > 0 ? { key: 'fin', label: `Rebaja a ${r.financier?.name ?? 'la financiera'}`, value: formatMoney(r.financingAmount) } : { key: 'debt', label: 'A la deuda', value: formatMoney(r.receivableAmount) },
                { key: 'out', label: num(r.storeCreditAmount) > 0 ? 'Saldo a favor' : 'Efectivo', value: formatMoney(num(r.storeCreditAmount) > 0 ? r.storeCreditAmount : r.cashAmount) },
              ]}
            />
            <StudioSection icon={<Undo2 size={18} />} title="Productos devueltos">
              <div className={p.rows}>
                {r.lines.map((l) => (
                  <div key={l.uuid} className={p.row} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span className={p.row__name}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {qty(l.quantity)} {l.unit.name.toLowerCase()} · {CONDITION[l.condition].hint}
                        {l.warranty && ` · garantía: ${WARRANTY_STATUS[l.warranty.status].label.toLowerCase()}`}
                      </small>
                    </span>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <Badge size="sm" tone={CONDITION[l.condition].tone}>
                        {CONDITION[l.condition].label}
                      </Badge>
                      <strong className={cn('nx-num')} style={voided ? { textDecoration: 'line-through', opacity: 0.6 } : undefined}>
                        {formatMoney(l.lineTotal)}
                      </strong>
                    </span>
                  </div>
                ))}
              </div>
            </StudioSection>
            <StudioFacts
              items={[
                { label: 'Cliente', value: r.customer.isDefault ? 'Consumidor final' : `${r.customer.name}${r.customer.idNumber ? ` · ${r.customer.idType} ${r.customer.idNumber}` : ''}` },
                { label: 'Saldo a favor hoy', value: r.customer.storeCredit !== null ? formatMoney(r.customer.storeCredit) : null },
                { label: 'Autorizó', value: r.authorizedBy },
                { label: 'Redondeo', value: num(r.roundingAdjustment) ? formatMoney(r.roundingAdjustment) : null },
                { label: 'Motivo', value: r.reason, wide: true },
                { label: 'Observaciones', value: r.notes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Anular ${r?.number}?`}
        description="Lo vendible sale otra vez del inventario, el efectivo vuelve a la caja (o se quita el saldo a favor), la deuda se restablece y se reversa el asiento."
        confirmLabel="Anular devolución"
        requireReason
        loading={voidReturn.isPending}
        onConfirm={async (reason) => {
          try {
            await voidReturn.mutateAsync({ uuid, idempotencyKey: voidKey, reason })
          } catch {
            // el aviso lo muestra la mutación
          } finally {
            setConfirm(false)
          }
        }}
      />
      {printing && r && <ReturnTicket r={r} onDone={stopPrint} />}
    </>
  )
}
