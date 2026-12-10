import { useCallback, useRef, useState } from 'react'
import { Ban, FileText, HandCoins, Paperclip, PackageCheck, Printer, Truck, Upload } from 'lucide-react'
import { Badge, Button, ConfirmDialog, Skeleton, StudioDialog, StudioFacts, StudioPreview, StudioSection, StudioSpacer, StudioTiles, toast } from '../../../design-system'
import { formatDate, formatDateTime, formatMoney } from '../../../lib/format'
import { toApiError } from '../../../lib/http'
import { useAuth } from '../../auth/AuthContext'
import { Notice } from '../../settings/components/SettingsSection'
import { openAttachment, usePurchaseActions, useReceipt } from '../api/purchases.api'
import { CHARGE_CONCEPTS, RECEIPT_STATUS, num, qty } from '../labels'
import { GRADIENT } from '../sections'
import { JournalView } from './JournalView'
import { DocTicket, TicketItem, TicketMeta, TicketNote, TicketRow, TicketSection, TicketSign, TicketTotal } from '../../documents/components/Ticket'
import tk from '../../documents/components/ticket.module.css'
import { PdfButton } from '../../documents/components/PdfButton'
import s from './purchases.module.css'

/** Ficha de la recepción: costos reales (con fletes), pago, factura adjunta y asiento. Se anula, nunca se edita. */
/** Recepción de compra en tirilla con la plantilla (para archivar con la factura del proveedor). */
function ReceiptTicket({ r, onDone }) {
  return (
    <DocTicket onDone={onDone} title="Recepción de compra" number={r.number} date={r.createdAt} branch={r.branch} voided={r.status === 'voided'}>
      <TicketMeta
        rows={[
          ['Proveedor', r.supplier.name],
          ['Factura prov.', r.supplierInvoiceNumber],
          ['Orden', r.order?.number],
          ['Pago', r.paymentTerms === 'credit' ? `Crédito · vence ${formatDate(r.dueDate)}` : 'Contado'],
          ['Recibió', r.createdBy],
        ]}
      />
      <TicketSection title="Productos">
        {r.lines.map((l, i) => (
          <TicketItem key={i} name={l.product.name} code={l.product.sku} detail={`${qty(l.quantity)} ${l.unit.code} × ${formatMoney(l.unitCost)}`} value={formatMoney(l.lineTotal)} />
        ))}
      </TicketSection>
      <div className={tk.sums}>
        <TicketRow a="Subtotal" b={formatMoney(r.subtotal)} />
        {num(r.discountTotal) > 0 && <TicketRow a="Descuentos" b={`−${formatMoney(r.discountTotal)}`} />}
        {num(r.taxTotal) > 0 && <TicketRow a="IVA" b={formatMoney(r.taxTotal)} />}
        {num(r.chargesTotal) > 0 && <TicketRow a="Fletes y otros" b={formatMoney(r.chargesTotal)} />}
      </div>
      <TicketTotal value={formatMoney(r.total)} />
      <TicketRow a="Pagado" b={formatMoney(r.paid)} />
      <TicketRow a="Pendiente" b={formatMoney(r.pending)} strong />
      {r.notes && <TicketNote>Obs.: {r.notes}</TicketNote>}
      <TicketSign label="Recibió" />
    </DocTicket>
  )
}


export function ReceiptDialog({ uuid, onClose, onPay, onOpenOrder }) {
  const { can } = useAuth()
  const q = useReceipt(uuid)
  const { voidReceipt, attach } = usePurchaseActions()
  const [confirm, setConfirm] = useState(false)
  const [printing, setPrinting] = useState(false)
  const stopPrint = useCallback(() => setPrinting(false), [])
  const [voidKey] = useState(() => crypto.randomUUID())
  const fileRef = useRef(null)
  const r = q.data
  const st = r ? RECEIPT_STATUS[r.status] : null
  const pending = r ? num(r.pending) : 0
  const voided = r?.status === 'voided'

  const upload = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (file.size > 5 * 1024 * 1024) return toast.error('El archivo pesa más de 5 MB.')
    try {
      await attach.mutateAsync({ uuid, file })
    } catch {
      // el aviso lo muestra la mutación
    }
    return undefined
  }
  const view = async () => {
    try {
      await openAttachment(uuid)
    } catch (err) {
      toast.error(toApiError(err).message)
    }
  }

  return (
    <>
      <StudioDialog
        open={Boolean(uuid)}
        onOpenChange={(v) => !v && onClose()}
        kicker="Recepción de mercancía"
        kickerIcon={<PackageCheck size={16} />}
        preview={
          r && (
            <StudioPreview
              media={<PackageCheck size={28} />}
              mediaStyle={{ background: voided ? GRADIENT.voided : GRADIENT.receipt, color: '#fff' }}
              title={r.number}
              subtitle={r.supplier.name}
              highlight={{ label: voided ? 'Anulada' : pending > 0 ? 'Pendiente por pagar' : 'Pagada', value: voided ? formatMoney(r.total) : pending > 0 ? formatMoney(r.pending) : formatMoney(r.total), badge: st.label, tone: voided ? 'loss' : pending > 0 ? 'low' : 'good' }}
              chips={r.lines.slice(0, 6).map((l, i) => ({ key: i, label: `${qty(l.baseQuantity)} ${l.product.name}` }))}
            />
          )
        }
        step="ver"
        eyebrow={r?.number}
        title={r ? r.supplier.name : 'Recepción'}
        description={r ? `${r.branch.name} · ${formatDate(r.date)} · ${r.paymentTerms === 'credit' ? 'Crédito' : 'Contado'}${r.supplierInvoiceNumber ? ` · factura ${r.supplierInvoiceNumber}` : ''}` : null}
        loading={!r}
        asideNote="El costo de cada producto incluye su parte de los fletes."
        footer={
          r && (
            <>
              {!voided && can({ permission: 'purchases.void' }) && (
                <Button variant="ghost" iconLeft={<Ban />} onClick={() => setConfirm(true)}>
                  Anular
                </Button>
              )}
              <StudioSpacer />
              <Button variant="ghost" iconLeft={<Printer />} onClick={() => setPrinting(true)}>
                Imprimir
              </Button>
              <PdfButton type="receipt" uuid={r.uuid} />
              {!voided && pending > 0 && can({ permission: 'payables.pay' }) && (
                <Button iconLeft={<HandCoins />} onClick={() => onPay(r)}>
                  Registrar pago
                </Button>
              )}
              {(voided || pending <= 0 || !can({ permission: 'payables.pay' })) && (
                <Button variant="secondary" onClick={onClose}>
                  Cerrar
                </Button>
              )}
            </>
          )
        }
      >
        {!r ? (
          <Skeleton height={260} radius={16} />
        ) : (
          <div className={s.editor}>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <Badge tone={st.tone} dot>
                {st.label}
              </Badge>
              <Badge tone="neutral">{r.taxTreatment === 'deductible' ? 'IVA descontable' : 'IVA como mayor costo'}</Badge>
              {r.order && (
                <button type="button" className={s.linkChip} onClick={() => onOpenOrder?.(r.order.uuid)} disabled={!onOpenOrder}>
                  Orden {r.order.number}
                </button>
              )}
            </div>
            {voided && (
              <Notice icon={<Ban size={16} />}>
                Anulada por {r.voidedBy} el {formatDateTime(r.voidedAt)}: {r.voidReason}. Se devolvieron las existencias y se reversó el asiento.
              </Notice>
            )}
            <StudioTiles
              items={[
                { key: 'sub', label: 'Subtotal sin IVA', value: formatMoney(r.subtotal) },
                { key: 'tax', label: 'IVA', value: formatMoney(r.taxTotal) },
                { key: 'charges', label: 'Fletes y cargos', value: formatMoney(r.chargesTotal) },
                { key: 'paid', label: 'Pagado', value: formatMoney(r.paid), tone: !voided && pending <= 0 ? 'good' : undefined },
              ]}
            />
            <StudioSection icon={<PackageCheck size={18} />} title="Productos" text="Lo que entró al inventario y su costo final por unidad.">
              <div className={s.rows}>
                {r.lines.map((l, i) => (
                  <div key={i} className={s.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                    <span className={s.alloc__text}>
                      <strong>{l.product.name}</strong>
                      <small>
                        {qty(l.quantity)} {l.unit.name.toLowerCase()}
                        {num(l.factor) > 1 && ` (= ${qty(l.baseQuantity)} und)`} × {formatMoney(l.unitCost, { decimals: 2 })}
                        {num(l.discountPct) > 0 && ` · desc. ${num(l.discountPct)} %`}
                        {num(l.taxRate) > 0 && ` · IVA ${num(l.taxRate)} %`}
                      </small>
                    </span>
                    <span style={{ textAlign: 'right' }}>
                      <strong className="nx-num">{formatMoney(l.lineTotal)}</strong>
                      <small className="nx-num" style={{ display: 'block', fontSize: 12, color: 'var(--nx-text-muted)' }}>
                        Costo final {formatMoney(l.landedUnitCost, { decimals: 2 })} c/u
                      </small>
                    </span>
                  </div>
                ))}
              </div>
            </StudioSection>
            {r.charges.length > 0 && (
              <StudioSection icon={<Truck size={18} />} title="Fletes y cargos">
                <div className={s.rows}>
                  {r.charges.map((c, i) => (
                    <div key={i} className={s.alloc} style={{ gridTemplateColumns: 'minmax(0,1fr) auto' }}>
                      <span className={s.alloc__text}>
                        <strong>{CHARGE_CONCEPTS.find((x) => x.value === c.concept)?.label ?? c.concept}</strong>
                        {c.description && <small>{c.description}</small>}
                      </span>
                      <strong className="nx-num">{formatMoney(c.amount, { decimals: 2 })}</strong>
                    </div>
                  ))}
                </div>
              </StudioSection>
            )}
            <StudioSection icon={<FileText size={18} />} title="Factura del proveedor" text="PDF o foto (JPG/PNG) de hasta 5 MB. Se guarda en privado.">
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                {r.hasAttachment && (
                  <Button variant="secondary" size="sm" iconLeft={<Paperclip />} onClick={view}>
                    Ver factura
                  </Button>
                )}
                {can({ permission: 'purchases.receive' }) && (
                  <>
                    <input ref={fileRef} type="file" accept="application/pdf,image/jpeg,image/png" hidden onChange={upload} />
                    <Button variant={r.hasAttachment ? 'ghost' : 'secondary'} size="sm" iconLeft={<Upload />} loading={attach.isPending} onClick={() => fileRef.current?.click()}>
                      {r.hasAttachment ? 'Reemplazar' : 'Adjuntar factura'}
                    </Button>
                  </>
                )}
                {!r.hasAttachment && !can({ permission: 'purchases.receive' }) && <p className={s.muted}>Sin factura adjunta.</p>}
              </div>
            </StudioSection>
            <JournalView entries={r.journal} />
            <StudioFacts
              items={[
                { label: 'Registró', value: r.createdBy ? `${r.createdBy} · ${formatDateTime(r.createdAt)}` : null },
                { label: 'Fecha de la factura', value: r.supplierInvoiceDate ? formatDate(r.supplierInvoiceDate) : null },
                { label: 'Vence', value: r.dueDate && !voided ? formatDate(r.dueDate) : null },
                { label: 'Nota', value: r.notes, wide: true },
              ]}
            />
          </div>
        )}
      </StudioDialog>
      {printing && r && <ReceiptTicket r={r} onDone={stopPrint} />}
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={`¿Anular ${r?.number}?`}
        description={num(r?.paid) > 0 ? 'Esta recepción tiene pagos: primero hay que anularlos. ' : 'Se descuentan las existencias que entraron, se reversa el asiento y la deuda con el proveedor. Queda el registro con su número.'}
        confirmLabel="Anular recepción"
        requireReason
        loading={voidReceipt.isPending}
        onConfirm={async (reason) => {
          try {
            await voidReceipt.mutateAsync({ uuid, reason, idempotencyKey: voidKey })
          } catch {
            // el aviso lo muestra la mutación
          }
          setConfirm(false)
        }}
      />
    </>
  )
}
